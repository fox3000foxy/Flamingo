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
            }}> <span>{devices.find(d=>d.id===device)?.name ?? "Default Microphone"}</span><span>⌄</span></button>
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
