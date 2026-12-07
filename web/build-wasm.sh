#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build/wasm
em++ -std=c++20 -O2 -ffp-contract=off -fexceptions -Iport -Iengine/dsp/pitch -Inative/recompile-validation/space-bunny-oracle $(find engine/api -name '*.cpp' ! -name neural.cpp) -sMODULARIZE=1 -sEXPORT_NAME=createFlamingo -sALLOW_MEMORY_GROWTH=1 -sFORCE_FILESYSTEM=1 -sEXPORTED_FUNCTIONS='["_flamingo_create","_flamingo_process","_flamingo_destroy","_malloc","_free"]' -sEXPORTED_RUNTIME_METHODS='["FS","ccall","stringToUTF8","lengthBytesUTF8"]' -o build/wasm/flamingo.js
