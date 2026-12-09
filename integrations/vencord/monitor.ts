import { PluginNative } from "@utils/types";
import { getUnfilteredMicrophone } from "./outgoing";
const native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
let generation = 0;
let cleanup: (() => void) | undefined;
let inFlight: Promise<unknown> = Promise.resolve();
export function monitorActive() { return cleanup !== undefined; }
export function stopMonitor() { generation++; cleanup?.(); cleanup = undefined; }
export async function startMonitor(effect: string, onStopped: (error?: string) => void) {
    stopMonitor();
    const token = generation;
    const ctx = new AudioContext({sampleRate:48000});
    let stream: MediaStream | undefined;
    let node: ScriptProcessorNode | undefined;
    let closed = false;
    const stop = () => {
        if (closed) return;
        closed = true;
        node?.disconnect();
        stream?.getTracks().forEach(t=>t.stop());
        void ctx.close().catch(()=>{});

    };
    cleanup = stop;
    try {
        await ctx.resume();
        await inFlight.catch(()=>{});
        if (token !== generation) throw Error("Playback cancelled");
        await native().initialize();
        if (token !== generation) throw Error("Playback cancelled");
        stream = await getUnfilteredMicrophone({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
        if (token !== generation) { stream.getTracks().forEach(t=>t.stop()); throw Error("Playback cancelled"); }
        if (ctx.sampleRate !== 48000) throw Error("48 kHz audio context unavailable");
        const source = ctx.createMediaStreamSource(stream);
        node = ctx.createScriptProcessor(1024,1,1);
        let input: number[] = [], output: number[] = [];
        let busy = false, primed = false;
        let processed = 0, elapsed = 0, nativeMs = 0;
        async function pump() {
            if (busy || closed) return;
            busy = true;
            try {
                while (!closed && input.length >= 480) {
                    const count = Math.min(7680, Math.floor(input.length / 480) * 480);
                    const t = performance.now();
                    const task = native().processAudio(Float32Array.from(input.splice(0,count)), effect);
                    inFlight = task;
                    const result = await task;
                    elapsed += performance.now() - t; processed += count; nativeMs += result.nativeMs;
                    if (closed) break;
                    output.push(...result.pcm);
                    if (output.length > 48000) { output = []; primed = false; }
                }
            } catch(e) { console.error("Flamingo monitor",e); if(token === generation) { stopMonitor(); onStopped(String(e)); } }
            finally { busy = false; }
        }
        node.onaudioprocess = e => {
            const out = e.outputBuffer.getChannelData(0);
            out.fill(0);
            if (closed) return;
            input.push(...e.inputBuffer.getChannelData(0));
            if (input.length > 48000) {
                // Bound latency without stopping playback; prefer dropping quiet chunks.
                const chunk = 7680;
                let best = 0, bestEnergy = Infinity;
                for (let offset = 0; offset + chunk <= input.length; offset += chunk) {
                    let energy = 0;
                    for (let i = offset; i < offset + chunk; i++) energy += input[i] * input[i];
                    if (energy < bestEnergy) { best = offset; bestEnergy = energy; }
                }
                input.splice(best, chunk);
                console.debug("Flamingo monitor: dropped queued audio", { rtf: processed ? elapsed / (processed / 48) : 0, nativeRtf: processed ? nativeMs / (processed / 48) : 0, backlogMs: input.length / 48 });
            }
            if (output.length >= 7680) primed = true;
            if (primed && output.length >= out.length) out.set(output.splice(0,out.length));
            else primed = false;
            void pump();
        };
        source.connect(node);
        node.connect(ctx.destination);
    } catch(e) { stop(); throw e; }
}
