/**
 * Tab rows that move on their own (owner, 24 Dec 2026): any row of tabs or chips that is too long for the screen
 * scrolls slowly on its own, without end. When the last tab leaves one side, the first comes back in from the other,
 * so people can see there are more tabs than the ones on screen. Rows that fit the screen stay still.
 *
 * It works on the page as drawn, for every tab row at once, so no page has to opt in:
 * - Only a row that scrolls sideways (overflow-x auto or scroll) and is wider than its box moves.
 * - The loop shows one copy of the row's tabs after the real ones. The copies are hidden from screen readers and
 *   can't be tabbed to. Tapping a copy picks the real tab under the finger: the row jumps one lap back first, so the
 *   real tab sits exactly where the copy was and nothing moves on screen.
 * - Smooth and without stops (owner, 24 Dec 2026: "like the first motion on Discover, a little slower"): the row's
 *   scroll position moves in whole pixels and the tabs slide by the part of a pixel left over, so the row glides
 *   instead of stepping one pixel at a time.
 * - Home's category row moves to the right and every other row to the left (owner, 24 Dec 2026).
 * - Tapping, touching or swiping a row stops that row; it starts again after 30 seconds with no touch. Other rows keep
 *   moving: picking a category never stops the subcategory row under it. A mouse over the row holds it still.
 * - It stops while the row is off screen or the tab is hidden, and nothing moves when the device asks for less
 *   motion (the row is then a plain swipe row, as before).
 * Only the row's scroll position changes, once a frame.
 */

/** The rows that count as tab rows. A row moves only when it also scrolls sideways and its tabs don't fit. */
export const TAB_ROW_SELECTORS = [
  "[role='tablist']",
  ".responsive-section-tabs-row",
  ".admin-section-nav:not(.admin-section-select)",
  ".home-category-strip",
  ".home-rail-tabs",
  ".qr-tabs",
  ".qr-assets",
  ".qr-rounds",
  ".notification-tabs",
  ".market-tab-chips",
  ".market-sub-tabs",
  ".market-duration-filters",
  ".pf-filter-chips",
  ".board-cats",
  ".fund-tabs",
  ".referral-view-tabs",
  ".category-list",
  ".owner-security-chips",
] as const;
export const TAB_ROW_SELECTOR = TAB_ROW_SELECTORS.join(",");

/** Pixels a second: a little slower than Discover's odds strip (about 35 a second). */
export const MARQUEE_PX_PER_SECOND = 28;
/** After a tap, touch, swipe, wheel or focus, the row stays still this long before it moves again (owner, 24 Dec 2026). */
export const MARQUEE_RESUME_AFTER_MS = 30_000;
/** Rows that move to the right; every other row moves to the left. Home's category row (not its subcategory rows). */
export const MARQUEE_RIGHTWARD_SELECTOR = ".home-category-strip:not(.home-subcategory-strip)";

/** Marks the copies, so they are never copied again or counted as real tabs. */
const COPY_ATTRIBUTE = "data-marquee-copy";
/**
 * The attribute a moving row carries (compactCards.css turns snapping and smooth scrolling off for it and slides its
 * tabs). An attribute, not a class: React rewrites a row's class list whenever the row draws again (its swipe fade,
 * for one), which took a class away, let snapping pull the row back and stopped it every few seconds.
 */
export const MARQUEE_ATTRIBUTE = "data-tab-marquee";

/** Pure: does a row with tabs this wide (the real ones, side by side) need to move in a box this wide? */
export function tabsOverflow(tabsWidth: number, boxWidth: number): boolean {
  return boxWidth > 0 && tabsWidth > boxWidth + 2;
}

/** Pure: which way a row moves, +1 (content slides left) or -1 (content slides right). */
export function marqueeStep(rightward: boolean): 1 | -1 {
  return rightward ? -1 : 1;
}

/**
 * Pure: splits a position into the whole pixels the row scrolls by and the part of a pixel the tabs slide by, so the
 * motion stays smooth where a browser keeps scroll positions in whole pixels.
 */
export function splitPosition(position: number): { scroll: number; shift: number } {
  const scroll = Math.floor(position);
  return { scroll, shift: position - scroll };
}

