// SPDX-License-Identifier: GPL-3.0-or-later
import { app } from "electron";
import type { IpcMainInvokeEvent } from "electron";
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { existsSync } from "node:fs";
const { install, installModels, installAuxiliary } = require("./download.cjs");
const { installMeanVC2 } = require("./meanvc2-install.cjs");
let child: ChildProcessWithoutNullStreams | undefined;
let ready: Promise<boolean> | undefined;
let owner: number | undefined;
let epoch = 0;
let selectedBackend: "native" | "meanvc2" = "meanvc2";
let runningBackend: "native" | "meanvc2" | undefined;
let selectedThreads = 2;
const neuralVoices = new Set(["skye", "harper", "sebastien", "axel", "quinn", "justus", "solara"]);
let buffer = Buffer.alloc(0);
let pending: {count:number; resolve:(v:{pcm:Float32Array; nativeMs:number})=>void; reject:(e:Error)=>void; timer:ReturnType<typeof setTimeout>} | undefined;
function shutdown(error = new Error("Flamingo stopped")) {
    epoch++; ready = undefined; owner = undefined; runningBackend = undefined;
    const old = child; child = undefined; buffer = Buffer.alloc(0);
    if (pending) { clearTimeout(pending.timer); pending.reject(error); pending = undefined; }
    old?.kill();
}
export function initialize(event: IpcMainInvokeEvent, threads?: number, backend?: "native" | "meanvc2") {
    backend ??= selectedBackend;
    if (owner !== undefined && owner !== event.sender.id) throw Error("Flamingo already in use");
    if (ready) return ready;
    const n = threads ?? 2;
    if (!Number.isInteger(n) || n < 1 || n > 8) throw Error("Invalid thread count");
    selectedBackend = backend;
    selectedThreads = n;
    owner = event.sender.id;
    const ticket = epoch;
    event.sender.once("destroyed", () => { if(ticket === epoch) shutdown(); });
    const task = (async () => {
        const root = join(app.getPath("userData"), "flamingo");
        const runtime = backend === "native" ? await install(root) : undefined;
        if (backend === "native") { await installModels(root); await installAuxiliary(root); }
        const customInstall = backend === "meanvc2" && !process.env.FLAMINGO_MEANVC2_DIR ? await installMeanVC2(root) : undefined;

        if(ticket !== epoch || event.sender.isDestroyed()) throw Error("Startup cancelled");
        return new Promise<boolean>((resolve,reject) => {
            const custom = backend === "meanvc2";
            const customDir = process.env.FLAMINGO_MEANVC2_DIR || customInstall?.dir || join(root, "meanvc2-custom");
            const executable = custom ? (process.env.FLAMINGO_MEANVC2_PYTHON || customInstall?.python || (process.platform === "win32" && existsSync(join(customDir, ".venv", "Scripts", "python.exe")) ? join(customDir, ".venv", "Scripts", "python.exe") : (process.platform === "win32" ? "python" : "python3"))) : join(runtime!, process.platform === "win32" ? "flamingo-server.exe" : "flamingo-server");
            if (custom && !existsSync(join(customDir, "stdio_server.py"))) {
                reject(Error("MeanVC2 not installed. Set FLAMINGO_MEANVC2_DIR to the custom backend folder (see integrations/vencord/MEANVC2.md), or select Original."));
                return;
            }
            const args = custom ? [join(customDir,"stdio_server.py")] : [root];
            const w = child = spawn(executable, args, {cwd:custom ? customDir : runtime, windowsHide:true, env:{...process.env, MEANVC2_ONNX_ROOT: process.env.MEANVC2_ONNX_ROOT || customDir, FLAMINGO_THREADS:String(n), FLAMINGO_PROFILE:"1", FLAMINGO_PIPELINE:"1"}});
            let initialized = false;
            const timer = setTimeout(()=>fail(Error("Flamingo startup timeout")),120000);
            function fail(e:Error) { clearTimeout(timer); reject(e); if(child===w) shutdown(e); }
            w.on("error",fail); w.stdin.on("error",fail);
            w.on("exit",code=>fail(Error("Flamingo server exited: "+code)));
            w.stderr.on("data",data=>{ console.error("Flamingo:",String(data)); try { appendFileSync(join(root,"profilage.log"),data); } catch(e) { console.error("Flamingo profile write:",e); } });
            w.stdout.on("data",(data:Buffer)=>{
                if(child!==w)return;
                buffer=Buffer.concat([buffer,data]);
                if(!initialized){
                    if(buffer.length<4)return;
                    if(buffer.subarray(0,4).toString()!=="FLM1"){fail(Error("Invalid Flamingo handshake"));return;}
                    buffer=buffer.subarray(4); initialized=true; runningBackend = backend; clearTimeout(timer);resolve(true);
                }
                if(buffer.length<8)return;
                const count=buffer.readUInt32LE(0);
                if(!pending || count!==pending.count){fail(Error("Invalid Flamingo response"));return;}
                if(buffer.length<8+count*4)return;
                const nativeMs=buffer.readFloatLE(4);
                const pcm=new Float32Array(count);
                Buffer.from(pcm.buffer).set(buffer.subarray(8,8+count*4));
                buffer=buffer.subarray(8+count*4);
                const p=pending;pending=undefined;clearTimeout(p.timer);p.resolve({pcm,nativeMs});
            });
        });
    })();
    ready=task;
    void task.catch(e=>{if(ticket===epoch)shutdown(e instanceof Error?e:Error(String(e)));});
    return task;
}
export async function processAudio(event:IpcMainInvokeEvent,pcm:Float32Array, effect = "skye") {
    if(!(pcm instanceof Float32Array)||pcm.length<480||pcm.length>7680||pcm.length%480)throw Error("Expected 1–16 blocks of 480 float32 samples");
    if(owner!==event.sender.id||!ready)throw Error("Initialize Flamingo first");
    await ready;
    const requiredBackend = selectedBackend === "meanvc2" && !neuralVoices.has(effect) ? "native" : selectedBackend;
    if (runningBackend !== requiredBackend) {
        const threads = requiredBackend === "meanvc2" ? 1 : selectedThreads;
        shutdown();
        await initialize(event, threads, requiredBackend);
        selectedBackend = "meanvc2";
    }
    if(!child||owner!==event.sender.id||pending)throw Error("Flamingo unavailable or busy");
    const id = ["skye","cave","megaphone","space_bunny","robot","deepfried","villain","ghost","tunes","harper","sebastien","axel","quinn","justus","solara"].indexOf(effect); if(id<0)throw Error("Unsupported filter");
    const frame=Buffer.alloc(4+pcm.byteLength);frame.writeUInt32LE(pcm.length | (id << 24));Buffer.from(pcm.buffer,pcm.byteOffset,pcm.byteLength).copy(frame,4);
    return new Promise<{pcm:Float32Array; nativeMs:number}>((resolve,reject)=>{
        pending={count:pcm.length,resolve,reject,timer:setTimeout(()=>shutdown(Error("Flamingo audio timeout")),15000)};
        child!.stdin.write(frame,e=>{if(e)shutdown(e);});
    });
}
export function stopEngine(event:IpcMainInvokeEvent){if(owner===event.sender.id)shutdown();}
