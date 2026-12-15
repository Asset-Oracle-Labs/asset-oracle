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

/**
 * A finger that touches the screen may be starting a scroll, not a tap. Drawing the ripple straight away put an
 * extra layer into the card under the finger at the start of every scroll. On touch screens the ripple now waits
 * until the touch is clearly a tap: the finger lifts, or stays still for a moment. If the browser takes the touch
 * for a scroll (pointercancel), no ripple is drawn. A mouse click still ripples at once.
 */
const TOUCH_HOLD_MS = 90;

export function installTapRipple(doc: Document = document): () => void {
  let pending: { id: number; timer: number; show: () => void } | null = null;
  const cancelPending = () => {
    if (!pending) return;
    window.clearTimeout(pending.timer);
    pending = null;
  };

  const ripple = (target: HTMLElement, box: DOMRect, x: number, y: number) => {
    // The ripple lives in its own clipped layer, so the tapped element keeps its layout and overflow.
    const layer = doc.createElement("span");
    layer.className = "ao-ripple-layer";
    layer.setAttribute("aria-hidden", "true");
    const dot = doc.createElement("span");
    dot.className = "ao-ripple";
    const { size, left, top } = rippleGeometry(box, x, y);
    Object.assign(dot.style, { width: `${size}px`, height: `${size}px`, left: `${left}px`, top: `${top}px` });
    layer.appendChild(dot);
    const madeRelative = getComputedStyle(target).position === "static";
    if (madeRelative) target.style.position = "relative";
    target.appendChild(layer);
    window.setTimeout(() => {
      layer.remove();
      if (madeRelative && !target.querySelector(".ao-ripple-layer")) target.style.position = "";
    }, 600);
  };

  const onDown = (event: PointerEvent) => {
    cancelPending();
    if (event.button !== 0 || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const target = (event.target as Element | null)?.closest?.(RIPPLE_TARGETS) as HTMLElement | null;
    if (!target || target.closest(".no-ripple") || (target as HTMLButtonElement).disabled || target.getAttribute("aria-disabled") === "true") return;
    const { clientX, clientY } = event;
    const show = () => {
      const box = target.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      ripple(target, box, clientX, clientY);
    };
    if (event.pointerType === "mouse") { show(); return; }
    const entry = { id: event.pointerId, timer: 0, show };
    entry.timer = window.setTimeout(() => { if (pending === entry) { pending = null; show(); } }, TOUCH_HOLD_MS);
    pending = entry;
  };
  const onUp = (event: PointerEvent) => {
    if (!pending || pending.id !== event.pointerId) return;
    const { show } = pending;
    cancelPending();
    show();
  };
  const onCancel = (event: PointerEvent) => {
    if (pending && pending.id === event.pointerId) cancelPending();
  };
  doc.addEventListener("pointerdown", onDown, { passive: true });
  doc.addEventListener("pointerup", onUp, { passive: true });
  doc.addEventListener("pointercancel", onCancel, { passive: true });
  return () => {
    cancelPending();
    doc.removeEventListener("pointerdown", onDown);
    doc.removeEventListener("pointerup", onUp);
    doc.removeEventListener("pointercancel", onCancel);
  };
}
