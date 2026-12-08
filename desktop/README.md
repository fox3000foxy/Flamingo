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
