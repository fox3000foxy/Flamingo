// MeanVC2 FLM1 protocol bridge. Runs outside the WASAPI callback.
use std::io::{Read, Write};
use std::fs::OpenOptions;
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::sync::{Arc, Mutex};
use std::collections::VecDeque;

const NAMES: [&str; 15] = ["skye","cave","megaphone","space_bunny","robot","deepfried","villain","ghost","tunes","harper","sebastien","axel","quinn","justus","solara"];

pub fn is_neural(effect: &str) -> bool {
    matches!(effect, "skye" | "harper" | "sebastien" | "axel" | "quinn" | "justus" | "solara")
}

pub struct NeuralProcess { child: Child }
impl Drop for NeuralProcess {
    fn drop(&mut self) { let _ = self.child.kill(); let _ = self.child.wait(); }
}

pub fn launch(root: &Path, effect: &str, queue: Arc<Mutex<VecDeque<f32>>>, receiver: std::sync::mpsc::Receiver<Vec<f32>>) -> Result<(NeuralProcess, std::thread::JoinHandle<()>), String> {
    let directory = root.join("meanvc2-custom");
    let script = directory.join("stdio_server.py");
    if !script.is_file() { return Err(format!("MeanVC2 missing: {}", script.display())); }
    let python = directory.join("python").join("python.exe");
    if !python.is_file() { return Err(format!("MeanVC2 Python missing: {}", python.display())); }
    let log_path = root.join("meanvc2-error.log");
    let log = OpenOptions::new().create(true).append(true).open(&log_path)
        .map_err(|e| format!("Cannot open neural log: {e}"))?;
    let mut child = Command::new(python).arg(script).current_dir(&directory)
        .env("MEANVC2_ONNX_ROOT", &directory).env("FLAMINGO_THREADS", "2")
        .stdin(Stdio::piped()).stdout(Stdio::piped()).stderr(Stdio::from(log))
        .creation_flags_hidden().spawn().map_err(|e| e.to_string())?;
    let mut stdout = child.stdout.take().ok_or("Missing MeanVC2 stdout")?;
    let mut stdin = child.stdin.take().ok_or("Missing MeanVC2 stdin")?;
    let mut handshake = [0u8;4];
    stdout.read_exact(&mut handshake).map_err(|e| format!("MeanVC2 startup failed: {e}. See {}", log_path.display()))?;
    if &handshake != b"FLM1" { return Err("Invalid MeanVC2 handshake".into()); }
    let index = NAMES.iter().position(|name| *name == effect).ok_or("Unknown neural voice")? as u32;
    let thread = std::thread::spawn(move || {
        while let Ok(samples) = receiver.recv() {
            if samples.len() != 7680 { continue; }
            let header = (index << 24) | samples.len() as u32;
            if stdin.write_all(&header.to_le_bytes()).is_err() { break; }
            let bytes: Vec<u8> = samples.iter().flat_map(|sample| sample.to_le_bytes()).collect();
            if stdin.write_all(&bytes).is_err() { break; }
            let mut response = [0u8;8];
            if stdout.read_exact(&mut response).is_err() { break; }
            let count = u32::from_le_bytes(response[..4].try_into().unwrap()) as usize;
            if count != samples.len() { break; }
            let mut data = vec![0u8;count*4];
            if stdout.read_exact(&mut data).is_err() { break; }
            if let Ok(mut q) = queue.lock() {
                while q.len() > 9600 { q.pop_front(); }
                for chunk in data.chunks_exact(4) { q.push_back(f32::from_le_bytes(chunk.try_into().unwrap())); }
            }
        }
    });
    Ok((NeuralProcess {child}, thread))
}

trait HideConsole { fn creation_flags_hidden(&mut self) -> &mut Self; }
impl HideConsole for Command {
    fn creation_flags_hidden(&mut self) -> &mut Self {
        #[cfg(target_os = "windows")]
        { use std::os::windows::process::CommandExt; self.creation_flags(0x08000000); }
        self
    }
}
