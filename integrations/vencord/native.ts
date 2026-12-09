// SPDX-License-Identifier: GPL-3.0-or-later
import { app } from "electron";
import type { IpcMainInvokeEvent } from "electron";
import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { existsSync } from "node:fs";
const { install, installAuxiliary } = require("./download.cjs");
const { installMeanVC2 } = require("./meanvc2-install.cjs");
type Backend = "native" | "meanvc2";
type Result = {pcm: Float32Array; nativeMs: number};
type Pending = {count: number; resolve: (value: Result) => void; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout>};
type Session = {child?: ChildProcessWithoutNullStreams; ready?: Promise<boolean>; buffer: Buffer; pending?: Pending; generation: number};
const sessions: Record<Backend, Session> = {
    native: {buffer: Buffer.alloc(0), generation: 0},
    meanvc2: {buffer: Buffer.alloc(0), generation: 0}
};
let owner: number | undefined;
let selectedBackend: Backend = "meanvc2";
let selectedThreads = 2;
const processingTails: Record<Backend, Promise<void>> = {native: Promise.resolve(), meanvc2: Promise.resolve()};
const neuralVoices = new Set(["skye", "harper", "sebastien", "axel", "quinn", "justus", "solara"]);
const effects = ["skye","cave","megaphone","space_bunny","robot","deepfried","villain","ghost","tunes","harper","sebastien","axel","quinn","justus","solara"];

function shutdownSession(session: Session, error = new Error("Flamingo stopped")) {
    session.generation++;
    const child = session.child;
    session.child = undefined;
    session.ready = undefined;
    session.buffer = Buffer.alloc(0);
    if (session.pending) {
        clearTimeout(session.pending.timer);
        session.pending.reject(error);
        session.pending = undefined;
    }
    child?.kill();
}
function shutdown() {
    shutdownSession(sessions.native);
    shutdownSession(sessions.meanvc2);
    owner = undefined;
}

async function startSession(event: IpcMainInvokeEvent, backend: Backend, threads: number): Promise<boolean> {
    const session = sessions[backend];
    if (session.ready) return session.ready;
    const generation = session.generation;
    const task = (async () => {
        const root = join(app.getPath("userData"), "flamingo");
        const runtime = backend === "native" ? await install(root) : undefined;
        if (backend === "native") { await installAuxiliary(root); }
        const customInstall = backend === "meanvc2" && !process.env.FLAMINGO_MEANVC2_DIR ? await installMeanVC2(root) : undefined;
        if (generation !== session.generation || event.sender.isDestroyed()) throw Error("Startup cancelled");
        return new Promise<boolean>((resolve, reject) => {
            const custom = backend === "meanvc2";
            const customDir = process.env.FLAMINGO_MEANVC2_DIR || customInstall?.dir || join(root, "meanvc2-custom");
            const executable = custom ? (process.env.FLAMINGO_MEANVC2_PYTHON || customInstall?.python || (process.platform === "win32" && existsSync(join(customDir, ".venv", "Scripts", "python.exe")) ? join(customDir, ".venv", "Scripts", "python.exe") : (process.platform === "win32" ? "python" : "python3"))) : join(runtime!, process.platform === "win32" ? "flamingo-server.exe" : "flamingo-server");
            if (custom && !existsSync(join(customDir, "stdio_server.py"))) {
                reject(Error("MeanVC2 not installed"));
                return;
            }
            const args = custom ? [join(customDir, "stdio_server.py")] : [root];
            const child = spawn(executable, args, {cwd: custom ? customDir : runtime, windowsHide: true, env: {...process.env, MEANVC2_ONNX_ROOT: process.env.MEANVC2_ONNX_ROOT || customDir, FLAMINGO_THREADS: String(threads), FLAMINGO_PROFILE: "1", FLAMINGO_PIPELINE: "1"}});
            session.child = child;
            let initialized = false;
            const timer = setTimeout(() => fail(Error("Flamingo startup timeout")), 120000);
            function fail(error: Error) {
                clearTimeout(timer);
                reject(error);
                if (session.child === child) shutdownSession(session, error);
            }
            child.on("error", fail);
            child.stdin.on("error", fail);
            child.on("exit", (code, signal) => fail(Error(`Flamingo ${backend} server exited: code=${code} signal=${signal}`)));
            child.stderr.on("data", data => {
                console.error("Flamingo:", String(data));
                try { appendFileSync(join(root, "profilage.log"), data); } catch { /* Optional profiling. */ }
            });
            child.stdout.on("data", (data: Buffer) => {
                if (session.child !== child) return;
                session.buffer = Buffer.concat([session.buffer, data]);
                if (!initialized) {
                    if (session.buffer.length < 4) return;
                    if (session.buffer.subarray(0, 4).toString() !== "FLM1") { fail(Error("Invalid Flamingo handshake")); return; }
                    session.buffer = session.buffer.subarray(4);
                    initialized = true;
                    clearTimeout(timer);
                    resolve(true);
                }
                while (session.buffer.length >= 8) {
                    const count = session.buffer.readUInt32LE(0);
                    if (!session.pending || count !== session.pending.count) { fail(Error("Invalid Flamingo response")); return; }
                    if (session.buffer.length < 8 + count * 4) return;
                    const nativeMs = session.buffer.readFloatLE(4);
                    const pcm = new Float32Array(count);
                    Buffer.from(pcm.buffer).set(session.buffer.subarray(8, 8 + count * 4));
                    session.buffer = session.buffer.subarray(8 + count * 4);
                    const pending = session.pending;
                    session.pending = undefined;
                    clearTimeout(pending.timer);
                    pending.resolve({pcm, nativeMs});
                }
            });
        });
    })();
    session.ready = task;
    void task.catch(error => {
        if (generation === session.generation) shutdownSession(session, error instanceof Error ? error : Error(String(error)));
    });
    return task;
}

