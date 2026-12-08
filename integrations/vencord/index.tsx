// SPDX-License-Identifier: GPL-3.0-or-later
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { startDiagnostics, stopDiagnostics } from "./diagnostics";
import { startMicrophoneMenu, stopMicrophoneMenu } from "./microphoneMenu";
import { startToolbarIcon, stopToolbarIcon } from "./toolbarIcon";
import { stopOutgoing } from "./outgoing";
import { stopMonitor } from "./monitor";
import { startCaptureDiagnostics, stopCaptureDiagnostics } from "./captureDiagnostics";

const Native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
const settings = definePluginSettings({
    captureDiagnostics: { type: OptionType.BOOLEAN, description: "Log getUserMedia and enumerateDevices calls in the Discord renderer (no audio interception). View logs in DevTools. Restart voice capture after enabling.", default: false, onChange: (enabled: boolean) => { if(enabled) startCaptureDiagnostics(); else stopCaptureDiagnostics(); } },
    backend: { type: OptionType.SELECT, description: "Custom MeanVC2 is the default neural voice converter. Original is our port of Discord discord_voice_filters-1.node; it can struggle to maintain RTF < 1 on lower-end CPUs. DSP filters use Original.", options: [{label:"Custom (MeanVC2)",value:"meanvc2",default:true},{label:"Original (discord_voice_filters-1.node port)",value:"native"}], onChange: async () => { stopMonitor(); await Native().stopEngine(); await Native().initialize(settings.store.backend === "meanvc2" ? 1 : settings.store.threads, (settings.store.backend === "meanvc2" ? "meanvc2" : "native")); } },
    threads: { type: OptionType.SLIDER, description: "Native Flamingo ONNX threads. MeanVC2 currently uses one CPU thread for best measured throughput.", default: 2, markers: [1,2,3,4,5,6,7,8], stickToMarkers: true, onChange: async (n: number) => { stopMonitor(); await Native().stopEngine(); await Native().initialize(settings.store.backend === "meanvc2" ? 1 : n, (settings.store.backend === "meanvc2" ? "meanvc2" : "native")); } },
});
export default definePlugin({
    name: "Flamingo",
    description: "Experimental local restoration of Discord voice filters.",
    authors: [{ name: "fox3000foxy", id: 724847846897221642n }],
    settings,
    start() { stopOutgoing(); if(settings.store.captureDiagnostics) startCaptureDiagnostics(); startDiagnostics(); startMicrophoneMenu(); startToolbarIcon(); void Native()?.initialize(settings.store.backend === "meanvc2" ? 1 : settings.store.threads, (settings.store.backend === "meanvc2" ? "meanvc2" : "native")).catch(e => console.error("Flamingo preload", e)); },
    stop() { stopCaptureDiagnostics(); stopOutgoing(); stopMonitor(); stopToolbarIcon(); stopMicrophoneMenu(); stopDiagnostics(); void Native()?.stopEngine().catch(() => {}); }
});
