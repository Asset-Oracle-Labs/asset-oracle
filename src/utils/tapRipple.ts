/**
 * Tap effect (owner's choice B, 5 Dec 2026): a ripple spreads from the finger and stays inside the thing tapped
 * (button, link, card, tab, menu item). Nothing else on the page flashes.
 */
export const RIPPLE_TARGETS = [
  "button", "a[href]", "[role='button']", "[role='tab']", "[role='menuitem']", "[role='option']", "summary", "label[for]",
  ".market-card", ".regional-card", ".genesis-card",
].join(",");

/** Pure: the ripple's size and position for a tap at (x, y) inside a box. */
export function rippleGeometry(box: { left: number; top: number; width: number; height: number }, x: number, y: number) {
  const size = Math.max(box.width, box.height) * 2.2;
  return { size, left: x - box.left - size / 2, top: y - box.top - size / 2 };
}

export function installTapRipple(doc: Document = document): () => void {
  const onDown = (event: PointerEvent) => {
    if (event.button !== 0 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const target = (event.target as Element | null)?.closest?.(RIPPLE_TARGETS) as HTMLElement | null;
    if (!target || target.closest(".no-ripple") || (target as HTMLButtonElement).disabled || target.getAttribute("aria-disabled") === "true") return;
    const box = target.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;
    // The ripple lives in its own clipped layer, so the tapped element keeps its layout and overflow.
    const layer = doc.createElement("span");
    layer.className = "ao-ripple-layer";
    layer.setAttribute("aria-hidden", "true");
    const ripple = doc.createElement("span");
    ripple.className = "ao-ripple";
    const { size, left, top } = rippleGeometry(box, event.clientX, event.clientY);
    Object.assign(ripple.style, { width: `${size}px`, height: `${size}px`, left: `${left}px`, top: `${top}px` });
    layer.appendChild(ripple);
    const madeRelative = getComputedStyle(target).position === "static";
    if (madeRelative) target.style.position = "relative";
    target.appendChild(layer);
    window.setTimeout(() => {
      layer.remove();
      if (madeRelative && !target.querySelector(".ao-ripple-layer")) target.style.position = "";
    }, 600);
  };
  doc.addEventListener("pointerdown", onDown, { passive: true });
  return () => doc.removeEventListener("pointerdown", onDown);
}
