# Custom MeanVC2 backend (Windows and Linux)

The plugin defaults to **Custom (MeanVC2)**. **Original** is the C++ port of Discord's `discord_voice_filters-1.node` and can miss real-time processing (RTF >= 1) on smaller CPUs. Original also handles the DSP effects; Custom supports only the seven neural voices.

Custom is an **experimental local Python sidecar**, not yet a bundled installer. The Python bridge is included under `integrations/vencord/meanvc2-custom`. It requires the seven `*_speaker.npy` profiles from `discord-voice-research/meanvc2-custom`, and the MeanVC2 ONNX streaming project and checkpoints. Model weights are not included in the Flamingo repository. Install the Python packages required by the upstream ONNX streaming project (`numpy`, `scipy`, `onnxruntime` and its other imports).

Configure the environment of the Discord/Vencord process before launching it:

- `FLAMINGO_MEANVC2_DIR`: absolute path to a directory containing `stdio_server.py`, `backend.py` and the seven speaker profiles. By default the plugin looks under Discord user data in `flamingo/meanvc2-custom`; copy `backend.py`, `stdio_server.py`, and the seven profiles there, or set `FLAMINGO_MEANVC2_DIR` explicitly. The source scripts are also provided in this repository.
- `FLAMINGO_MEANVC2_PYTHON`: absolute path to the Python executable in the environment with the required packages (defaults to `python` on Windows, `python3` elsewhere).
- `MEANVC2_ONNX_ROOT`: absolute path to the MeanVC2 ONNX project containing `tool/onnx_stream.py` and `checkpoints/{fbank,asr,gtm,dit,vocos}.onnx`.

Example PowerShell (set paths to your actual checkout, then start Discord from that environment):

```powershell
$env:FLAMINGO_MEANVC2_DIR = 'C:\path\to\discord-voice-research\meanvc2-custom'
$env:FLAMINGO_MEANVC2_PYTHON = 'C:\path\to\venv\Scripts\python.exe'
$env:MEANVC2_ONNX_ROOT = 'C:\path\to\meanvc2_onnx'
```

The speaker encoder checkpoint is only needed to *create* new speaker profiles, not for normal conversion. Use **Original** if Custom is not installed. No claim of Windows microphone quality or real-time latency is made until tested on Windows.

## Windows local setup

The repository includes `meanvc2-custom/setup-windows.ps1`. This installs the bridge, the five inference ONNX graphs, seven speaker profiles and a private Python virtual environment under `%APPDATA%\discord\flamingo\meanvc2-custom`. It requires local copies of the model files and profiles; it does **not** download or redistribute weights.

```powershell
.\src\userplugins\Flamingo\meanvc2-custom\setup-windows.ps1 -ModelSource 'C:\path\to\meanvc2_onnx' -ProfileSource 'C:\path\to\meanvc2-custom'
```

After setup, the plugin detects the virtual environment and local model directory automatically for the standard Discord profile. Discord PTB/Canary have different user-data roots; set `FLAMINGO_MEANVC2_DIR` accordingly. Restart Discord.
