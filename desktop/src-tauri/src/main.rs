#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]
mod neural;
use std::ffi::CString;
use std::os::raw::{c_char, c_float, c_int, c_uint, c_void};
use std::path::{Path, PathBuf};
use std::collections::VecDeque;
use std::sync::{mpsc, Arc, Mutex};
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};

enum AudioCommand {
    Start { path: String, effect: String, input: String, output: String, reply: mpsc::Sender<Result<(), String>> },
    Stop { reply: mpsc::Sender<Result<(), String>> },
}

struct AudioState { sender: mpsc::Sender<AudioCommand> }

fn audio_worker(receiver: mpsc::Receiver<AudioCommand>) {
    let mut streams: Option<AudioStreams> = None;
    for command in receiver {
        match command {
            AudioCommand::Start { path, effect, input, output, reply } => {
                streams.take();
                let result = create_audio_streams(path, effect, input, output);
                let response = match result {
                    Ok(active) => { streams = Some(active); Ok(()) },
                    Err(error) => Err(error),
                };
                let _ = reply.send(response);
            }
            AudioCommand::Stop { reply } => {
                streams.take();
                let _ = reply.send(Ok(()));
            }
        }
    }
}

#[derive(serde::Serialize)]
struct AudioDevices { inputs: Vec<String>, outputs: Vec<String> }

#[tauri::command]
fn audio_devices() -> Result<AudioDevices, String> {
    let host = cpal::default_host();
    let inputs = host.input_devices().map_err(|e| e.to_string())?
        .map(|d| d.name().unwrap_or_else(|_| "Unknown input".into())).collect();
    let outputs = host.output_devices().map_err(|e| e.to_string())?
        .map(|d| d.name().unwrap_or_else(|_| "Unknown output".into())).collect();
    Ok(AudioDevices {inputs, outputs})
}

#[tauri::command]
fn stop_audio(state: tauri::State<'_, AudioState>) -> Result<(), String> {
    let (reply, receiver) = mpsc::channel();
    state.sender.send(AudioCommand::Stop { reply }).map_err(|e| e.to_string())?;
    receiver.recv().map_err(|e| e.to_string())?
}

#[tauri::command]
async fn start_audio(state: tauri::State<'_, AudioState>, path: String, effect: String, input: String, output: String) -> Result<(), String> {
    let (reply, receiver) = mpsc::channel();
    state.sender.send(AudioCommand::Start { path, effect, input, output, reply }).map_err(|e| e.to_string())?;
    tauri::async_runtime::spawn_blocking(move || receiver.recv().map_err(|e| e.to_string())?)
        .await.map_err(|e| e.to_string())?
}

struct AudioStreams {
    _capture: cpal::Stream,
    _playback: cpal::Stream,
    _neural: Option<neural::NeuralProcess>,
    _neural_thread: Option<std::thread::JoinHandle<()>>,
    _neural_sender: Option<mpsc::SyncSender<Vec<f32>>>,
}

