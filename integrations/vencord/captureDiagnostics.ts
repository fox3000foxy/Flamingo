// SPDX-License-Identifier: GPL-3.0-or-later
// Passive instrumentation only: never replace tracks or device lists.
type MediaMethods = MediaDevices & {getUserMedia: MediaDevices['getUserMedia']; enumerateDevices: MediaDevices['enumerateDevices']};
let restore: (() => void) | undefined;
let counter = 0;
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
    const onDeviceChange = () => console.info('[Flamingo capture] devicechange');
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
        console.info('[Flamingo capture] enumerateDevices',result.map(d=>({kind:d.kind,label:d.label})));
        return result;
    };
    devices.getUserMedia = getWrapper;
    devices.enumerateDevices = enumerateWrapper;
    devices.addEventListener('devicechange',onDeviceChange);
    restore = () => {
        if(devices.getUserMedia === getWrapper) devices.getUserMedia = getUserMedia;
        if(devices.enumerateDevices === enumerateWrapper) devices.enumerateDevices = enumerateDevices;
        devices.removeEventListener('devicechange',onDeviceChange);
        restore = undefined;
    };
    console.info('[Flamingo capture] passive diagnostics enabled');
}
export function stopCaptureDiagnostics() {restore?.();}
