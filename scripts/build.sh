#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p build
for n in cave deepfried ghost megaphone robot space-bunny tunes villain; do
 d=native/recompile-validation/$n-full-oracle
 [ "$n" != space-bunny ] || d=native/recompile-validation/space-bunny-oracle
 "${CXX:-g++}" -std=c++20 -O2 -ffp-contract=off -Iport -Iengine/dsp/pitch -Inative/recompile-validation/space-bunny-oracle "$d/render-record17.cpp" -o "build/$n"
done
if [[ -n "${ORT_ROOT:-}" ]]; then
 d=native/recompile-validation/skye-full-oracle
 "${CXX:-g++}" -std=c++20 -O2 -ffp-contract=off -Iport -I"$ORT_ROOT/include" "$d/render-record17.cpp" -L"$ORT_ROOT/lib" -Wl,-rpath,"$ORT_ROOT/lib" -lonnxruntime -o build/neural
fi
