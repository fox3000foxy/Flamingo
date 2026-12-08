// Run in Discord DevTools with Flamingo WebRTC enabled and camera broadcasting.
// This does not change Discord's peer connections or DAVE transforms.
(async () => {
    const engine = Vencord.Webpack.Common.MediaEngineStore.getMediaEngine();
    const connection = [...engine.connections].find(c => c.context === "default" && c.videoTransceiver?.sender?.track);
    if (!connection) throw Error("No active default video sender");
    const track = connection.videoTransceiver.sender.track;
    async function run(insertable) {
        const a = new RTCPeerConnection({ encodedInsertableStreams: insertable });
        const b = new RTCPeerConnection({ encodedInsertableStreams: insertable });
        try {
            a.onicecandidate = e => { if (e.candidate) void b.addIceCandidate(e.candidate).catch(console.error); };
            b.onicecandidate = e => { if (e.candidate) void a.addIceCandidate(e.candidate).catch(console.error); };
            const sender = a.addTrack(track, new MediaStream([track]));
            // With insertable streams enabled, connect a pass-through transform.
            // No encryption is disabled on the real Discord connection.
            if (insertable) {
                if (typeof sender.createEncodedStreams !== "function") throw Error("createEncodedStreams unavailable");
                const { readable, writable } = sender.createEncodedStreams();
                void readable.pipeTo(writable).catch(console.error);
            }
            const offer = await a.createOffer();
            await a.setLocalDescription(offer);
            await b.setRemoteDescription(offer);
            const answer = await b.createAnswer();
            await b.setLocalDescription(answer);
            await a.setRemoteDescription(answer);
            await new Promise(resolve => setTimeout(resolve, 4000));
            const stats = await a.getStats();
            const out = [...stats.values()].find(s => s.type === "outbound-rtp" && s.kind === "video");
            const source = [...stats.values()].find(s => s.type === "media-source" && s.kind === "video");
            return { insertable, connectionState: a.connectionState, frames: source?.frames ?? null, framesEncoded: out?.framesEncoded ?? null, packetsSent: out?.packetsSent ?? null, bytesSent: out?.bytesSent ?? null };
        } finally { a.close(); b.close(); }
    }
    console.table([await run(false), await run(true)]);
})().catch(console.error);
