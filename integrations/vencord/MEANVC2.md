# Custom MeanVC2 backend (Windows and Linux)

The plugin defaults to **Custom (MeanVC2)**. **Original** is the C++ port of Discord's `discord_voice_filters-1.node` and can miss real-time processing (RTF >= 1) on smaller CPUs. Original also handles the DSP effects; Custom supports only the seven neural voices.

Custom uses an experimental local Python sidecar. On first startup, the plugin downloads `flamingo-meanvc2-assets-v2.zip` from the GitHub release `v0.2.0-alpha.3`, verifies the SHA-256 digest, extracts five inference ONNX models and seven speaker profiles, and installs NumPy, SciPy and ONNX Runtime in a private virtual environment. Python 3 with `venv` and `pip` must be available (`py -3` or `python` on Windows; `python3` on Linux). The first launch may take several minutes and needs network access. Later launches reuse the installed assets. The release includes the model attribution notice and Apache-2.0 license.

For advanced or offline setups, `FLAMINGO_MEANVC2_DIR`, `FLAMINGO_MEANVC2_PYTHON`, and `MEANVC2_ONNX_ROOT` can override the default paths. If `FLAMINGO_MEANVC2_DIR` is set, automatic installation is skipped.

The speaker encoder checkpoint is only needed to *create* new speaker profiles, not for normal conversion. Use **Original** if Custom is not installed. No claim of Windows microphone quality or real-time latency is made until tested on Windows.

