# WASM DSP prototype
Build with Emscripten 3.1.69 using web/build-wasm.sh. Copy build/wasm/flamingo.js and flamingo.wasm to the private web test directory. Provide the external tables named in wasm-worker.js under tables/. The historical UI and third-party assets are not included here.
Run regression with FLAMINGO_WASM_DIR=/absolute/private/web node web/test-wasm.cjs /absolute/validated-record17.
Record17: eight DSP effects, 503040 samples each, all bit exact against native C++ references. Node.js on Stella, not an Android performance measurement. Neural backend not yet ported.
