// SPDX-License-Identifier: GPL-3.0-or-later
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { startDiagnostics, stopDiagnostics } from "./diagnostics";
import { startMicrophoneMenu, stopMicrophoneMenu } from "./microphoneMenu";
import { startToolbarIcon, stopToolbarIcon } from "./toolbarIcon";
import { stopOutgoing } from "./outgoing";
import { stopMonitor } from "./monitor";
import { startDeviceTrace, stopDeviceTrace } from "./deviceTrace";
import { startCaptureDiagnostics, stopCaptureDiagnostics, setCaptureTestDevice } from "./captureDiagnostics";

const Native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
const settings = definePluginSettings({
    useWebRTC: { type: OptionType.BOOLEAN, description: "Experimental: prefer Discord browser WebRTC media engine over native. May disable desktop-only camera and screen sharing features. Requires a full Discord restart.", default: false },
    deviceTrace: { type: OptionType.BOOLEAN, description: "Read-only trace of Discord microphone store changes and setInputDevice source in DevTools.", default: false, onChange: (enabled: boolean) => {if(enabled) startDeviceTrace(); else stopDeviceTrace();} },
    captureTestDevice: { type: OptionType.BOOLEAN, description: "Experimental: add a fake Flamingo Test Microphone to renderer enumerateDevices results. Never select it for calls. Requires Capture Diagnostics and a device list refresh.", default: false, onChange: (enabled: boolean) => { setCaptureTestDevice(enabled); } },
    captureDiagnostics: { type: OptionType.BOOLEAN, description: "Log getUserMedia and enumerateDevices calls in the Discord renderer (no audio interception). View logs in DevTools. Restart voice capture after enabling.", default: false, onChange: (enabled: boolean) => { if(enabled) {startCaptureDiagnostics();setCaptureTestDevice(settings.store.captureTestDevice);} else stopCaptureDiagnostics(); } },
    backend: { type: OptionType.SELECT, description: "Custom MeanVC2 is the default neural voice converter. Original is our port of Discord discord_voice_filters-1.node; it can struggle to maintain RTF < 1 on lower-end CPUs. DSP filters use Original.", options: [{label:"Custom (MeanVC2)",value:"meanvc2",default:true},{label:"Original (discord_voice_filters-1.node port)",value:"native"}], onChange: async () => { stopMonitor(); await Native().stopEngine(); await Native().initialize(settings.store.backend === "meanvc2" ? 1 : settings.store.threads, (settings.store.backend === "meanvc2" ? "meanvc2" : "native")); } },
    threads: { type: OptionType.SLIDER, description: "Native Flamingo ONNX threads. MeanVC2 currently uses one CPU thread for best measured throughput.", default: 2, markers: [1,2,3,4,5,6,7,8], stickToMarkers: true, onChange: async (n: number) => { stopMonitor(); await Native().stopEngine(); await Native().initialize(settings.store.backend === "meanvc2" ? 1 : n, (settings.store.backend === "meanvc2" ? "meanvc2" : "native")); } },
});
export default definePlugin({
    name: "Flamingo",
    description: "Experimental local restoration of Discord voice filters.",
    authors: [{ name: "fox3000foxy", id: 724847846897221642n }],
    settings,
    patches: [{
        find: ".Ku.NATIVE,",
        replacement: {
            match: /\[(\i)\.Ku\.NATIVE,\1\.Ku\.WEBRTC\]\.find\(/,
            replace: "($self.settings.store.useWebRTC?[$1.Ku.WEBRTC,$1.Ku.NATIVE]:[$1.Ku.NATIVE,$1.Ku.WEBRTC]).find("
        }
    }, {
        // Browser media engine detects cameras but disables VIDEO for Electron.
        // Its VIDEO flag also gates the screen-share entry point in Discord.
        find: "getCodecSurvey is not implemented on MediaEngine of browsers.",
        predicate: () => settings.store.useWebRTC,
        replacement: {
            match: /case (\i)\.O5\.VIDEO:return \i\.g7/,
            replace: "case $1.O5.VIDEO:return true"
        }
    }, {
        // UnifiedConnection only creates video transceivers when this flag is true.
        find: "encodedInsertableStreams:",
        replacement: {
            match: /(\.videoSupported=)\i\.\i/,
            replace: "$1$self.settings.store.useWebRTC"
        }
    }, {
        // Limit the initial video offer to a locally supported encoder.
        // Electron may advertise H264 in SDP even when its sender cannot encode it.
        find: "encodedInsertableStreams:",
        replacement: {
            match: /(\.videoTransceiver=\i\.getTransceivers\(\)\[1\])/,
            replace: "$1,$self.preferVp8(this.videoTransceiver)"
        }
    }, {
        find: "getSupportedSecureFramesProtocolVersion called before DAVE was initialized",
        predicate: () => settings.store.useWebRTC,
        replacement: {
            match: /if\(!\i\.fetchDave\)/,
            replace: "if(false)"
        }
    }],
    preferVp8(transceiver: RTCRtpTransceiver) {
        if (!settings.store.useWebRTC) return;
        const codecs = RTCRtpSender.getCapabilities("video")?.codecs ?? [];
        const vp8 = codecs.filter(codec => ["video/vp8", "video/rtx"].includes(codec.mimeType.toLowerCase()));
        if (!vp8.some(codec => codec.mimeType.toLowerCase() === "video/vp8")) {
            console.warn("Flamingo: VP8 encoder unavailable; keeping default video codecs");
            return;
        }
        try {
            transceiver.setCodecPreferences(vp8);
            console.info("Flamingo: initial video transceiver restricted to VP8 and RTX");
        } catch (error) {
            console.warn("Flamingo: could not configure VP8", error);
        }
    },
    start() { stopOutgoing(); if(settings.store.deviceTrace) startDeviceTrace();  if(settings.store.captureDiagnostics) {startCaptureDiagnostics();setCaptureTestDevice(settings.store.captureTestDevice);} startDiagnostics(); startMicrophoneMenu(); startToolbarIcon(); void Native()?.initialize(settings.store.backend === "meanvc2" ? 1 : settings.store.threads, (settings.store.backend === "meanvc2" ? "meanvc2" : "native")).catch(e => console.error("Flamingo preload", e)); },
    stop() { stopDeviceTrace(); stopCaptureDiagnostics(); stopOutgoing(); stopMonitor(); stopToolbarIcon(); stopMicrophoneMenu(); stopDiagnostics(); void Native()?.stopEngine().catch(() => {}); }
});
