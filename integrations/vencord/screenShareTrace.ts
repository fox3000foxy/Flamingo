// SPDX-License-Identifier: GPL-3.0-or-later
// Trace and optional Electron capture bridge for WebRTC Go Live.
import { MediaEngineStore } from "@webpack/common";

const originals = new Map<string, Function>();
let timer: ReturnType<typeof setInterval> | undefined;
let activeEngine: any;
let captureEnabled = false;
let captureGeneration = 0;
let capturedStream: MediaStream | undefined;
let captureSourceId: string | undefined;
let pendingSourceId: string | undefined;

function stopCapture() {
    captureGeneration++;
    capturedStream?.getTracks().forEach(track => track.stop());
    capturedStream = undefined;
    captureSourceId = undefined;
    pendingSourceId = undefined;
}

async function attachCapture(engine: any, source: any, context: string) {
    const description = source?.desktopDescription;
    const id = description?.id;
    console.info("[Flamingo screen trace] capture request", { context, description, id });
    if (!id || context !== "stream") return;
    if (capturedStream && captureSourceId === id && capturedStream.getVideoTracks().some(track => track.readyState === "live")) return;
    if (pendingSourceId === id) return;
    const connection = [...(engine.connections ?? [])].find((c: any) => c.context === "stream" && c.streamUserId === c.userId);
    if (!connection) { console.info("[Flamingo screen trace] waiting for stream connection"); return; }
    pendingSourceId = id;
    const generation = ++captureGeneration;
    try {
        const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: id, maxFrameRate: 30 } } as any
        });
        if (generation !== captureGeneration) { stream.getTracks().forEach(track => track.stop()); return; }
        capturedStream?.getTracks().forEach(track => track.stop());
        capturedStream = stream;
        captureSourceId = id;

        const listeners = new Map<string, Set<Function>>();
        const desktop = {
            stream, id,
            getStreamId: () => id,
            refreshSpeaking() {},
            addListener(name: string, fn: Function) {
                if (!listeners.has(name)) listeners.set(name, new Set());
                listeners.get(name)!.add(fn);
                return this;
            },
            removeListener(name: string, fn: Function) { listeners.get(name)?.delete(fn); return this; },
            destroy() { stream.getTracks().forEach(track => track.stop()); },
            reset() {}
        };
        console.info("[Flamingo screen trace] attaching", { id, tracks: stream.getVideoTracks().length, hasSetter: typeof connection.setDesktopInput });
        connection.setDesktopInput(desktop);
        console.info("[Flamingo screen trace] capture attached", {
            id, tracks: stream.getVideoTracks().length,
            desktopPresent: !!connection.input?.desktop,
            senderTrack: connection.videoTransceiver?.sender.track?.label ?? null,
            direction: connection.videoTransceiver?.direction
        });
        stream.getVideoTracks()[0]?.addEventListener("ended", () => {
            if (capturedStream === stream) {
                connection.setDesktopInput(null);
                stopCapture();
            }
        }, { once: true });
    } catch (error) { console.warn("[Flamingo screen trace] capture failed", error); }
    finally { if (pendingSourceId === id) pendingSourceId = undefined; }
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
                captureEnabled,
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
    console.info("[Flamingo screen trace] capture toggle", { enabled });
    if (!enabled) stopCapture();
    if (enabled) startScreenShareTrace();
}
export function stopScreenShareTrace() {
    stopCapture();
    if (timer) clearInterval(timer);
    timer = undefined;
    restore();
}
