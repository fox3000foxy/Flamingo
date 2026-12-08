# Flamingo Desktop (early preview)

Tauri 2 UI scaffold for the existing C++20 Flamingo engine. This is separate from the Vencord userplugin and does not change its behavior.

## Prerequisites

- Rust toolchain, Node.js, npm, and Tauri 2 platform dependencies.
- Build the C++ shared library from the repository root, for example:

  ```bash
  cmake -S . -B build/desktop -DFLAMINGO_NEURAL=OFF -DFLAMINGO_NODE=OFF
  cmake --build build/desktop -j 2
  ```

- Run the desktop app:

  ```bash
  cd desktop
  npm install
  npm run tauri dev
  ```

Enter the absolute path to the built `libflamingo.so`, `libflamingo.dylib`, or `flamingo.dll` in the UI. The test command loads the existing C API, creates a DSP session, processes one silent 480-sample PCM frame, and destroys the session. Some effects require external tables and will report an error until those paths are supplied.

## Status and next steps

This is an **engine integration preview**, not a functional system voice changer yet. Windows device enumeration and a basic live capture/processing/output path are implemented but untested on physical hardware. Format conversion, direct virtual driver creation, neural backend support, macOS capture and packaging are not implemented. No claim is made that Rust/Tauri builds have passed in this environment.

## Linux live audio bridge (experimental)

The standalone `flamingo-pipewire` executable captures raw 48 kHz mono float32 audio from a PipeWire source, processes it in 480-sample blocks using the **same C++ engine**, and sends the result to a PipeWire playback sink. It does not require Tauri or Rust.

```bash
cmake -S . -B build/desktop -DFLAMINGO_NEURAL=OFF -DFLAMINGO_NODE=OFF -DFLAMINGO_PIPEWIRE=ON
cmake --build build/desktop --target flamingo-pipewire -j 2
build/desktop/flamingo-pipewire megaphone --input SOURCE_NODE --output SINK_NODE
```

Find device names with `pactl list short sources` and `pactl list short sinks`. The output can target a virtual sink (for example a user-created PipeWire null sink); its monitor source can then be selected as the microphone in another application. **Do not select the same physical output as the input monitor**, as this creates feedback. `--bypass` copies the microphone unchanged for routing tests. Effects requiring binary tables need repeated `--asset PATH` arguments in their expected order. Use Ctrl+C to stop.

This is a proof-of-concept synchronous pipe bridge, not yet a low-latency production audio driver. PipeWire must be installed and running. macOS and Windows routing adapters are future work.

## Windows preview (Cassandra)

The Windows desktop preview uses CPAL (WASAPI) to capture the selected microphone, process 480-sample PCM blocks through the C++ DLL, and play them to a selected output device. For virtual microphone routing, install VB-CABLE, choose **CABLE Input** as the Flamingo output, and choose **CABLE Output** as the input in Discord. The Windows preview requires 48 kHz float32 input/output device configurations; other formats and sample rates are not converted yet. Some DSP effects require assets; **Megaphone** is the recommended first test. The app expects the absolute path to `flamingo.dll` from the Windows native release ZIP (extract the entire ZIP so its dependencies remain alongside the DLL).

GitHub Actions workflow [Windows Desktop Preview](../.github/workflows/desktop-windows.yml) compiles the desktop executable on a Windows runner. The resulting `.exe` is a CI artifact, not a signed installer. The Windows audio path has not yet been tested on physical hardware. Keep your headset connected and avoid routing output back into the capture source.

## Neural preview

The Windows desktop app now supports the seven MeanVC2 voices through the existing FLM1 Python backend. Run `install-meanvc2.ps1` from the extracted portable Windows artifact (requires Python 3 and internet access). It downloads the pinned v1.0.0 MeanVC2 asset archive, checks SHA-256, extracts the models and scripts to `meanvc2-custom/` beside `flamingo-desktop.exe`, and installs numpy, scipy and onnxruntime into its local virtual environment. The neural worker uses 7680-sample chunks at 48 kHz and a bounded queue. Missing runtime files produce a descriptive error. This first integration uses a separate explicit installation script rather than silently downloading models and has not been validated on Cassandra.

### Bundled Windows neural runtime

The Windows CI artifact includes the pinned, SHA-256 verified MeanVC2 ONNX models, voice embeddings and an embedded Python 3.11 runtime with NumPy, SciPy and ONNX Runtime. No Python installation, script execution or download is required on Cassandra. The artifact is larger and must be extracted as a whole.
