// SPDX-License-Identifier: GPL-3.0-or-later
import { app } from "electron";
import { access, readFile } from "node:fs/promises";
import { join } from "node:path";
import { Worker } from "node:worker_threads";
import type { IpcMainInvokeEvent } from "electron";

// Bundled by esbuild into the Electron main process.
const { install, installModels, installAuxiliary } = require("./download.cjs") as { install(root: string): Promise<string>; installModels(root: string): Promise<void>; installAuxiliary(root: string): Promise<void> };
let installation: Promise<string> | undefined;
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
async function request(event: IpcMainInvokeEvent, op: string, pcm?: Float32Array): Promise<any> {
    if (owner !== undefined && owner !== event.sender.id) throw new Error("Flamingo already in use");
    if (!worker) {
        const root = join(app.getPath("userData"), "flamingo");
        const runtime = await (installation ??= install(root).then(async runtime => { await installModels(root); await installAuxiliary(root); return runtime; }).finally(() => { installation = undefined; }));
        if (event.sender.isDestroyed()) throw new Error("Discord window closed");
        if (owner !== undefined && owner !== event.sender.id) throw new Error("Flamingo already in use");
        if (!worker) {
        for (const asset of ["onnx", "vector_05.f32", "resampler-tables.bin"]) {
            try { await access(join(root, asset)); }
            catch { throw new Error("Native runtime installed; missing Skye asset: " + asset); }
        }
        if (worker) return request(event, op, pcm);
        const source = await readFile(join(runtime, "worker.cjs"), "utf8");
        if (worker) return request(event, op, pcm);
        const w = worker = new Worker(source.replace("join(root,'flamingo.node')", JSON.stringify(join(runtime, "flamingo.node"))), { eval: true, workerData: root });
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
