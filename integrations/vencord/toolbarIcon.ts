// Decorate the existing mute control without replacing its click handler or muted state.
let observer: MutationObserver | undefined;
const marked = new Set<Element>();
function update() {
    for (const button of document.querySelectorAll('section[class*="panels_"] button[aria-label]')) {
        const label = button.getAttribute("aria-label") ?? "";
        if (!/^(mute|unmute|activer le micro(?:phone)?|désactiver le micro(?:phone)?|couper le micro(?:phone)?|réactiver le micro(?:phone)?)(?:\s|$)/i.test(label)) continue;
        const svg = button.querySelector("svg");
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
