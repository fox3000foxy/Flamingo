import { addContextMenuPatch, removeContextMenuPatch, NavContextMenuPatchCallback } from "@api/ContextMenu";
import { Menu, useState, MediaEngineStore, ContextMenuApi } from "@webpack/common";
import { VoiceFilters } from "./VoiceFilters";
import type { ReactElement } from "react";

function MicrophonePanel({original}: {original: Array<ReactElement<any> | null>}) {

    const [device, setDevice] = useState(() => MediaEngineStore.getInputDeviceId());
    const devices = Object.values(MediaEngineStore.getInputDevices()) as Array<{id:string;name:string}>;
    return <div className="flamingo-menu">
        <VoiceFilters />
        <div className="flamingo-footer">
            <button className="flamingo-device" aria-label="Input device" onClick={e=>{
                e.stopPropagation();
                ContextMenuApi.openContextMenu(e, () => <Menu.Menu navId="flamingo-input-devices" onClose={ContextMenuApi.closeContextMenu}>
                    {devices.map(d=><Menu.MenuRadioItem key={d.id} id={d.id} group="flamingo-input" label={d.name} checked={device===d.id} action={()=>{
                        const action=findDeviceAction();
                        if(action){action.setInputDevice(d.id);setDevice(d.id);}
                    }}/>)}
                </Menu.Menu>);
            }}><svg className="flamingo-mic-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="7" y="2" width="6" height="12" rx="3"/><path d="M3 10h2v2a5 5 0 0 0 10 0v-2h2v2a7 7 0 0 1-6 6.93V22H9v-3.07A7 7 0 0 1 3 12Z"/><path d="m19 1 1.2 3.8L24 6l-3.8 1.2L19 11l-1.2-3.8L14 6l3.8-1.2Z"/></svg><span className="flamingo-device-label">{devices.find(d=>d.id===device)?.name ?? "Default Microphone"}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
            <button aria-label="Audio settings" onClick={e=>{
                e.stopPropagation();
                ContextMenuApi.openContextMenu(e, () => <Menu.Menu navId="flamingo-audio-settings" onClose={ContextMenuApi.closeContextMenu}>{original}</Menu.Menu>);
            }}>⋮</button>
        </div>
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
