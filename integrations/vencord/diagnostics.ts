import { addGlobalContextMenuPatch, removeGlobalContextMenuPatch } from "@api/ContextMenu";
import { findAll } from "@webpack";
const seen = new Set<string>();
const observe = (id: string) => {
    if (!seen.has(id)) { seen.add(id); console.info("[Flamingo] menu:", id); }
};
export function startDiagnostics() { addGlobalContextMenuPatch(observe); }
export function stopDiagnostics() { removeGlobalContextMenuPatch(observe); seen.clear(); }
export function inspectMicrophone() {
    const matches = findAll(m => typeof m === "function" && /getInputDevices|setInputDevice|inputDeviceId|MICROPHONE_SETTINGS/.test(Function.prototype.toString.call(m)));
    return JSON.stringify({ menus: [...seen], toolbar: Array.from(document.querySelectorAll('[class*="panels_"] button, [class*="panels_"] [role="button"]')).map(e=>({label:e.getAttribute("aria-label"),title:e.getAttribute("title"),className:e.className,svg:e.querySelector("svg")?.outerHTML})), candidates: matches.slice(0, 40).map(m => Function.prototype.toString.call(m).slice(0, 16000)) }, null, 2);
}

// Inspect the desktop voice bridge without invoking any audio methods.
export function inspectVoiceBridge() {
    const voice = DiscordNative.nativeModules.requireModule("discord_voice");
    const keys = new Set<string>();
    for (let obj = voice; obj && obj !== Object.prototype; obj = Object.getPrototypeOf(obj))
        for (const key of Object.getOwnPropertyNames(obj)) keys.add(key);
    return JSON.stringify({ exports: [...keys].sort(),
        prototypes: Object.fromEntries(["VoiceConnection","VoiceReplayConnection"].map(name => {
            const ctor = (voice as any)[name];
            return [name, ctor?.prototype ? Object.getOwnPropertyNames(ctor.prototype) : []];
        })),
        filterCandidates: findAll(m => typeof m === "function" && /applyMediaFilterSettings|startRecordingRawSamples|stopRecordingRawSamples/.test(Function.prototype.toString.call(m))).slice(0,30).map(m => Function.prototype.toString.call(m).slice(0,24000)),
        candidates: findAll(m => typeof m === "function" && /setVoiceFilter|setAudioCallback|setTransportOptions|discord_voice|setLocalAudio/.test(Function.prototype.toString.call(m))).slice(0,30).map(m=>Function.prototype.toString.call(m).slice(0,12000)) },null,2);
}
