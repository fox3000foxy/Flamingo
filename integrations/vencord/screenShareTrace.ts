// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only tracing of the browser engine's Go Live source handoff.
import { MediaEngineStore } from "@webpack/common";

const originals = new Map<string, Function>();
let timer: ReturnType<typeof setInterval> | undefined;
let activeEngine: any;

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
export function stopScreenShareTrace() {
    if (timer) clearInterval(timer);
    timer = undefined;
    restore();
}
