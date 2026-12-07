// SPDX-License-Identifier: GPL-3.0-or-later
import { definePluginSettings } from "@api/Settings";
import definePlugin, { OptionType, PluginNative } from "@utils/types";
import { Button } from "@components/Button";
import { startDiagnostics, stopDiagnostics, inspectMicrophone, inspectVoiceBridge } from "./diagnostics";
import { startMicrophoneMenu, stopMicrophoneMenu } from "./microphoneMenu";
import { startToolbarIcon, stopToolbarIcon } from "./toolbarIcon";
import { stopMonitor } from "./monitor";
import { useState } from "@webpack/common";

const Native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
function TestPanel() {
    const [status, setStatus] = useState("Not tested");
    const [busy, setBusy] = useState(false);
    async function test() {
        setBusy(true);
        try {
            await Native().initialize();
            const t = performance.now();
            for (let i = 0; i < 32; i++) await Native().processAudio(new Float32Array(480));
            setStatus("Native engine OK: " + Math.round(performance.now() - t) + " ms / 320 ms silence");
        } catch (e) { setStatus(String(e)); }
        finally { setBusy(false); }
    }
    return <div><Button disabled={busy} onClick={test}>Test Flamingo native engine</Button><p>{status}</p></div>;
}
function DiagnosticsPanel() {
    const [status, setStatus] = useState("Open the microphone dropdown before collecting.");
    return <div><Button onClick={async () => {
        try { await navigator.clipboard.writeText(inspectMicrophone()); setStatus("Diagnostic copied to clipboard."); }
        catch(e) { setStatus(String(e)); }
    }}>Copy microphone menu diagnostic</Button><Button onClick={async()=>{try {await navigator.clipboard.writeText(inspectVoiceBridge());setStatus("Voice bridge diagnostic copied.");}catch(e){setStatus(String(e));}}}>Copy native voice bridge diagnostic</Button><p>{status}</p></div>;
}
const settings = definePluginSettings({
    diagnostics: { type: OptionType.COMPONENT, description: "Find current microphone menu", component: DiagnosticsPanel },
    nativeTest: { type: OptionType.COMPONENT, description: "Test local Skye engine", component: TestPanel }
});
export default definePlugin({
    name: "Flamingo",
    description: "Experimental local restoration of Discord voice filters.",
    authors: [{ name: "fox3000foxy", id: 724847846897221642n }],
    settings,
    start() { startDiagnostics(); startMicrophoneMenu(); startToolbarIcon(); void Native()?.initialize().catch(e => console.error("Flamingo preload", e)); },
    stop() { stopMonitor(); stopToolbarIcon(); stopMicrophoneMenu(); stopDiagnostics(); void Native()?.stopEngine().catch(() => {}); }
});
