// SPDX-License-Identifier: GPL-3.0-or-later
import { app, utilityProcess } from "electron";
import { access, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { UtilityProcess } from "electron";
import type { IpcMainInvokeEvent } from "electron";

// Bundled by esbuild into the Electron main process.
const { install, installModels, installAuxiliary } = require("./download.cjs") as { install(root: string): Promise<string>; installModels(root: string): Promise<void>; installAuxiliary(root: string): Promise<void> };
let installation: Promise<string> | undefined;
let worker: UtilityProcess | undefined;
let owner: number | undefined;
let next = 0;
let ready: Promise<any> | undefined;
let epoch = 0;
const pending = new Map<number, { resolve: (value: any) => void; reject: (error: Error) => void }>();
function shutdown(error = new Error("Flamingo stopped")) {
    epoch++; ready = undefined;
    const old = worker;
    worker = undefined; owner = undefined;
    for (const p of pending.values()) p.reject(error);
    pending.clear();
    old?.kill();
}
async function request(event: IpcMainInvokeEvent, op: string, pcm?: Float32Array): Promise<any> {
    const ticket = epoch;
    if (owner !== undefined && owner !== event.sender.id) throw new Error("Flamingo already in use");
    if (!worker) {
        const root = join(app.getPath("userData"), "flamingo");
        const runtime = await (installation ??= install(root).then(async runtime => { await installModels(root); await installAuxiliary(root); return runtime; }).finally(() => { installation = undefined; }));
        if (ticket !== epoch || event.sender.isDestroyed()) throw new Error("Flamingo startup cancelled");
        if (owner !== undefined && owner !== event.sender.id) throw new Error("Flamingo already in use");
        if (!worker) {
        for (const asset of ["onnx", "vector_05.f32", "resampler-tables.bin"]) {
            try { await access(join(root, asset)); }
            catch { throw new Error("Native runtime installed; missing Skye asset: " + asset); }
        }
        if (worker) return request(event, op, pcm);
        const entry = join(runtime, "isolated-engine.cjs");
        await writeFile(entry, `
const { join } = require("node:path");
const port = process.parentPort;
const root = process.argv[2];
let engine, session;
function mark(stage) { port.postMessage({stage}); }
port.on("message", ({data: {id, op, pcm}}) => {
 let stage = "load addon";
 try {
  if (op === "init") {
   mark("load addon");
   engine ??= require(join(__dirname, "flamingo.node"));
   stage = "create Skye session";
   mark(stage);
   if (session) engine.close(session);
   session = engine.create("skye", [join(root,"onnx"),join(root,"vector_05.f32"),join(root,"resampler-tables.bin")]);
   port.postMessage({id,result:true});
  } else if (op === "process") {
   stage = "process audio";
   if (!session) throw Error("No session");
   for (let offset=0; offset<pcm.length; offset+=480) engine.process(session,pcm.subarray(offset,offset+480));
   port.postMessage({id,result:pcm});
  }
 } catch(e) { port.postMessage({id,error:stage+": "+String(e)}); }
});
`);
        if (worker) return request(event, op, pcm);
        if (ticket !== epoch || event.sender.isDestroyed()) throw new Error("Flamingo startup cancelled");
        const w = worker = utilityProcess.fork(entry, [root], { serviceName: "Flamingo native engine" });
        owner = event.sender.id;
        let stage = "startup";
        w.on("message", ({ id, result, error, stage: reportedStage }) => {
            if (reportedStage) { stage = reportedStage; return; }
            const p = pending.get(id); if (!p) return;
            pending.delete(id);
            if (error) p.reject(new Error(error)); else p.resolve(result);
        });
        
        w.on("exit", code => { if (worker === w) shutdown(new Error("Flamingo isolated process exited at " + stage + ": " + code)); });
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
export function initialize(event: IpcMainInvokeEvent) {
    if (owner !== undefined && owner !== event.sender.id) throw new Error("Flamingo already in use");
    if (!ready) {
        const task = request(event, "init");
        ready = task;
        void task.catch(() => { if (ready === task) ready = undefined; });
    }
    return ready;
}
export function processAudio(event: IpcMainInvokeEvent, pcm: Float32Array) {
    if (!(pcm instanceof Float32Array) || pcm.length < 480 || pcm.length > 7680 || pcm.length % 480 !== 0) throw new Error("Expected 1–16 blocks of 480 float32 samples");
    if (!worker || owner !== event.sender.id) throw new Error("Initialize Flamingo first");
    return request(event, "process", pcm);
}
export function stopEngine(event: IpcMainInvokeEvent) {
    if (owner === undefined || owner === event.sender.id) shutdown();
}
