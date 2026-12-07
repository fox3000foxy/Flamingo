// SPDX-License-Identifier: GPL-3.0-or-later
import { app } from "electron";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type { IpcMainInvokeEvent } from "electron";

let worker: Worker | undefined;
let owner: number | undefined;
let next = 0;
const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
function shutdown(error = new Error("Flamingo stopped")) {
    const old = worker;
    worker = undefined; owner = undefined;
    for (const p of pending.values()) p.reject(error);
    pending.clear();
    void old?.terminate();
}
function request(event: IpcMainInvokeEvent, op: string, pcm?: Float32Array): Promise<any> {
    if (owner !== undefined && owner !== event.sender.id) throw new Error("Flamingo already in use");
    if (!worker) {
        const root = join(app.getPath("userData"), "flamingo");
        const w = worker = new Worker(join(root, "worker.cjs"), { workerData: root });
        owner = event.sender.id;
        w.on("message", ({ id, result, error }) => {
            const p = pending.get(id); if (!p) return;
            pending.delete(id);
            if (error) p.reject(new Error(error)); else p.resolve(result);
        });
        w.on("error", e => { if (worker === w) shutdown(e instanceof Error ? e : new Error(String(e))); });
        w.on("exit", () => { if (worker === w) shutdown(); });
        event.sender.once("destroyed", () => { if (worker === w) shutdown(); });
    }
    if (pending.size >= 32) throw new Error("Flamingo queue full");
    const id = ++next;
    return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        try { worker!.postMessage({ id, op, pcm }); }
        catch (e) { pending.delete(id); reject(e); }
    });
}
export function initialize(event: IpcMainInvokeEvent) { return request(event, "init"); }
export function processAudio(event: IpcMainInvokeEvent, pcm: Float32Array) {
    if (!(pcm instanceof Float32Array) || pcm.length !== 480) throw new Error("Expected 480 float32 samples");
    if (!worker || owner !== event.sender.id) throw new Error("Initialize Flamingo first");
    return request(event, "process", pcm);
}
export function stopEngine(event: IpcMainInvokeEvent) {
    if (owner === event.sender.id) shutdown();
}
