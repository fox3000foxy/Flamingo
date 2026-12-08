// SPDX-License-Identifier: GPL-3.0-or-later
// Diagnostic-only instrumentation. Fake device is never opened or captured.
type MediaMethods = MediaDevices & {getUserMedia: MediaDevices['getUserMedia']; enumerateDevices: MediaDevices['enumerateDevices']};
let restore: (() => void) | undefined;
let counter = 0;
let injectTestDevice = false;
let lastDeviceSignature = "";
const testId = "flamingo-test-microphone";
export function setCaptureTestDevice(enabled: boolean) {
    injectTestDevice = enabled;
    lastDeviceSignature = "";
    console.info('[Flamingo capture] test device', enabled ? 'enabled' : 'disabled');
    // Do not synthesize devicechange: observe whether Discord refreshes its list naturally.
}
function describe(constraints: MediaStreamConstraints | undefined) {
    if (!constraints) return null;
    const audio = constraints.audio;
    return {audio: !!audio, video: !!constraints.video,
        audioDeviceId: typeof audio === 'object' && audio !== null ? audio.deviceId : undefined};
}
export function captureDiagnosticsActive() {return !!restore;}
export function startCaptureDiagnostics() {
    if (restore || !navigator.mediaDevices) return;
    const devices = navigator.mediaDevices as MediaMethods;
    const getUserMedia = devices.getUserMedia;
    const enumerateDevices = devices.enumerateDevices;
    const onDeviceChange = () => {lastDeviceSignature = "";console.info('[Flamingo capture] devicechange');};
    const getWrapper: typeof getUserMedia = async function(constraints) {
        const id = ++counter;
        console.info('[Flamingo capture] getUserMedia request', id, describe(constraints));
        try {
            const stream = await getUserMedia.call(devices, constraints);
            console.info('[Flamingo capture] getUserMedia result', id, {
                audio: stream.getAudioTracks().map(t => ({label:t.label, enabled:t.enabled, muted:t.muted, readyState:t.readyState})),
                videoCount:stream.getVideoTracks().length
            });
            return stream;
        } catch(e) {console.warn('[Flamingo capture] getUserMedia failed', id, String(e)); throw e;}
    };
    const enumerateWrapper: typeof enumerateDevices = async function() {
        const result = await enumerateDevices.call(devices);
        const devicesList = injectTestDevice ? [...result, {
            deviceId: testId,
            groupId: "flamingo-test",
            kind: "audioinput" as MediaDeviceKind,
            label: "Flamingo Test Microphone",
            toJSON() { return {deviceId:this.deviceId,groupId:this.groupId,kind:this.kind,label:this.label}; }
        } as MediaDeviceInfo] : result;
        const signature = JSON.stringify(devicesList.map(d=>[d.kind,d.deviceId,d.label]));
        if(signature !== lastDeviceSignature) {
            lastDeviceSignature = signature;
            console.info('[Flamingo capture] enumerateDevices', devicesList.map(d=>({kind:d.kind,label:d.label,deviceId:d.deviceId})));
        }
        return devicesList;
    };
    devices.getUserMedia = getWrapper;
    devices.enumerateDevices = enumerateWrapper;
    devices.addEventListener('devicechange',onDeviceChange);
    restore = () => {
        if(devices.getUserMedia === getWrapper) devices.getUserMedia = getUserMedia;
        if(devices.enumerateDevices === enumerateWrapper) devices.enumerateDevices = enumerateDevices;
        devices.removeEventListener('devicechange',onDeviceChange);
        restore = undefined;
        injectTestDevice = false;
        lastDeviceSignature = "";
    };
    console.info('[Flamingo capture] passive diagnostics enabled');
}
export function stopCaptureDiagnostics() {restore?.();}
