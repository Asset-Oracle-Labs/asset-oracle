/**
 * Light 3D touches for every page, installed once at start-up:
 * - Cards tilt slightly towards the pointer or the finger while pressed, then settle back.
 * - Sections and cards rise in gently as they scroll into view, once each.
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

const REVEAL_SELECTOR = [
  ".page-content > section",
  ".page-content .market-card",
  ".page-content .dashboard-stat-card",
  ".page-content .referral-stat-card",
  ".page-content .principle",
  ".page-content .empty-state",
  ".page-content .terms-section",
  ".page-content .site-section",
  ".page-content .site-card",
  ".page-content .proposal-card",
  ".page-content .validator-market-card",
  ".site-footer",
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
    if (!active) return;
    if (event.pointerType === "mouse" && !active.contains(event.target as Node)) {
      release(active);
      active = null;
      return;
    }
    track(event, active);
  }, { passive: true });

  document.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "mouse") return;
    const card = cardFrom(event.target);
    release(active);
    active = card;
    if (!active) return;
    active.classList.add("ao-tilting");
    track(event, active);
  }, { passive: true });

  const end = (event: PointerEvent) => {
    if (event.pointerType === "mouse") return;
    release(active);
    active = null;
  };
  document.addEventListener("pointerup", end, { passive: true });
  document.addEventListener("pointercancel", end, { passive: true });
  // A scroll gesture should not leave a card tilted.
  window.addEventListener("scroll", () => { if (active && !active.matches(":hover")) { release(active); active = null; } }, { passive: true });
}

function installReveal(): void {
  if (typeof IntersectionObserver !== "function" || typeof MutationObserver !== "function") return;
  const seen = new WeakSet<Element>();
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("ao-revealed");
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });

  const scan = () => {
    const viewportBottom = window.innerHeight;
    document.querySelectorAll(REVEAL_SELECTOR).forEach((element) => {
      if (seen.has(element)) return;
      seen.add(element);
      // Anything already on screen when it appears is shown at once: only content further down rises in.
      if (element.getBoundingClientRect().top < viewportBottom) return;
      element.classList.add("ao-reveal");
      observer.observe(element);
    });
  };

  let pending = 0;
  const queueScan = () => { if (!pending) pending = window.requestAnimationFrame(() => { pending = 0; scan(); }); };
  new MutationObserver(queueScan).observe(document.body, { childList: true, subtree: true });
  scan();
}

export function installDepthEffects(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (reducedMotion()) return;
  document.documentElement.classList.add("ao-depth");
  installTilt();
  installReveal();
}