export function initialize(event: IpcMainInvokeEvent, threads?: number, backend?: Backend) {
    if (owner !== undefined && owner !== event.sender.id) throw Error("Flamingo already in use");
    const n = threads ?? selectedThreads;
    if (!Number.isInteger(n) || n < 1 || n > 8) throw Error("Invalid thread count");
    selectedThreads = n;
    selectedBackend = backend ?? selectedBackend;
    if (owner === undefined) {
        owner = event.sender.id;
        event.sender.once("destroyed", () => { if (owner === event.sender.id) shutdown(); });
    }
    const primary = selectedBackend;
    const secondary: Backend = primary === "native" ? "meanvc2" : "native";
    // Keep both engines resident; a missing optional backend must not block startup.
    void startSession(event, secondary, secondary === "meanvc2" ? 1 : selectedThreads).catch(error => console.warn("Flamingo secondary backend", error));
    return startSession(event, primary, primary === "meanvc2" ? 1 : selectedThreads);
}

export async function processAudio(event: IpcMainInvokeEvent, pcm: Float32Array, effect = "skye") {
    if (!(pcm instanceof Float32Array) || pcm.length < 480 || pcm.length > 7680 || pcm.length % 480) throw Error("Expected 1-16 blocks of 480 float32 samples");
    if (owner !== event.sender.id) throw Error("Initialize Flamingo first");
    const backend: Backend = selectedBackend === "meanvc2" && neuralVoices.has(effect) ? "meanvc2" : "native";
    const previous = processingTails[backend];
    let release!: () => void;
    processingTails[backend] = new Promise<void>(resolve => { release = resolve; });
    await previous.catch(() => {});
    try {
    const session = sessions[backend];
    await startSession(event, backend, backend === "meanvc2" ? 1 : selectedThreads);
    if (!session.child) throw Error(`Flamingo ${backend} process is not running after startup; check profilage.log and Discord console`);
    if (owner !== event.sender.id) throw Error("Flamingo session ownership changed during startup");
    if (session.pending) throw Error(`Flamingo ${backend} has an unexpected pending audio request`);
    const id = effects.indexOf(effect);
    if (id < 0) throw Error("Unsupported filter");
    const frame = Buffer.alloc(4 + pcm.byteLength);
    frame.writeUInt32LE(pcm.length | (id << 24));
    Buffer.from(pcm.buffer, pcm.byteOffset, pcm.byteLength).copy(frame, 4);
    return await new Promise<Result>((resolve, reject) => {
        session.pending = {count: pcm.length, resolve, reject, timer: setTimeout(() => shutdownSession(session, Error("Flamingo audio timeout")), 15000)};
        session.child!.stdin.write(frame, error => { if (error) shutdownSession(session, error); });
    });
    } finally { release(); }
}
export function stopEngine(event: IpcMainInvokeEvent) { if (owner === event.sender.id) shutdown(); }
