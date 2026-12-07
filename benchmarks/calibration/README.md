# Stochastic calibration — Skye, Record17

Five independent renders by the unchanged v0.1.0 C++ neural implementation with the original unseeded vocoder ONNX, 48 kHz mono. Ten pairwise raw-score comparisons:

- Raw similarity min 98.89033%, median 98.96003%, mean 98.95455%, max 99.00254%.
- Precisely one of ten comparisons exceeds the provisional 99% excellent threshold.
- Baseline is stochastic; identical implementations do not necessarily return 99%.
- Controlled perturbations using the original reference: 1% gain attenuation 99.64703%, 5% 98.19710%, 10% 96.29382%, 1 ms delay 96.60098%, 10 ms delay 78.10575%, clip at ±0.1 93.42477%, additive noise at 1% signal RMS 98.80948%.

Raw-score thresholds should not be used as automatic quality gates before validation on other voices and multiple recordings. Align latency explicitly and compare repeated stochastic draws; don't optimize audio quality down to make a score fit. The full measurements are stored as metadata, not audio assets. The uncommitted WAVs are held on Stella at /tmp/flamingo-calibration-skye/.
