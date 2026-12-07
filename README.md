# Flamingo
Experimental independent C++20 audio engine restoring 15 historical voice filters (8 DSP, 7 neural). Source-only; original models, embeddings, captured tables and recordings must be supplied separately.

## Targets
- Native shared and static C++ libraries, C API in engine/api/flamingo.h.
- N-API addon for Node.js / Electron, Vencord userplugin prototype.
- Browser WASM DSP and neural conditioning pipeline (ONNX Runtime Web required for neural inference).

CI targets Linux x64/arm64, Windows x64, macOS x64/arm64 and WASM. Builds are experimental until CI passes. No original Discord assets are distributed.

Audio API: mono float32, 48 kHz, 480 samples per call. Preserve acoustic quality; benchmark before adopting optimizations. See benchmarks/ and docs/.
