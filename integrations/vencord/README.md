# Flamingo Vencord prototype
Copy this directory into Vencord src/userplugins/Flamingo (desktop build).
Place worker.cjs, flamingo.node, its native libraries, onnx/ models,
vector_05.f32 and resampler-tables.bin in Electron userData/flamingo.
Linux loader must resolve libonnxruntime.so.1 before Electron starts.
Enable plugin and run its settings test. Only Skye and silence smoke test
are implemented. No microphone interception or audio injection yet.
Native addon and models are not bundled. Windows/macOS builds are pending.

Runtime v0.1.0 is downloaded automatically on the first settings test,
with OS/architecture detection and SHA256 verification. Keep the Skye
assets in Electron userData/flamingo; they are not publicly distributed.
