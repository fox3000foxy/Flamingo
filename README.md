<div align="center">

# Flamingo

**A community restoration of Discord's discontinued Voice Filters.**

[![Release](https://img.shields.io/github/v/release/fox3000foxy/Flamingo?label=release)](https://github.com/fox3000foxy/Flamingo/releases/latest)
[![Build](https://github.com/fox3000foxy/Flamingo/actions/workflows/build.yml/badge.svg)](https://github.com/fox3000foxy/Flamingo/actions/workflows/build.yml)
[![License](https://img.shields.io/github/license/fox3000foxy/Flamingo)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows%20%7C%20Linux%20%7C%20macOS-blue)](https://github.com/fox3000foxy/Flamingo/releases)

15 voice filters | 8 DSP + 7 neural | Local audio processing | C++20 / WebRTC

![Discord Voice Filters historical interface](docs/images/discord-voice-filters-reference.png)

*Historical Discord Voice Filters interface, preserved as a visual reference. Source: [Discord Support](https://support.discord.com/hc/en-us/articles/30152512891543-How-to-Use-Voice-Filters-on-Discord). Not an image of the current Flamingo plugin.*

</div>

## Features

- 15 restored voice filters: 8 DSP effects and 7 neural voices.
- Voice filter selection from Discord's microphone context menu, with previews and local monitoring.
- Live microphone PCM interception and processing through a local backend.
- WebRTC voice, camera, and screen sharing support in the tested desktop configuration.
- Separate resident DSP and MeanVC2 processes to avoid restarting the audio engine on every filter switch.
- Native runtime downloads with SHA-256 verification; Windows x64, Linux x64/ARM64, and macOS x64/ARM64 builds.

## Install as a Vencord userplugin

Flamingo is a **source userplugin**, not a standalone Discord extension. You need a locally built [Vencord](https://github.com/Vendicated/Vencord) installation. Simply downloading the native runtime ZIP from Releases does not install the plugin.

1. Install the prerequisites for [building Vencord](https://docs.vencord.dev/installing/), including Node.js and pnpm.
2. Clone Vencord and this repository into sibling directories:

   ```bash
   git clone https://github.com/Vendicated/Vencord.git
   git clone https://github.com/fox3000foxy/Flamingo.git
   cd Vencord
   pnpm install
   ```

3. Copy **all files** from `Flamingo/integrations/vencord/` into `Vencord/src/userplugins/Flamingo/`. On Windows PowerShell, from the `Vencord` directory:

   ```powershell
   New-Item -ItemType Directory -Force src/userplugins/Flamingo | Out-Null
   Copy-Item ../Flamingo/integrations/vencord/* src/userplugins/Flamingo/ -Recurse -Force
   ```

   On Linux/macOS, from the `Vencord` directory:

   ```bash
   mkdir -p src/userplugins/Flamingo
   cp -R ../Flamingo/integrations/vencord/. src/userplugins/Flamingo/
   ```

4. Build and install your local Vencord using the instructions for your platform:

   ```bash
   pnpm build
   ```

   Follow the [official Vencord installation instructions](https://docs.vencord.dev/installing/) to inject the locally built version into Discord. Restart Discord completely.
5. In **Discord Settings > Vencord > Plugins**, enable **Flamingo**. Open its settings, enable **Use WebRTC** if not already enabled, and restart Discord after changing this setting.
6. Join a voice channel, open the microphone context menu, and choose a voice filter. Remove the filter to return to your unmodified voice.

**First launch:** Flamingo downloads the appropriate native runtime and, when needed, the MeanVC2 assets and Python dependencies. The initial setup may take several minutes and requires an internet connection. Subsequent launches reuse installed assets. The two backends may use additional RAM while resident.

**Updating:** Pull the latest Flamingo changes, copy `integrations/vencord/` over the userplugin directory again, rebuild Vencord, and restart Discord.

## Configuration

| Setting | Purpose |
| --- | --- |
| Use WebRTC | Enables the browser WebRTC media engine used by Flamingo for microphone, camera and screen sharing. Requires a full Discord restart. |
| Backend | MeanVC2 (default) for supported neural voices, or the original native port. DSP filters use the native backend. |
| Threads | Configures native processing threads (1-8). |

## Downloads and source

- [Flamingo v1.0.1 release](https://github.com/fox3000foxy/Flamingo/releases/tag/v1.0.1) - native binaries, WASM and checksums.
- [`integrations/vencord/`](integrations/vencord/) - Vencord userplugin source.
- [`engine/`](engine/) - C++ audio engine and [`engine/api/flamingo.h`](engine/api/flamingo.h) C API.
- [`web/`](web/) - browser/WASM experiments.
- [`benchmarks/`](benchmarks/) - performance measurements.

The native audio API uses mono float32 PCM at 48 kHz. The core engine is written in C++20.

## Disclaimer

Flamingo is an independent, unofficial preservation project. It is not affiliated with or endorsed by Discord. Discord, its branding, and the historical voice filter artwork belong to their respective owners. The historical screenshot is included for identification and documentation, not as a claim of ownership. Functionality may change with Discord client updates.

## Desktop companion (early preview)

A separate [Tauri desktop application scaffold](desktop/) is under development. It uses the existing C++ engine through its C API; microphone capture and virtual microphone routing are not implemented yet. The Vencord plugin remains the recommended working integration.
