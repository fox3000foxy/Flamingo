// SPDX-License-Identifier: GPL-3.0-or-later
import { MediaEngineStore } from "@webpack/common";
const id = "flamingo-test";
const fake = {id, deviceType:"audioinput", index:99, name:"Flamingo Virtual Microphone", disabled:false, guid:id};
let installed = false;
export function injectTestStoreDevice() {
    const devices = MediaEngineStore.getInputDevices() as unknown as Record<string, typeof fake>;
    if (!devices || devices[id]) return;
    devices[id] = fake;
    installed = true;
    MediaEngineStore.emitChange();
    console.info("[Flamingo device test] injected into MediaEngineStore");
}
export function removeTestStoreDevice() {
    if (!installed) return;
    const devices = MediaEngineStore.getInputDevices() as unknown as Record<string, typeof fake>;
    if (devices?.[id] === fake) {
        delete devices[id];
        MediaEngineStore.emitChange();
    }
    installed = false;
}
