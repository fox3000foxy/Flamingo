// SPDX-License-Identifier: GPL-3.0-or-later
import definePlugin, { PluginNative } from "@utils/types";
import { startMicrophoneMenu, stopMicrophoneMenu } from "./microphoneMenu";
import { startToolbarIcon, stopToolbarIcon } from "./toolbarIcon";
import { startOutgoing, stopOutgoing } from "./outgoing";
import { setScreenShareCapture, stopScreenShareTrace } from "./screenShareTrace";
import { stopMonitor } from "./monitor";

const Native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
export default definePlugin({
    name: "Flamingo",
    description: "Local restoration of Discord voice filters.",
    authors: [{ name: "fox3000foxy", id: 724847846897221642n }],
    patches: [{
        find: ".Ku.NATIVE,",
        replacement: {
            match: /\[(\i)\.Ku\.NATIVE,\1\.Ku\.WEBRTC\]\.find\(/,
            replace: "[$1.Ku.WEBRTC,$1.Ku.NATIVE].find("
        }
    }, {
        // Browser media engine detects cameras but disables VIDEO for Electron.
        // Its VIDEO flag also gates the screen-share entry point in Discord.
        find: "getCodecSurvey is not implemented on MediaEngine of browsers.",
        replacement: {
            match: /case (\i)\.O5\.VIDEO:return \i\.g7/,
            replace: "case $1.O5.VIDEO:return true"
        }
    }, {
        // UnifiedConnection only creates video transceivers when this flag is true.
        find: "encodedInsertableStreams:",
        replacement: {
            match: /(\.videoSupported=)\i\.\i/,
            replace: "$1true"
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
        // Discord's codec event may select H264 even when the local video
        // transceiver can only encode VP8. Keep its codec and RTX PT aligned.
        find: "Renegotiating: Codecs changed",
        replacement: {
            match: /setCodecs\((\i),(\i),(\i)\)\{/,
            replace: "$&$2=$self.selectVideoCodec(this,$2);"
        }
    }, {
        find: "getSupportedSecureFramesProtocolVersion called before DAVE was initialized",
        replacement: {
            match: /if\(!\i\.fetchDave\)/,
            replace: "if(false)"
        }
    }],
    selectVideoCodec(connection: { codecs?: Array<{ name: string; type: string; payloadType: number; rtxPayloadType: number | null }> }, requested: string) {
        if (requested.toUpperCase() !== "H264") return requested;
        const vp8 = connection.codecs?.find(codec => codec.type === "video" && codec.name.toUpperCase() === "VP8" && codec.rtxPayloadType != null);
        if (!vp8) {
            console.warn("Flamingo: no VP8/RTX codec pair in local offer; keeping", requested);
            return requested;
        }
        return vp8.name;
    },
    preferVp8(transceiver: RTCRtpTransceiver) {
        const codecs = RTCRtpSender.getCapabilities("video")?.codecs ?? [];
        const vp8 = codecs.filter(codec => ["video/vp8", "video/rtx"].includes(codec.mimeType.toLowerCase()));
        if (!vp8.some(codec => codec.mimeType.toLowerCase() === "video/vp8")) {
            console.warn("Flamingo: VP8 encoder unavailable; keeping default video codecs");
            return;
        }
        try {
            transceiver.setCodecPreferences(vp8);
        } catch (error) {
            console.warn("Flamingo: could not configure VP8", error);
        }
    },
    start() { startOutgoing(); setScreenShareCapture(true); startMicrophoneMenu(); startToolbarIcon(); void Native()?.initialize(1, "meanvc2").catch(e => console.error("Flamingo preload", e)); },
    stop() { setScreenShareCapture(false); stopScreenShareTrace(); stopOutgoing(); stopMonitor(); stopToolbarIcon(); stopMicrophoneMenu(); void Native()?.stopEngine().catch(() => {}); }
});
