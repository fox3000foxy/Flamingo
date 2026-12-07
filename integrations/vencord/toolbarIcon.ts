// Decorate the existing mute control without replacing its click handler or muted state.
let observer: MutationObserver | undefined;
const marked = new Set<Element>();
function update() {
    for (const button of document.querySelectorAll('[class*="panels_"] button, [class*="panels_"] [role="button"]')) {
        const label = [button.getAttribute("aria-label"),button.getAttribute("title"),button.getAttribute("data-tooltip")].filter(Boolean).join(" ");
        if (!/(?:mute|unmute|microphone|micro\b|sourdine)/i.test(label)) continue;
        const svg = button.querySelector("svg");
        if (/(deafen|casque|assourdir|audio settings|paramètres)/i.test(label)) continue;
        if (!svg || svg.querySelector("[data-flamingo-sparkle]")) continue;
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("data-flamingo-sparkle", "");
        path.setAttribute("d", "M4 0 5.2 3.8 9 5 5.2 6.2 4 10 2.8 6.2 0 5 2.8 3.8Z");
        path.setAttribute("fill", "currentColor");
        svg.append(path);
        marked.add(path);
    }
}
export function startToolbarIcon() {
    update();
    observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label"] });
}
export function stopToolbarIcon() {
    observer?.disconnect();
    for (const path of marked) path.remove();
    marked.clear();
}
