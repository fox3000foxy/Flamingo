#!/bin/bash
set -eu
mkdir -p build/wasm
em++ web/neural/pipeline.cpp -std=c++20 -O3 -ffp-contract=off -fexceptions -sMODULARIZE=1 -sEXPORT_NAME=createNeuralPipeline -sALLOW_MEMORY_GROWTH=1 -sFORCE_FILESYSTEM=1 -sEXPORTED_RUNTIME_METHODS='["FS"]' -sEXPORTED_FUNCTIONS='["_malloc","_free","_pipeline_init","_pipeline_reset_conditioning","_pipeline_history","_pipeline_input","_pipeline_condition","_pipeline_enqueue","_pipeline_output"]' -o build/wasm/neural-pipeline.js