fn create_audio_streams(path: String, effect: String, input: String, output: String) -> Result<AudioStreams, String> {
    let host = cpal::default_host();
    let input_device = host.input_devices().map_err(|e| e.to_string())?
        .find(|d| d.name().ok().as_deref() == Some(&input)).ok_or("Input device not found")?;
    let output_device = host.output_devices().map_err(|e| e.to_string())?
        .find(|d| d.name().ok().as_deref() == Some(&output)).ok_or("Output device not found")?;
    let input_config = input_device.default_input_config().map_err(|e| e.to_string())?;
    let output_config = output_device.default_output_config().map_err(|e| e.to_string())?;
    if input_config.sample_format() != cpal::SampleFormat::F32 || output_config.sample_format() != cpal::SampleFormat::F32 {
        return Err("This preview requires float32 input and output devices".into());
    }
    if input_config.sample_rate().0 != 48000 || output_config.sample_rate().0 != 48000 {
        return Err("This preview requires both devices to use 48 kHz".into());
    }
    let queue = Arc::new(Mutex::new(VecDeque::<f32>::with_capacity(48000)));
    let neural_enabled = neural::is_neural(&effect);
    let (neural_process, neural_thread, neural_sender, capture_engine) = if neural_enabled {
        let root = resolve_library(path.clone())?.parent().ok_or("Executable directory missing")?.to_path_buf();
        let (sender, receiver) = mpsc::sync_channel::<Vec<f32>>(2);
        let (process, thread) = neural::launch(&root, &effect, queue.clone(), receiver)?;
        (Some(process), Some(thread), Some(sender), None)
    } else {
        let library_path = resolve_library(path)?;
        let assets = effect_assets(&effect, &library_path)?;
        let asset_paths: Vec<*const c_char> = assets.iter().map(|asset| asset.as_ptr()).collect();
        let effect = CString::new(effect).map_err(|e| e.to_string())?;
        let library = unsafe { Library::new(&library_path).map_err(|e| e.to_string())? };
        type Create = unsafe extern "C" fn(*const c_char, *const *const c_char, c_uint) -> *mut c_void;
        type Process = unsafe extern "C" fn(*mut c_void, *mut c_float, c_uint) -> c_int;
        type Destroy = unsafe extern "C" fn(*mut c_void);
        let create: Create = unsafe { *library.get::<Create>(b"flamingo_create\0").map_err(|e| e.to_string())? };
        let process: Process = unsafe { *library.get::<Process>(b"flamingo_process\0").map_err(|e| e.to_string())? };
        let destroy: Destroy = unsafe { *library.get::<Destroy>(b"flamingo_destroy\0").map_err(|e| e.to_string())? };
        let session = unsafe { create(effect.as_ptr(), asset_paths.as_ptr(), asset_paths.len() as c_uint) };
        if session.is_null() { return Err("Could not initialize DSP effect with bundled assets".into()); }
        struct Engine { session: *mut c_void, process: Process, destroy: Destroy, _library: Library }
        unsafe impl Send for Engine {}
        impl Drop for Engine { fn drop(&mut self) { unsafe { (self.destroy)(self.session) }; } }
        (None, None, None, Some(Arc::new(Mutex::new(Engine {session, process, destroy, _library: library}))))
    };
    let channels_in = input_config.channels() as usize;
    let channels_out = output_config.channels() as usize;
    let mut pending = Vec::<f32>::with_capacity(if neural_enabled {7680} else {480});
    let chunk_size = if neural_enabled {7680} else {480};
    let capture_sender = neural_sender.clone();
    let capture_queue = queue.clone();
    let capture = input_device.build_input_stream(&input_config.into(), move |data: &[f32], _| {
        for frame in data.chunks(channels_in) {
            let mono = frame.iter().copied().sum::<f32>() / channels_in as f32;
            pending.push(mono);
            if pending.len() == chunk_size {
                if let Some(sender) = &capture_sender {
                    let _ = sender.try_send(std::mem::take(&mut pending));
                    pending = Vec::with_capacity(chunk_size);
                    continue;
                }
                if let Some(engine) = &capture_engine {
                    if let Ok(engine) = engine.lock() {
                        let code = unsafe { (engine.process)(engine.session, pending.as_mut_ptr(), 480) };
                        if code != 0 { pending.fill(0.0); }
                    } else { pending.fill(0.0); }
                }
                if let Ok(mut q) = capture_queue.lock() {
                    // Bound latency: discard oldest samples rather than growing indefinitely.
                    while q.len() > 4800 { q.pop_front(); }
                    q.extend(pending.drain(..));
                } else { pending.clear(); }
            }
        }
    }, |error| eprintln!("Flamingo capture: {error}"), None).map_err(|e| e.to_string())?;
    let playback_queue = queue;
    let playback = output_device.build_output_stream(&output_config.into(), move |data: &mut [f32], _| {
        if let Ok(mut q) = playback_queue.lock() {
            for frame in data.chunks_mut(channels_out) {
                let value = q.pop_front().unwrap_or(0.0);
                frame.fill(value);
            }
        } else { data.fill(0.0); }
    }, |error| eprintln!("Flamingo playback: {error}"), None).map_err(|e| e.to_string())?;
    playback.play().map_err(|e| e.to_string())?;
    capture.play().map_err(|e| e.to_string())?;
    Ok(AudioStreams { _capture: capture, _playback: playback, _neural: neural_process, _neural_thread: neural_thread, _neural_sender: neural_sender })
}


use libloading::{Library, Symbol};

