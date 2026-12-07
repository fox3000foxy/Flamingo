import { useState, useEffect, useRef } from "@webpack/common";
import { voices } from "./voices";

export function VoiceFilters() {
    const [selected, setSelected] = useState<string | null>(null);
    const [playing, setPlaying] = useState<string | null>(null);
    const [error, setError] = useState("");
    const audio = useRef<HTMLAudioElement | null>(null);
    useEffect(() => () => audio.current?.pause(), []);
    function preview(id: string, url: string) {
        audio.current?.pause();
        if (playing === id) { setPlaying(null); return; }
        const a = audio.current = new Audio(url);
        a.volume = .5;
        a.onended = () => setPlaying(null);
        setPlaying(id);
        a.play().catch(e => { setError(String(e)); setPlaying(null); });
    }
    return <section style={{padding: 8, color:"var(--text-normal)"}}>
        <h3 style={{fontWeight:600,marginBottom:8}}>Voice Filters</h3>
        {selected && <div style={{display:"flex",justifyContent:"space-between",padding:8,borderRadius:8,background:voices.find(v=>v.id===selected)?.colors[1]}}>
            <span>Selected: {voices.find(v=>v.id===selected)?.name} (preview only)</span>
            <button aria-label="Remove filter" onClick={()=>setSelected(null)}>×</button>
        </div>}
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit, 96px)",justifyContent:"center",maxHeight:336,overflowY:"auto",gap:4}}>
            {voices.map(v=><div key={v.id} style={{position:"relative",width:96,height:120,textAlign:"center",paddingTop:8}}>
                <button aria-pressed={selected===v.id} onClick={()=>setSelected(selected===v.id?null:v.id)} style={{display:"flex",flexDirection:"column",alignItems:"center",gap:8,width:"100%",color:"inherit"}}>
                    <span style={{position:"relative",display:"block",width:80,height:80,borderRadius:16,overflow:"hidden",outline:selected===v.id?"2px solid var(--brand-500)":"1px solid var(--border-subtle)",outlineOffset:2,background:`radial-gradient(at 50% 100%, ${v.colors[1]}99, transparent), radial-gradient(at 0 50%, ${v.colors[0]}55, transparent)`}}>
                        <img src={v.icon} alt="" draggable={false} style={{width:80,height:80}}/>
                    </span>
                    <span style={{fontSize:12,fontWeight:500}}>{v.name}</span>
                </button>
                {v.preview && <button aria-label={"Preview "+v.name} onClick={()=>preview(v.id,v.preview!)} style={{position:"absolute",top:12,left:12,width:24,height:24,borderRadius:20,background:"#0008",color:"white"}}>{playing===v.id?"■":"▶"}</button>}
            </div>)}
        </div>
        <p style={{fontSize:12}}>Interface preview — microphone processing not connected.</p>
        {error && <p>{error}</p>}
    </section>;
}
