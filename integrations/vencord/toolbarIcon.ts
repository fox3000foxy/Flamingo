const paths = [["M5.04 12c-.37 0-.7.34-.58.7A8 8 0 0 0 11 17.93V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.06A8 8 0 0 0 20 10a1 1 0 1 0-2 0 6 6 0 0 1-11.56 2.27.62.62 0 0 0-.7-.35c-.23.05-.47.08-.7.08Z", "M8 9.94V10a4 4 0 0 0 8 0V6a4 4 0 0 0-4.53-3.97c-.4.06-.47.58-.21.9A3.22 3.22 0 0 1 9.9 8l-1.16.43a.5.5 0 0 0-.3.3L8.01 9.9 8 9.94Z", "m9.2 3.86-.46-.17-.91-.34a2 2 0 0 1-1.18-1.18L6.14.79a1.21 1.21 0 0 0-2.28 0l-.5 1.38a2 2 0 0 1-1.19 1.18l-1.38.51a1.21 1.21 0 0 0 0 2.28l1.38.5a2 2 0 0 1 1.18 1.19l.51 1.38a1.21 1.21 0 0 0 2.28 0l.5-1.38a2 2 0 0 1 1.19-1.18L8 6.59l1.2-.45a1.21 1.21 0 0 0 0-2.28Z"], ["M10.78 17.22c-.25.25-.13.67.22.72V20H9a1 1 0 1 0 0 2h6a1 1 0 1 0 0-2h-2v-2.06A8 8 0 0 0 20 10a1 1 0 1 0-2 0 6 6 0 0 1-5.8 6 .52.52 0 0 0-.35.15l-1.07 1.07ZM15.4 4.6a.46.46 0 0 0 .1-.56 4 4 0 0 0-4.03-2c-.4.05-.47.57-.21.89A3.22 3.22 0 0 1 9.9 8l-1.16.43a.5.5 0 0 0-.3.3L8.01 9.9 8 9.94V10c0 .33.04.66.12.96.08.34.5.42.74.18L15.4 4.6ZM5.1 14.07c.17.26.53.3.75.08l.75-.75c.16-.16.19-.41.08-.62a5.99 5.99 0 0 1-.24-.51.62.62 0 0 0-.7-.35c-.23.05-.47.08-.7.08-.37 0-.7.34-.58.7.18.47.4.93.65 1.37Z", "M9.2 3.86a1.21 1.21 0 0 1 0 2.28l-1.37.5a2 2 0 0 0-1.18 1.19l-.51 1.38a1.21 1.21 0 0 1-2.28 0l-.5-1.38a2 2 0 0 0-1.19-1.18L.79 6.14a1.21 1.21 0 0 1 0-2.28l1.38-.5a2 2 0 0 0 1.18-1.19L3.86.79a1.21 1.21 0 0 1 2.28 0l.5 1.38a2 2 0 0 0 1.19 1.18l1.38.51Z", "M22.7 1.3a1 1 0 0 1 0 1.4l-20 20a1 1 0 0 1-1.4-1.4l20-20a1 1 0 0 1 1.4 0Z"]];
let observer: MutationObserver | undefined;
let active = false;
let marked: SVGSVGElement | undefined;
let original: SVGSVGElement | undefined;
let muted = false;
let previousDisplay = "";
function restore() {
    marked?.remove();
    if (original) original.style.display = previousDisplay;
    marked = original = undefined;
}
function update() {
    const buttons = document.querySelectorAll('[class*="panels_"] button, [class*="panels_"] [role="button"]');
    const button = Array.from(buttons).find(button => {
        const label = [button.getAttribute("aria-label"), button.getAttribute("title")].filter(Boolean).join(" ");
        return /^(?:mute|unmute|(?:dés)?activer le micro|couper le micro|réactiver le micro|microphone|mettre le micro)/i.test(label)
            && !/casque|deafen|assourdir|headphone|haut-parleur|son du/i.test(label)
            && !!button.querySelector("svg:not([data-flamingo-sparkle])");
    });
    const target = button?.querySelector<SVGSVGElement>("svg:not([data-flamingo-sparkle])");
    const isMuted = /^(?:unmute|réactiver|activer le micro)/i.test(button?.getAttribute("aria-label") || button?.getAttribute("title") || "");
    if (marked && (!active || original !== target || muted !== isMuted || !marked.isConnected)) restore();
    if (!active || !target || marked) return;
    original = target;
    previousDisplay = target.style.display;
    muted = isMuted;
    marked = target.cloneNode(false) as SVGSVGElement;
    marked.setAttribute("data-flamingo-sparkle", "");
    marked.setAttribute("viewBox", "0 0 24 24");
    marked.setAttribute("aria-hidden", "true");
    for (const d of paths[muted ? 1 : 0]) {
        const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
        path.setAttribute("d", d);
        path.setAttribute("fill", "currentColor");
        path.setAttribute("fill-rule", "evenodd");
        marked.append(path);
    }
    target.style.display = "none";
    target.after(marked);
}
export function setToolbarFilterActive(value: boolean) { active = value; update(); }
export function startToolbarIcon() {
    update();
    observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label","title"] });
}
export function stopToolbarIcon() {
    observer?.disconnect();
    restore();
    active = false;
}
