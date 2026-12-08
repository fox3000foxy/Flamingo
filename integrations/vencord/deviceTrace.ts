// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only trace. Never inject devices, invoke setters, or modify native modules.
import { MediaEngineStore } from "@webpack/common";
import { findByProps } from "@webpack";
let active = false;
let previous = "";
const snapshot = () => {
    const devices = MediaEngineStore.getInputDevices();
    return {
        selected: MediaEngineStore.getInputDeviceId(),
        devices: Object.values(devices).map(d => ({id:d.id,name:d.name})),
    };
};
const changed = () => {
    const state = snapshot();
    const signature = JSON.stringify(state);
    if (signature !== previous) {
        previous = signature;
        console.info("[Flamingo device trace] store changed", state);
    }
};
export function startDeviceTrace() {
    if (active) return;
    active = true;
    previous = "";
    MediaEngineStore.addChangeListener(changed);
    changed();
    const actions = findByProps("setInputDevice", "setOutputDevice") as {setInputDevice?: (...args: any[]) => unknown} | undefined;
    console.info("[Flamingo device trace] setter source", actions?.setInputDevice ? Function.prototype.toString.call(actions.setInputDevice).slice(0,8000) : "not found");
    console.info("[Flamingo device trace] store methods", Object.getOwnPropertyNames(Object.getPrototypeOf(MediaEngineStore)).filter(k=>/input|device/i.test(k)));
}
export function stopDeviceTrace() {
    if (!active) return;
    MediaEngineStore.removeChangeListener(changed);
    active = false;
    previous = "";
}
