import { setToolbarFilterActive } from "./toolbarIcon";
import { useState, useEffect, useRef } from "@webpack/common";
import "./voiceFilters.css";
import { voices } from "./voices";

const order = ["sebastien","skye","space_bunny","axel","villain","tunes","justus","solara","megaphone","robot","ghost","quinn","harper","cave","deepfried"];
const ordered = [...voices].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
let lastSelected: string | null = null;
export function VoiceFilters() {
    const [selected, setSelected] = useState<string | null>(lastSelected);
    const [query, setQuery] = useState("");
    function select(id: string | null) { if (id !== lastSelected) { const sound = id === null ? "4efc0660230ee7e0" : lastSelected === null ? "7cbc98f8fbc62ae5" : "a06233af8792a806"; const audio = new Audio("https://discord.com/assets/" + sound + ".mp3"); audio.volume = 0.4; void audio.play().catch(() => {}); } lastSelected = id; setSelected(id); setToolbarFilterActive(id !== null); }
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
    return <section className="flamingo-panel">
        <div className="flamingo-search-wrap"><input className="flamingo-search" placeholder="Search Voice Filters" aria-label="Search Voice Filters" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.stopPropagation()} /><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/></svg></div>
        <div className="flamingo-grid">
            {ordered.filter(v=>(v.id==="villain"?"Cyber Boss":v.name).toLowerCase().includes(query.toLowerCase())).map(v=><div key={v.id} className="flamingo-card">
                <button aria-pressed={selected===v.id} onClick={()=>select(selected===v.id?null:v.id)} className="flamingo-selector">
                    <span style={{position:"relative",display:"block",width:80,height:80,borderRadius:"50%",overflow:"hidden",outline:selected===v.id?"2px solid var(--brand-500)":"1px solid var(--border-subtle)",outlineOffset:2,background:`radial-gradient(at 50% 100%, ${v.colors[1]}99, transparent), radial-gradient(at 0 50%, ${v.colors[0]}55, transparent)`}}>
                        <img src={v.icon} alt="" draggable={false} className={"flamingo-thumb flamingo-thumb-"+v.id}/>
                    </span>
                    {selected===v.id && <span className="flamingo-check">✓</span>}
                    <span style={{fontSize:12,fontWeight:500}}>{v.id==="villain"?"Cyber Boss":v.name}</span>
                </button>
                {v.preview && <button aria-label={"Preview "+v.name} onClick={()=>preview(v.id,v.preview!)} className={"flamingo-preview"+(playing===v.id?" playing":"")}>{playing===v.id?"■":"▶"}</button>}
            </div>)}
        </div>
        {selected && <div className="flamingo-active" style={{backgroundColor: voices.find(v=>v.id===selected)?.baseColor, backgroundImage: voices.find(v=>v.id===selected)?.splashGradient}}>
            <img src={voices.find(v=>v.id===selected)?.icon} alt="" />
            <div><small>Voice Filter · Preview</small><strong>{selected==="villain"?"Cyber Boss":voices.find(v=>v.id===selected)?.name}</strong></div>
            <button aria-label="Remove filter" onClick={()=>select(null)}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8.7 7.3 12 10.6l3.3-3.3 1.4 1.4-3.3 3.3 3.3 3.3-1.4 1.4-3.3-3.3-3.3 3.3-1.4-1.4 3.3-3.3-3.3-3.3 1.4-1.4Z" clipRule="evenodd"/></svg></button>
        </div>}
        {error && <p>{error}</p>}
    </section>;
}