fn effect_assets(effect: &str, library_path: &Path) -> Result<Vec<CString>, String> {
    let root = library_path.parent().ok_or("Engine directory not found")?.join("assets").join("dsp");
    let common = ["native-fft-forward.bin", "native-analysis.bin", "native-overlap.bin", "native-rings.bin"];
    let files: Vec<&str> = match effect {
        "cave" | "megaphone" => vec![],
        "space-bunny" => common.to_vec(),
        "robot" => common.iter().copied().chain(["native-res.bin"]).collect(),
        "deepfried" => common.to_vec(),
        "villain" => common.iter().copied().chain(["fft-twiddle.bin", "detector-window.bin"]).collect(),
        "ghost" => vec!["tables.bin"],
        "tunes" => vec!["native-tables.bin", "native-filter.bin"],
        _ => return Err(format!("Unsupported desktop effect: {effect}")),
    };
    files.into_iter().map(|name| {
        let file = root.join(name);
        if !file.is_file() { return Err(format!("Missing DSP asset: {}", file.display())); }
        CString::new(file.to_string_lossy().as_bytes()).map_err(|e| e.to_string())
    }).collect()
}

fn resolve_library(path: String) -> Result<PathBuf, String> {
    if !path.trim().is_empty() { return Ok(PathBuf::from(path)); }
    let executable = std::env::current_exe().map_err(|e| e.to_string())?;
    let directory = executable.parent().ok_or("Executable directory not found")?;
    #[cfg(target_os = "windows")]
    let filename = "flamingo.dll";
    #[cfg(target_os = "macos")]
    let filename = "libflamingo.dylib";
    #[cfg(not(any(target_os = "windows", target_os = "macos")))]
    let filename = "libflamingo.so";
    Ok(directory.join(filename))
}

#[tauri::command]
fn engine_status(path: String) -> Result<String, String> {
    let resolved = resolve_library(path)?;
    let file = Path::new(&resolved);
    if !file.is_file() { return Err("Shared library not found".into()); }
    unsafe {
        let library = Library::new(file).map_err(|e| e.to_string())?;
        let _: Symbol<unsafe extern "C" fn(*const c_char, *const *const c_char, c_uint) -> *mut c_void> =
            library.get(b"flamingo_create\0").map_err(|e| e.to_string())?;
        let _: Symbol<unsafe extern "C" fn(*mut c_void, *mut c_float, c_uint) -> c_int> =
            library.get(b"flamingo_process\0").map_err(|e| e.to_string())?;
        let _: Symbol<unsafe extern "C" fn(*mut c_void)> =
            library.get(b"flamingo_destroy\0").map_err(|e| e.to_string())?;
    }
    Ok("Native C API available".into())
}

#[tauri::command]
fn test_effect(path: String, effect: String) -> Result<String, String> {
    if !["cave", "megaphone", "space-bunny", "robot", "deepfried", "villain", "ghost", "tunes"].contains(&effect.as_str()) {
        return Err("Unsupported DSP effect".into());
    }
    let library_path = resolve_library(path)?;
    let assets = effect_assets(&effect, &library_path)?;
    let paths: Vec<*const c_char> = assets.iter().map(|asset| asset.as_ptr()).collect();
    let effect = CString::new(effect).map_err(|e| e.to_string())?;
    unsafe {
        let library = Library::new(&library_path).map_err(|e| e.to_string())?;
        let create: Symbol<unsafe extern "C" fn(*const c_char, *const *const c_char, c_uint) -> *mut c_void> = library.get(b"flamingo_create\0").map_err(|e| e.to_string())?;
        let process: Symbol<unsafe extern "C" fn(*mut c_void, *mut c_float, c_uint) -> c_int> = library.get(b"flamingo_process\0").map_err(|e| e.to_string())?;
        let destroy: Symbol<unsafe extern "C" fn(*mut c_void)> = library.get(b"flamingo_destroy\0").map_err(|e| e.to_string())?;
        let session = create(effect.as_ptr(), paths.as_ptr(), paths.len() as c_uint);
        if session.is_null() { return Err("Effect requires additional model or table assets".into()); }
        let mut frame = [0f32; 480];
        let result = process(session, frame.as_mut_ptr(), frame.len() as u32);
        destroy(session);
        if result != 0 { return Err(format!("Processing failed: {result}")); }
    }
    Ok("Processed one silent PCM frame (480 samples / 48 kHz)".into())
}

fn main() {
    let (sender, receiver) = mpsc::channel();
    std::thread::spawn(move || audio_worker(receiver));
    tauri::Builder::default()
        .manage(AudioState { sender })
        .invoke_handler(tauri::generate_handler![engine_status, test_effect, audio_devices, start_audio, stop_audio])
        .run(tauri::generate_context!())
        .expect("Failed to start Flamingo Desktop");
}
