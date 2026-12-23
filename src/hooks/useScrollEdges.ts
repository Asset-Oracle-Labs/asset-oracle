import { useEffect, useRef, useState, type RefObject } from "react";

/**
 * For a row that swipes sideways (chips, tabs, round buttons): says which ends have more items past them, as the
 * class names "has-more-left" and "has-more-right", so the row can fade at that end and read as "swipe for more"
 * (owner, 23 Dec 2026: rows too long for a phone scroll from side to side). The same cue ResponsiveSectionTabs gives
 * its tab rows, for rows that keep their own look. Pass anything that changes the row's items as `key`.
 */
export function useScrollEdges<T extends HTMLElement>(key?: unknown): [RefObject<T | null>, string] {
  const ref = useRef<T>(null);
  const [more, setMore] = useState({ left: false, right: false });
  useEffect(() => {
    const row = ref.current;
    if (!row) return;
    const update = () => {
      const left = row.scrollLeft > 2;
      const right = row.scrollLeft + row.clientWidth < row.scrollWidth - 2;
      setMore((current) => (current.left === left && current.right === right ? current : { left, right }));
    };
    update();
    row.addEventListener("scroll", update, { passive: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(update);
    observer?.observe(row);
    window.addEventListener("resize", update);
    return () => {
      row.removeEventListener("scroll", update);
      observer?.disconnect();
      window.removeEventListener("resize", update);
    };
  }, [key]);
  return [ref, `scroll-edges${more.left ? " has-more-left" : ""}${more.right ? " has-more-right" : ""}`];
}
