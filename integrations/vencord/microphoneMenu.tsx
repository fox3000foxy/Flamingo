import { addContextMenuPatch, removeContextMenuPatch, NavContextMenuPatchCallback } from "@api/ContextMenu";
import { Menu } from "@webpack/common";
import { VoiceFilters } from "./VoiceFilters";

const patch: NavContextMenuPatchCallback = children => {
    children.unshift(<Menu.MenuGroup key="flamingo-voice-filters">
        <Menu.MenuControlItem id="flamingo-voice-filters" control={() => <VoiceFilters />} />
    </Menu.MenuGroup>);
};
export function startMicrophoneMenu() { addContextMenuPatch("audio-device-context", patch); }
export function stopMicrophoneMenu() { removeContextMenuPatch("audio-device-context", patch); }
