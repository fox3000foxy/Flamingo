import { PluginNative } from "@utils/types";
import { stopMonitor } from "./monitor";

const native = () => VencordNative.pluginHelpers.Flamingo as PluginNative<typeof import("./native")>;
const supported = new Set(["skye","cave","megaphone","space_bunny","robot","deepfried","villain","ghost","tunes","harper","sebastien","axel","quinn","justus","solara"]);
let effect: string | null = null;
let original: typeof navigator.mediaDevices.getUserMedia | undefined;
let installed: typeof navigator.mediaDevices.getUserMedia | undefined;
let active = new Set<() => void>();
let update = new Set<() => void>();
let serial: Promise<unknown> = Promise.resolve();
export function outgoingEnabled() { return !!installed; }
export function setOutgoingEffect(id: string | null) {
    effect = id && supported.has(id) ? id : null;
    for (const fn of update) fn();
}
const worklet = `
class FlamingoOutgoing extends AudioWorkletProcessor {
    constructor() {
        super(); this.mode = false; this.input = new Float32Array(7680);
        this.pos = 0; this.queue = []; this.offset = 0; this.available = 0; this.primed = false;
        this.port.onmessage = ({data}) => {
            if (data.mode !== undefined) {
                this.mode = data.mode; this.pos = 0; this.queue = []; this.offset = 0;
                this.available = 0; this.primed = false;
            } else if (data.pcm && this.mode) {
                this.queue.push(data.pcm); this.available += data.pcm.length;
                if (this.available > 48000) { this.queue = [data.pcm]; this.offset = 0; this.available = data.pcm.length; this.primed = false; }
            }
        };
    }
    process(inputs, outputs) {
        const input = inputs[0]?.[0], out = outputs[0]?.[0];
        if (!out) return true;
        out.fill(0);
        if (!this.mode) { if (input) out.set(input); return true; }
        if (input) for (const sample of input) {
            this.input[this.pos++] = sample;
            if (this.pos === 7680) {
                this.port.postMessage(this.input, [this.input.buffer]);
                this.input = new Float32Array(7680); this.pos = 0;
            }
        }
        if (this.available >= 15360) this.primed = true;
        if (this.primed && this.available >= out.length) {
            for (let i = 0; i < out.length; i++) {
                out[i] = this.queue[0][this.offset++]; this.available--;
                if (this.offset === this.queue[0].length) { this.queue.shift(); this.offset = 0; }
            }
        } else this.primed = false;
        return true;
    }
}
registerProcessor("flamingo-outgoing", FlamingoOutgoing);
`;
export function startOutgoing() {
    if (installed) return;
    stopMonitor();
    const devices = navigator.mediaDevices;
    const capture = original = devices.getUserMedia;
    installed = async function (constraints) {
        const stream = await capture.call(devices, constraints);
        if (!constraints?.audio || !stream.getAudioTracks().length) return stream;
        const ctx = new AudioContext({sampleRate:48000});
        let url: string | undefined;
        try {
            if (ctx.sampleRate !== 48000) throw Error("48 kHz unavailable");
            url = URL.createObjectURL(new Blob([worklet], {type:"application/javascript"}));
            await ctx.audioWorklet.addModule(url);
            const source = ctx.createMediaStreamSource(stream);
            const node = new AudioWorkletNode(ctx,"flamingo-outgoing",{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],channelCount:1});
            const dest = ctx.createMediaStreamDestination();
            dest.channelCount = 1;
            source.connect(node).connect(dest);
            const track = dest.stream.getAudioTracks()[0];
            const stopTrack = track.stop.bind(track);
            let closed = false, busy = false, revision = 0;
            let queue: Float32Array[] = [];
            const refresh = () => { revision++; queue = []; node.port.postMessage({mode:!!effect}); };
            const close = () => {
                if (closed) return;
                closed = true; revision++; queue = []; update.delete(refresh); active.delete(close);
                node.port.onmessage = null; node.disconnect(); source.disconnect();
                stopTrack(); stream.getTracks().forEach(t=>t.stop()); void ctx.close().catch(()=>{});
            };
            track.stop = close;
            stream.getAudioTracks().forEach(t=>t.addEventListener("ended",close,{once:true}));
            active.add(close); update.add(refresh);
            async function pump() {
                if (busy || closed) return;
                busy = true;
                try {
                    while (queue.length && !closed && effect) {
                        const pcm = queue.shift()!, id = effect, ticket = revision;
                        const task = serial.catch(()=>{}).then(async()=>{
                            if (closed || ticket !== revision) return;
                            await native().initialize();
                            if (closed || ticket !== revision) return;
                            const result = await native().processAudio(pcm,id);
                            if (!closed && ticket === revision) node.port.postMessage({pcm:result.pcm});
                        });
                        serial = task;
                        await task;
                    }
                } catch(e) { console.error("Flamingo outgoing",e); queue = []; }
                finally { busy = false; }
            }
            node.port.onmessage = ({data}) => {
                if (closed || !effect) return;
                queue.push(data);
                if (queue.length > 5) queue.shift();
                void pump();
            };
            refresh();
            await ctx.resume();
            return new MediaStream([track,...stream.getVideoTracks()]);
        } catch(e) {
            console.error("Flamingo outgoing setup",e);
            void ctx.close().catch(()=>{});
            return stream;
        } finally { if(url) URL.revokeObjectURL(url); }
    };
    devices.getUserMedia = installed;
}
export function stopOutgoing() {
    if (installed && navigator.mediaDevices.getUserMedia === installed && original)
        navigator.mediaDevices.getUserMedia = original;
    installed = undefined; original = undefined;
    for (const close of active) close();
}
