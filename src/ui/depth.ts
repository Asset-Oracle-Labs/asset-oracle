/**
 * Light 3D touch for every page, installed once at start-up: with a mouse, cards tilt slightly
 * towards the pointer and settle back. Nothing moves on touch screens, and nothing animates in
 * while scrolling, so pages stay still under the finger.
 *
 * Built so it never slows the page: one shared listener per kind of event, positions written as
 * CSS variables inside requestAnimationFrame (never through React), animations only on transform
 * and opacity (handled by the graphics chip), and nothing at all when the visitor prefers reduced
 * motion.
 */

const TILT_SELECTOR = [
  ".market-card",
  ".dashboard-stat-card",
  ".referral-stat-card",
  ".principle",
  ".market-spotlight-card",
  ".account-summary-card",
  ".home-developers",
  ".referral-promo",
  ".site-card",
  ".terms-notice",
].join(",");

const MAX_TILT_DEG = 5;

function reducedMotion(): boolean {
  try { return window.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return true; }
}

function installTilt(): void {
  let active: HTMLElement | null = null;
  let frame = 0;
  let rx = 0;
  let ry = 0;

  const flush = () => {
    frame = 0;
    if (!active) return;
    active.style.setProperty("--ao-tilt-x", `${rx.toFixed(2)}deg`);
    active.style.setProperty("--ao-tilt-y", `${ry.toFixed(2)}deg`);
  };

  const release = (element: HTMLElement | null) => {
    if (!element) return;
    element.classList.remove("ao-tilting");
    element.style.removeProperty("--ao-tilt-x");
    element.style.removeProperty("--ao-tilt-y");
  };

  const track = (event: PointerEvent, element: HTMLElement) => {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const dx = (event.clientX - rect.left) / rect.width - 0.5;
    const dy = (event.clientY - rect.top) / rect.height - 0.5;
    rx = -dy * MAX_TILT_DEG * 2;
    ry = dx * MAX_TILT_DEG * 2;
    if (!frame) frame = window.requestAnimationFrame(flush);
  };

  const cardFrom = (target: EventTarget | null): HTMLElement | null =>
    target instanceof Element ? (target.closest(TILT_SELECTOR) as HTMLElement | null) : null;

  // Mouse: tilt while hovering. Touch and pen: tilt while pressed.
  document.addEventListener("pointerover", (event) => {
    if (event.pointerType !== "mouse") return;
    const card = cardFrom(event.target);
    if (card === active) return;
    release(active);
    active = card;
    active?.classList.add("ao-tilting");
  }, { passive: true });

  document.addEventListener("pointermove", (event) => {
    if (!active || event.pointerType !== "mouse") return;
    if (event.pointerType === "mouse" && !active.contains(event.target as Node)) {
      release(active);
      active = null;
      return;
    }
    track(event, active);
  }, { passive: true });

  // Touch and pen never tilt: a finger scrolling over a card must not move it.
  window.addEventListener("scroll", () => { if (active && !active.matches(":hover")) { release(active); active = null; } }, { passive: true });
}

export function installDepthEffects(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (reducedMotion()) return;
  document.documentElement.classList.add("ao-depth");
  // Only devices with a real mouse get the tilt; touch screens stay completely still.
  try { if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return; } catch { return; }
  installTilt();
}
