import { addContextMenuPatch, removeContextMenuPatch, NavContextMenuPatchCallback } from "@api/ContextMenu";
import { Menu, useState, MediaEngineStore } from "@webpack/common";
import { VoiceFilters } from "./VoiceFilters";
import type { ReactElement } from "react";

function MicrophonePanel({original}: {original: Array<ReactElement<any> | null>}) {
    const [expanded, setExpanded] = useState(false);
    const [device, setDevice] = useState(() => MediaEngineStore.getInputDeviceId());
    const devices = Object.values(MediaEngineStore.getInputDevices()) as Array<{id:string;name:string}>;
    return <div className="flamingo-menu">
        <VoiceFilters />
        <div className="flamingo-footer">
            <select aria-label="Input device" value={device} onChange={e=>{
                const id=e.target.value;
                const action = findDeviceAction();
                if(action) { action.setInputDevice(id); setDevice(id); }
                else setExpanded(true);
            }} onKeyDown={e=>e.stopPropagation()}>
                {devices.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
            <button aria-label="Audio settings" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>⋮</button>
        </div>
        {expanded && <div className="flamingo-original">{original}</div>}
    </div>;
}
import { findByProps } from "@webpack";
function findDeviceAction() { return findByProps("setInputDevice", "setOutputDevice") as {setInputDevice(id:string):void} | undefined; }
const patch: NavContextMenuPatchCallback = children => {
    const original = [...children];
    children.splice(0,children.length,<Menu.MenuGroup key="flamingo-voice-filters">
        <Menu.MenuControlItem id="flamingo-voice-filters" control={() => <MicrophonePanel original={original} />} />
    </Menu.MenuGroup>);
};
export function startMicrophoneMenu() { addContextMenuPatch("audio-device-context", patch); }
export function stopMicrophoneMenu() { removeContextMenuPatch("audio-device-context", patch); }
