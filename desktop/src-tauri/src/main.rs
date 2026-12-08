use std::ffi::CString;
use std::os::raw::{c_char, c_float, c_int, c_uint, c_void};
use std::path::Path;

use libloading::{Library, Symbol};

#[tauri::command]
fn engine_status(path: String) -> Result<String, String> {
    let file = Path::new(&path);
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
    let effect = CString::new(effect).map_err(|e| e.to_string())?;
    unsafe {
        let library = Library::new(path).map_err(|e| e.to_string())?;
        let create: Symbol<unsafe extern "C" fn(*const c_char, *const *const c_char, c_uint) -> *mut c_void> = library.get(b"flamingo_create\0").map_err(|e| e.to_string())?;
        let process: Symbol<unsafe extern "C" fn(*mut c_void, *mut c_float, c_uint) -> c_int> = library.get(b"flamingo_process\0").map_err(|e| e.to_string())?;
        let destroy: Symbol<unsafe extern "C" fn(*mut c_void)> = library.get(b"flamingo_destroy\0").map_err(|e| e.to_string())?;
        let session = create(effect.as_ptr(), std::ptr::null(), 0);
        if session.is_null() { return Err("Effect requires additional model or table assets".into()); }
        let mut frame = [0f32; 480];
        let result = process(session, frame.as_mut_ptr(), frame.len() as u32);
        destroy(session);
        if result != 0 { return Err(format!("Processing failed: {result}")); }
    }
    Ok("Processed one silent PCM frame (480 samples / 48 kHz)".into())
}

fn main() {
    tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![engine_status, test_effect])
        .run(tauri::generate_context!())
        .expect("Failed to start Flamingo Desktop");
}
