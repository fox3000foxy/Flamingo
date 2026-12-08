import { setOutgoingEffect } from "./outgoing";
import { monitorActive, startMonitor, stopMonitor } from "./monitor";
import { setToolbarFilterActive } from "./toolbarIcon";
import { useState, useEffect, useRef } from "@webpack/common";
import "./voiceFilters.css";
import { voices } from "./voices";

const order = ["sebastien","skye","space_bunny","axel","villain","tunes","justus","solara","megaphone","robot","ghost","quinn","harper","cave","deepfried"];
const ordered = [...voices].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
const earPaths = [["M22.7 2.7a1 1 0 0 0-1.4-1.4l-20 20a1 1 0 1 0 1.4 1.4l20-20ZM16.62 2.44c.33.11.4.53.16.78l-.83.83a.53.53 0 0 1-.5.13A6.01 6.01 0 0 0 8 10c0 .5.07.97.2 1.42.05.18 0 .38-.13.51l-.82.82c-.24.24-.65.17-.77-.15-.3-.8-.48-1.67-.48-2.6a8 8 0 0 1 10.62-7.56ZM19.95 8.05a.53.53 0 0 0-.13.5c.12.46.18.95.18 1.45a1 1 0 1 0 2 0c0-.92-.15-1.8-.44-2.62-.11-.33-.53-.4-.78-.16l-.83.83ZM11.77 16.23a.18.18 0 0 1 .24-.02c1.15.82 1.8 2.13 2.29 3.1l.02.03A3 3 0 0 0 20 18a1 1 0 1 1 2 0 5 5 0 0 1-9.47 2.24c-.53-1.06-1-1.91-1.68-2.4a.42.42 0 0 1-.05-.64l.97-.97Z", "M5.06 14.94c.17-.17.2-.42.08-.63A8.66 8.66 0 0 1 4 10c0-2.5 1.04-4.74 2.68-6.27a1 1 0 0 0-1.36-1.46A10.55 10.55 0 0 0 2 10c0 2.06.58 3.98 1.57 5.6.17.26.53.3.75.08l.74-.74Z"], ["M5.32 2.27a1 1 0 1 1 1.36 1.46A8.55 8.55 0 0 0 4 10c0 2.5 1.04 4.74 2.68 6.27a1 1 0 1 1-1.36 1.46A10.55 10.55 0 0 1 2 10c0-3.06 1.28-5.82 3.32-7.73Z", "M8 10a6 6 0 0 1 12 0v1a1 1 0 1 0 2 0v-1a8 8 0 1 0-16 0c0 3.85 3.04 6.56 4.85 7.84.69.49 1.15 1.34 1.68 2.4A5 5 0 0 0 22 18a1 1 0 1 0-2 0 3 3 0 0 1-5.68 1.34l-.02-.03c-.49-.97-1.14-2.28-2.3-3.1-1.74-1.24-4-3.42-4-6.21Z", "M16 11.17V10a2 2 0 1 0-4 0 1 1 0 1 1-2 0 4 4 0 0 1 8 0v2a1 1 0 0 1-1 1 1 1 0 0 0-1 1 1 1 0 1 1-2 0 3 3 0 0 1 2-2.83Z"]];
let lastSelected: string | null = null;
export function VoiceFilters() {
    const [selected, setSelected] = useState<string | null>(lastSelected);
    const [query, setQuery] = useState("");
    const [monitoring, setMonitoring] = useState(monitorActive());
    const [starting, setStarting] = useState(false);
    // The context menu unmounts on close; monitoring must survive that unmount.
    function select(id: string | null) { if (id !== lastSelected) { stopMonitor(); setMonitoring(false); const sound = id === null ? "4efc0660230ee7e0" : lastSelected === null ? "7cbc98f8fbc62ae5" : "a06233af8792a806"; const audio = new Audio("https://discord.com/assets/" + sound + ".mp3"); audio.volume = 0.4; void audio.play().catch(() => {}); } lastSelected = id; setOutgoingEffect(id); setSelected(id); setToolbarFilterActive(id !== null); }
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
        {selected && <div className="flamingo-active"><div className="flamingo-bg flamingo-highlight"/><div className="flamingo-bg" style={{backgroundColor: voices.find(v=>v.id===selected)?.baseColor, backgroundImage: voices.find(v=>v.id===selected)?.splashGradient}}/>
            <div className="flamingo-portrait"><img src={voices.find(v=>v.id===selected)?.icon} alt="" /></div>
            <div className="flamingo-description-wrap"><div className="flamingo-description"><small>Voice Filter</small><strong>{selected==="villain"?"Cyber Boss":voices.find(v=>v.id===selected)?.name}</strong></div></div><div className="flamingo-actions">
            <button aria-label={monitoring?"Stop listening":"Listen to converted voice"} title="Experimental local playback · use headphones" className="flamingo-ear" disabled={starting || !["skye","cave","megaphone","space_bunny","robot","deepfried","villain","ghost","tunes","harper","sebastien","axel","quinn","justus","solara"].includes(selected)} aria-pressed={monitoring} onClick={async e=>{e.stopPropagation();if(monitoring){stopMonitor();setMonitoring(false);return;}setStarting(true);try{setError("");await startMonitor(selected,error=>{setMonitoring(false);if(error)setError(error);});setMonitoring(true);}catch(e){setError(String(e));}finally{setStarting(false);}}}><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">{earPaths[monitoring?1:0].map(d=><path key={d} d={d}/>)}</svg></button>
            <button className="flamingo-remove" aria-label="Remove filter" onClick={e=>{e.stopPropagation();select(null);}}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" fillRule="evenodd" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8.7 7.3 12 10.6l3.3-3.3 1.4 1.4-3.3 3.3 3.3 3.3-1.4 1.4-3.3-3.3-3.3 3.3-1.4-1.4 3.3-3.3-3.3-3.3 1.4-1.4Z" clipRule="evenodd"/></svg></button>
        </div></div>}
        {error && <p>{error}</p>}
    </section>;
}
