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
    return JSON.stringify({ menus: [...seen], candidates: matches.slice(0, 40).map(m => Function.prototype.toString.call(m).slice(0, 16000)) }, null, 2);
}
