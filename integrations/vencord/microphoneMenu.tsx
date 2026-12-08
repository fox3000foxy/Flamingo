import { addContextMenuPatch, removeContextMenuPatch, NavContextMenuPatchCallback } from "@api/ContextMenu";
import { Menu, useStateFromStores, MediaEngineStore, FluxDispatcher, ContextMenuApi } from "@webpack/common";
import { VoiceFilters } from "./VoiceFilters";
import { React } from "@webpack/common";
import type { ReactElement, ReactNode } from "react";

function MicrophonePanel({original}: {original: Array<ReactElement<any> | null>}) {

    const device = useStateFromStores([MediaEngineStore], () => MediaEngineStore.getInputDeviceId());
    const devices = Object.values(useStateFromStores([MediaEngineStore], () => MediaEngineStore.getInputDevices())) as Array<{id:string;name:string}>;
    return <div className="flamingo-menu">
        <VoiceFilters />
        <div className="flamingo-footer">
            <button className="flamingo-device" aria-label="Input device" onClick={e=>{
                e.stopPropagation();
                ContextMenuApi.openContextMenu(e, () => <Menu.Menu navId="flamingo-input-devices" onClose={ContextMenuApi.closeContextMenu}>
                    {devices.map(d=><Menu.MenuRadioItem key={d.id} id={d.id} group="flamingo-input" label={d.name} checked={device===d.id} action={()=>{
                        const action=findDeviceAction();
                        const before = MediaEngineStore.getInputDeviceId();
                        const diagnostic = d.id === "flamingo-test";
                        if (diagnostic) console.info("[Flamingo device test] selecting fake device", {before, requested:d.id});
                        try {
                            if(action) action.setInputDevice(d.id);
                            else void FluxDispatcher.dispatch({type:"AUDIO_SET_INPUT_DEVICE",id:d.id});
                        } catch(error) {
                            console.error("[Flamingo device test] selection threw", String(error));
                        }
                        if(diagnostic) {
                            const sample = (phase: string) => console.info("[Flamingo device test]", phase, {
                                selected:MediaEngineStore.getInputDeviceId(),
                                listed:Object.prototype.hasOwnProperty.call(MediaEngineStore.getInputDevices(),d.id)
                            });
                            sample("immediate");
                            setTimeout(() => sample("250ms"),250);
                            setTimeout(() => sample("1500ms"),1500);
                            setTimeout(() => sample("5000ms"),5000);
                        }
                    }}/>)}
                </Menu.Menu>);
            }}><svg className="flamingo-mic-icon" width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10h2v2a5 5 0 0 0 10 0v-2h2v2a7 7 0 0 1-6 6.93V22h-2v-3.07A7 7 0 0 1 5 12Z"/></svg><span className="flamingo-device-label">{devices.find(d=>d.id===device)?.name ?? "Default Microphone"}</span><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg></button>
            <button aria-label="Audio settings" onClick={e=>{
                e.stopPropagation();
                ContextMenuApi.openContextMenu(e, () => <OriginalSettings original={original} />);
            }}>⋮</button>
        </div>
    </div>;
}
function OriginalSettings({original}: {original: Array<ReactElement<any> | null>}) {
    const device = useStateFromStores([MediaEngineStore], () => MediaEngineStore.getInputDeviceId());
    const profile = useStateFromStores([MediaEngineStore], () => MediaEngineStore.getActiveInputProfile());
    const devices = useStateFromStores([MediaEngineStore], () => MediaEngineStore.getInputDevices());
    function refresh(node: ReactNode): ReactNode {
        if (!React.isValidElement<any>(node)) return node;
        const props = node.props as Record<string, any>;
        const children = React.Children.map(props.children, refresh);
        const radios = React.Children.toArray(children).filter((c): c is ReactElement<any> => React.isValidElement(c) && typeof (c.props as any).checked === "boolean");
        const updates: Record<string, any> = {};
        if (props.children != null) updates.children = children;
        if (typeof props.checked === "boolean") {
            if (props.group === "input-profiles") updates.checked = props.id === (profile ?? "CUSTOM");
            else if (Object.values(devices).some(d => d.id === props.id)) updates.checked = props.id === device;
        }
        if (radios.length && props.subtext != null) {
            const active = radios.find(c => c.props.checked);
            if (active && (radios.every(c => c.props.group === "input-profiles") || radios.every(c => Object.values(devices).some(d => d.id === c.props.id)))) {
                updates.subtext = active.props.subtext ?? active.props.label;
            }
        }
        return React.cloneElement(node, updates);
    }
    return <Menu.Menu navId="flamingo-audio-settings" onClose={ContextMenuApi.closeContextMenu}>{React.Children.map(original, refresh)}</Menu.Menu>;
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
