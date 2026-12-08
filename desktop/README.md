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

This is an **engine integration preview**, not a functional system voice changer yet. Microphone device enumeration, live capture, ring buffers, audio monitoring, virtual microphone routing (PipeWire / VB-CABLE / BlackHole), neural backend support, and packaging are not implemented. No claim is made that Rust/Tauri builds have passed in this environment.

## Linux live audio bridge (experimental)

The standalone `flamingo-pipewire` executable captures raw 48 kHz mono float32 audio from a PipeWire source, processes it in 480-sample blocks using the **same C++ engine**, and sends the result to a PipeWire playback sink. It does not require Tauri or Rust.

```bash
cmake -S . -B build/desktop -DFLAMINGO_NEURAL=OFF -DFLAMINGO_NODE=OFF -DFLAMINGO_PIPEWIRE=ON
cmake --build build/desktop --target flamingo-pipewire -j 2
build/desktop/flamingo-pipewire megaphone --input SOURCE_NODE --output SINK_NODE
```

Find device names with `pactl list short sources` and `pactl list short sinks`. The output can target a virtual sink (for example a user-created PipeWire null sink); its monitor source can then be selected as the microphone in another application. **Do not select the same physical output as the input monitor**, as this creates feedback. `--bypass` copies the microphone unchanged for routing tests. Effects requiring binary tables need repeated `--asset PATH` arguments in their expected order. Use Ctrl+C to stop.

This is a proof-of-concept synchronous pipe bridge, not yet a low-latency production audio driver. PipeWire must be installed and running. macOS and Windows routing adapters are future work.