/** Pure: keeps a scroll position inside one lap (0 up to the lap's width), so the loop never runs out. */
export function wrapPosition(position: number, lap: number): number {
  if (!(lap > 0)) return position;
  const wrapped = position % lap;
  return wrapped < 0 ? wrapped + lap : wrapped;
}

export function prefersLessMotion(win: Window = window): boolean {
  try { return win.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch { return true; }
}

const isCopy = (node: Node | null): boolean =>
  node instanceof Element && (node.hasAttribute(COPY_ATTRIBUTE) || node.closest(`[${COPY_ATTRIBUTE}]`) !== null);
/** The tap effect (utils/tapRipple) draws a short-lived layer inside the tapped tab: not a change to the tabs. */
const isRipple = (node: Node): boolean => node instanceof Element && node.classList.contains("ao-ripple-layer");

type RowState = {
  row: HTMLElement;
  stop: () => void;
};

function realTabs(row: HTMLElement): HTMLElement[] {
  return Array.from(row.children).filter((child): child is HTMLElement => child instanceof HTMLElement && !child.hasAttribute(COPY_ATTRIBUTE));
}

function copyOf(tab: HTMLElement): HTMLElement {
  const copy = tab.cloneNode(true) as HTMLElement;
  copy.setAttribute(COPY_ATTRIBUTE, "");
  copy.setAttribute("aria-hidden", "true");
  copy.querySelectorAll(".ao-ripple-layer").forEach((layer) => layer.remove());
  for (const element of [copy, ...Array.from(copy.querySelectorAll<HTMLElement>("*"))]) {
    element.removeAttribute("id");
    if (element.matches("a[href], button, input, select, textarea, [tabindex], [role='tab'], [role='button']")) element.setAttribute("tabindex", "-1");
  }
  return copy;
}

function watchRow(row: HTMLElement, win: Window): RowState {
  const doc = row.ownerDocument;
  let lap = 0;
  let position = row.scrollLeft;
  let lastSet = position;
  let pausedUntil = 0;
  const step = marqueeStep(row.matches(MARQUEE_RIGHTWARD_SELECTOR));
  // The part of a pixel the tabs slide by (compactCards.css reads it as --marquee-shift).
  let shift = 0;
  const setShift = (value: number) => {
    if (Math.abs(value - shift) < 0.001) return;
    shift = value;
    if (value === 0) row.style.removeProperty("--marquee-shift"); else row.style.setProperty("--marquee-shift", `${(-value).toFixed(3)}px`);
  };
  let hovering = false;
  let visible = false;
  let frame = 0;
  let last = 0;
  let rebuildFrame = 0;
  let stopped = false;

  const removeCopies = () => {
    row.querySelectorAll(`:scope > [${COPY_ATTRIBUTE}]`).forEach((copy) => copy.remove());
  };

  // Draws the copies again from the real tabs, or takes them away when the tabs fit or motion is off.
  const rebuild = () => {
    rebuildFrame = 0;
    if (stopped) return;
    observer.disconnect();
    const tabs = realTabs(row);
    const style = win.getComputedStyle(row);
    const current = Array.from(row.querySelectorAll<HTMLElement>(`:scope > [${COPY_ATTRIBUTE}]`));
    // Same tabs, only their look or wording changed (the picked tab, a new time): swap each copy in place, so the
    // row's width and scroll position stay exactly as they are and a scroll under way isn't stopped.
    if (lap > 0 && current.length === tabs.length && current.length > 1) {
      const scrollsStill = style.overflowX === "auto" || style.overflowX === "scroll";
      const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
      const width = tabs[tabs.length - 1]!.getBoundingClientRect().right - tabs[0]!.getBoundingClientRect().left;
      if (scrollsStill && !prefersLessMotion(win) && tabsOverflow(width, row.clientWidth - padding)) {
        current.forEach((copy, index) => copy.replaceWith(copyOf(tabs[index]!)));
        lap = (row.querySelector<HTMLElement>(`:scope > [${COPY_ATTRIBUTE}]`)?.offsetLeft ?? 0) - tabs[0]!.offsetLeft;
        observer.observe(row, { childList: true, subtree: true, attributes: true, characterData: true });
        if (lap > 0) run(); else halt();
        return;
      }
    }
    const keep = row.scrollLeft;
    removeCopies();
    const scrolls = style.overflowX === "auto" || style.overflowX === "scroll";
    const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
    const first = tabs[0];
    const lastTab = tabs[tabs.length - 1];
    const tabsWidth = first && lastTab ? lastTab.getBoundingClientRect().right - first.getBoundingClientRect().left : 0;
    lap = 0;
    if (scrolls && tabs.length > 1 && !prefersLessMotion(win) && tabsOverflow(tabsWidth, row.clientWidth - padding)) {
      const copies = tabs.map(copyOf);
      row.append(...copies);
      lap = copies[0]!.offsetLeft - first!.offsetLeft;
    }
    row.toggleAttribute(MARQUEE_ATTRIBUTE, lap > 0);
    row.scrollLeft = keep;
    lastSet = row.scrollLeft;
    position = lastSet + (lap > 0 ? shift : 0);
    if (lap === 0) setShift(0);
    observer.observe(row, { childList: true, subtree: true, attributes: true, characterData: true });
    if (lap > 0) run(); else halt();
  };
  const scheduleRebuild = () => { if (!rebuildFrame && !stopped) rebuildFrame = win.requestAnimationFrame(rebuild); };

  // Any change to the real tabs (a new tab, a renamed one, the picked one) draws the copies again.
  const observer = new MutationObserver((records) => {
    const changed = records.some((record) => {
      if (isCopy(record.target)) return false;
      // The row's own classes and style (its swipe fade, for one) are not the tabs.
      if (record.type === "attributes") return record.target !== row;
      if (record.type !== "childList") return true;
      const nodes = [...Array.from(record.addedNodes), ...Array.from(record.removedNodes)];
      return nodes.some((node) => !isCopy(node) && !isRipple(node));
    });
    if (changed) scheduleRebuild();
  });

  const tick = (time: number) => {
    frame = 0;
    if (stopped) return;
    const elapsed = last ? Math.min(64, time - last) : 16;
    last = time;
    if (lap > 0 && !hovering && Date.now() >= pausedUntil) {
      // Someone swiped: carry on from where they left it.
      if (Math.abs(row.scrollLeft - lastSet) > 2) { position = row.scrollLeft; setShift(0); }
      position = wrapPosition(position + step * MARQUEE_PX_PER_SECOND * elapsed / 1000, lap);
      const { scroll, shift: part } = splitPosition(position);
      if (scroll !== lastSet) row.scrollLeft = scroll;
      lastSet = row.scrollLeft;
      // A browser that refused the whole pixel (none known) gets no slide, so the two never add up wrong.
      setShift(lastSet === scroll ? part : 0);
    }
    if (lap > 0 && visible && !doc.hidden) frame = win.requestAnimationFrame(tick);
  };
  function run() { if (!frame && lap > 0 && visible && !doc.hidden) { last = 0; frame = win.requestAnimationFrame(tick); } }
  function halt() { if (frame) win.cancelAnimationFrame(frame); frame = 0; }

  const pause = () => { pausedUntil = Date.now() + MARQUEE_RESUME_AFTER_MS; };
  const onScroll = () => {
    // A scroll the row didn't make itself is the person's (a swipe, or a picked tab brought into view).
    if (Math.abs(row.scrollLeft - lastSet) > 2) { pause(); setShift(0); }
  };
  const onPointerEnter = (event: PointerEvent) => { if (event.pointerType === "mouse") hovering = true; };
  const onPointerLeave = () => { hovering = false; };
  // Tapping a copy picks the real tab: one lap back first, so the real tab is where the copy was.
  const onClick = (event: MouseEvent) => {
    pause();
    const target = event.target instanceof Element ? event.target.closest(`[${COPY_ATTRIBUTE}]`) : null;
    if (!target || target.parentElement !== row) return;
    event.preventDefault();
    event.stopPropagation();
    const copies = Array.from(row.querySelectorAll<HTMLElement>(`:scope > [${COPY_ATTRIBUTE}]`));
    const real = realTabs(row)[copies.indexOf(target as HTMLElement)];
    if (!real) return;
    if (lap > 0) {
      row.scrollLeft = Math.max(0, row.scrollLeft - lap);
      lastSet = row.scrollLeft;
      position = lastSet + shift;
    }
    real.click();
  };
  const onVisibility = () => { if (doc.hidden) halt(); else run(); };

  const seen = typeof IntersectionObserver === "undefined" ? null : new IntersectionObserver((entries) => {
    visible = entries.some((entry) => entry.isIntersecting);
    if (visible) run(); else halt();
  });
  if (seen) seen.observe(row); else visible = true;
  const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(scheduleRebuild);
  resized?.observe(row);

  row.addEventListener("pointerdown", pause, { passive: true });
  row.addEventListener("touchstart", pause, { passive: true });
  row.addEventListener("wheel", pause, { passive: true });
  row.addEventListener("focusin", pause);
  row.addEventListener("scroll", onScroll, { passive: true });
  row.addEventListener("pointerenter", onPointerEnter);
  row.addEventListener("pointerleave", onPointerLeave);
  row.addEventListener("click", onClick, true);
  doc.addEventListener("visibilitychange", onVisibility);
  rebuild();

  return {
    row,
    stop: () => {
      stopped = true;
      halt();
      if (rebuildFrame) win.cancelAnimationFrame(rebuildFrame);
      observer.disconnect();
      seen?.disconnect();
      resized?.disconnect();
      row.removeEventListener("pointerdown", pause);
      row.removeEventListener("touchstart", pause);
      row.removeEventListener("wheel", pause);
      row.removeEventListener("focusin", pause);
      row.removeEventListener("scroll", onScroll);
      row.removeEventListener("pointerenter", onPointerEnter);
      row.removeEventListener("pointerleave", onPointerLeave);
      row.removeEventListener("click", onClick, true);
      doc.removeEventListener("visibilitychange", onVisibility);
      if (row.isConnected) { removeCopies(); row.removeAttribute(MARQUEE_ATTRIBUTE); row.style.removeProperty("--marquee-shift"); }
    },
  };
}

/**
 * Starts the motion for every tab row on the page, now and as pages draw new ones. Returns a function that stops it
 * and takes the copies away.
 */
export function installTabRowMarquee(doc: Document = document): () => void {
  const win = doc.defaultView ?? window;
  const rows = new Map<HTMLElement, RowState>();
  let scanTimer = 0;

  const scan = () => {
    scanTimer = 0;
    for (const [row, state] of rows) {
      if (!row.isConnected) { state.stop(); rows.delete(row); }
    }
    doc.querySelectorAll<HTMLElement>(TAB_ROW_SELECTOR).forEach((row) => {
      // A row inside another moving row, or a copy, is left alone.
      if (rows.has(row) || isCopy(row) || row.parentElement?.closest(`[${MARQUEE_ATTRIBUTE}]`)) return;
      rows.set(row, watchRow(row, win));
    });
  };
  const scheduleScan = () => { if (!scanTimer) scanTimer = win.setTimeout(scan, 300); };

  // New pages and tabs appear as the app draws them.
  const pageObserver = new MutationObserver((records) => {
    const counts = (node: Node) => node instanceof Element && !isCopy(node) && !isRipple(node);
    if (records.some((record) => Array.from(record.addedNodes).some(counts) || Array.from(record.removedNodes).some(counts))) scheduleScan();
  });
  pageObserver.observe(doc.body, { childList: true, subtree: true });

  // The device's less-motion setting can change while the page is open.
  let motionQuery: MediaQueryList | null = null;
  const onMotionChange = () => { for (const state of rows.values()) state.stop(); rows.clear(); scan(); };
  try { motionQuery = win.matchMedia("(prefers-reduced-motion: reduce)"); motionQuery.addEventListener("change", onMotionChange); } catch { motionQuery = null; }

  scan();
  return () => {
    if (scanTimer) win.clearTimeout(scanTimer);
    pageObserver.disconnect();
    motionQuery?.removeEventListener("change", onMotionChange);
    for (const state of rows.values()) state.stop();
    rows.clear();
  };
}
