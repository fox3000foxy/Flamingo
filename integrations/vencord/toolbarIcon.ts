let observer: MutationObserver | undefined;
let active = false;
let marked: SVGPathElement | undefined;
function update() {
    const buttons = document.querySelectorAll('[class*="panels_"] button, [class*="panels_"] [role="button"]');
    const target = Array.from(buttons).find(button => {
        const label = [button.getAttribute("aria-label"),button.getAttribute("title")].filter(Boolean).join(" ");
        return /^(?:mute|unmute|(?:dés)?activer le micro|couper le micro|réactiver le micro|microphone|mettre le micro)/i.test(label)
            && !/casque|deafen|assourdir|headphone|haut-parleur|son du/i.test(label)
            && !!button.querySelector("svg");
    })?.querySelector("svg");
    if (marked && (!active || marked.parentNode !== target)) { marked.remove(); marked = undefined; }
    if (!active || !target || marked) return;
    marked = document.createElementNS("http://www.w3.org/2000/svg", "path");
    marked.setAttribute("data-flamingo-sparkle", "");
    marked.setAttribute("d", "M4 0 5.2 3.8 9 5 5.2 6.2 4 10 2.8 6.2 0 5 2.8 3.8Z");
    marked.setAttribute("fill", "currentColor");
    target.append(marked);
}
export function setToolbarFilterActive(value: boolean) { active = value; update(); }
export function startToolbarIcon() {
    update();
    observer = new MutationObserver(update);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["aria-label","title"] });
}
export function stopToolbarIcon() {
    observer?.disconnect();
    marked?.remove();
    marked = undefined;
    active = false;
}
