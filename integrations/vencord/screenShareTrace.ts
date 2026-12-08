// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only tracing of the browser engine's Go Live source handoff.
import { MediaEngineStore } from "@webpack/common";

const originals = new Map<string, Function>();
let timer: ReturnType<typeof setInterval> | undefined;
let activeEngine: any;
let captureEnabled = false;
let captureGeneration = 0;
let capturedStream: MediaStream | undefined;
let captureSourceId: string | undefined;

function stopCapture() {
    captureGeneration++;
    capturedStream?.getTracks().forEach(track => track.stop());
    capturedStream = undefined;
    captureSourceId = undefined;
}

async function attachCapture(engine: any, source: any, context: string) {
    const generation = ++captureGeneration;
    const id = source?.desktopDescription?.id;
    if (!id || context !== "stream") return;
    if (capturedStream && captureSourceId === id && capturedStream.getVideoTracks().some(track => track.readyState === "live")) return;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: id, maxFrameRate: 30 } } as any
        });
        if (generation !== captureGeneration) { stream.getTracks().forEach(track => track.stop()); return; }
        capturedStream?.getTracks().forEach(track => track.stop());
        capturedStream = stream;
        captureSourceId = id;
        const connection = [...(engine.connections ?? [])].find((c: any) => c.context === "stream" && c.streamUserId === c.userId);
        if (!connection) { stopCapture(); return; }
        const listeners = new Map<string, Set<Function>>();
        const desktop = {
            stream, id,
            getStreamId: () => id,
            addListener(name: string, fn: Function) {
                if (!listeners.has(name)) listeners.set(name, new Set());
                listeners.get(name)!.add(fn);
                return this;
            },
            removeListener(name: string, fn: Function) { listeners.get(name)?.delete(fn); return this; },
            destroy() { stream.getTracks().forEach(track => track.stop()); },
            reset() {}
        };
        connection.setDesktopInput(desktop);
        console.info("[Flamingo screen trace] capture attached", { id, tracks: stream.getVideoTracks().length });
        stream.getVideoTracks()[0]?.addEventListener("ended", () => {
            if (capturedStream === stream) {
                connection.setDesktopInput(null);
                stopCapture();
            }
        }, { once: true });
    } catch (error) { console.warn("[Flamingo screen trace] capture failed", error); }
}


function install() {
    const engine: any = MediaEngineStore.getMediaEngine();
    if (!engine || engine === activeEngine) return;
    restore();
    activeEngine = engine;
    for (const name of ["getDesktopSource", "setGoLiveSource"]) {
        const original = engine[name];
        if (typeof original !== "function") continue;
        originals.set(name, original);
        engine[name] = function (...args: any[]) {
            console.info("[Flamingo screen trace]", name, {
                args: args.map(arg => typeof arg === "object" && arg !== null
                    ? { keys: Object.keys(arg), desktopDescription: arg.desktopDescription, cameraDescription: arg.cameraDescription }
                    : arg),
                pending: Object.keys(this.pendingDesktopInputs ?? {}),
                connections: [...(this.connections ?? [])].map((c: any) => ({ context: c.context, streamUserId: c.streamUserId, userId: c.userId }))
            });
            const result = original.apply(this, args);
            if (name === "setGoLiveSource" && captureEnabled) {
                if (args[0] == null) { stopCapture(); }
                else if (args[0]?.desktopDescription && !this.pendingDesktopInputs?.[args[0].desktopDescription.id])
                    void attachCapture(this, args[0], args[1]);
            }
            if (result && typeof result.then === "function")
                result.then((value: unknown) => console.info("[Flamingo screen trace]", name, "resolved", value),
                    (error: unknown) => console.warn("[Flamingo screen trace]", name, "rejected", error));
            return result;
        };
    }
}
function restore() {
    if (activeEngine) for (const [name, original] of originals)
        activeEngine[name] = original;
    originals.clear();
    activeEngine = undefined;
}
export function startScreenShareTrace() {
    install();
    timer ??= setInterval(install, 1000);
}
export function setScreenShareCapture(enabled: boolean) {
    captureEnabled = enabled;
    if (!enabled) stopCapture();
    if (enabled) startScreenShareTrace();
}
export function stopScreenShareTrace() {
    stopCapture();
    if (timer) clearInterval(timer);
    timer = undefined;
    restore();
}
