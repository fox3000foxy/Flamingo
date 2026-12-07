import { PluginNative } from "@utils/types";
const native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
let generation = 0;
let cleanup: (() => void) | undefined;
export function stopMonitor() { generation++; cleanup?.(); cleanup = undefined; }
export async function startMonitor() {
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
        void native().stopEngine().catch(()=>{});
    };
    cleanup = stop;
    try {
        await ctx.resume();
        await native().initialize();
        if (token !== generation) return;
        stream = await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
        if (token !== generation) { stream.getTracks().forEach(t=>t.stop()); return; }
        if (ctx.sampleRate !== 48000) throw Error("48 kHz audio context unavailable");
        const source = ctx.createMediaStreamSource(stream);
        node = ctx.createScriptProcessor(1024,1,1);
        let input: number[] = [], output: number[] = [];
        let busy = false, primed = false;
        async function pump() {
            if (busy || closed) return;
            busy = true;
            try {
                while (!closed && input.length >= 480) {
                    const result = await native().processAudio(Float32Array.from(input.splice(0,480)));
                    if (closed) break;
                    output.push(...result);
                    if (output.length > 48000) { output = []; primed = false; }
                }
            } catch(e) { console.error("Flamingo monitor",e); stopMonitor(); }
            finally { busy = false; }
        }
        node.onaudioprocess = e => {
            const out = e.outputBuffer.getChannelData(0);
            out.fill(0);
            if (closed) return;
            input.push(...e.inputBuffer.getChannelData(0));
            if (input.length > 48000) { stopMonitor(); return; }
            if (output.length >= 15360) primed = true;
            if (primed && output.length >= out.length) out.set(output.splice(0,out.length));
            else primed = false;
            void pump();
        };
        source.connect(node);
        node.connect(ctx.destination);
    } catch(e) { stop(); throw e; }
}
