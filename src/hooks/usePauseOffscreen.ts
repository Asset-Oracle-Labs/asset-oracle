import { useEffect, type RefObject } from "react";

/**
 * Holds an element's looping CSS animations still while it is off-screen or the tab is hidden, by adding the class
 * "ao-motion-paused" (motion.css). Used by the turning rings on community and app market cards and the moving partners
 * band: a long Markets list has many of them, and each one kept the phone drawing frames while nobody could see it.
 *
 * One IntersectionObserver is shared by every element on the page.
 */
const PAUSED_CLASS = "ao-motion-paused";
const onScreen = new WeakMap<Element, boolean>();
const watched = new Set<Element>();
let observer: IntersectionObserver | null = null;
let listening = false;

function apply(element: Element): void {
  const hidden = typeof document !== "undefined" && document.hidden;
  element.classList.toggle(PAUSED_CLASS, hidden || onScreen.get(element) === false);
}

function sharedObserver(): IntersectionObserver | null {
  if (observer || typeof IntersectionObserver !== "function") return observer;
  observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      onScreen.set(entry.target, entry.isIntersecting);
      apply(entry.target);
    }
  }, { rootMargin: "120px 0px" });
  return observer;
}

function onVisibility(): void {
  watched.forEach(apply);
}

export function usePauseOffscreen(ref: RefObject<Element | null>): void {
  useEffect(() => {
    const element = ref.current;
    const io = sharedObserver();
    if (!element || !io) return;
    watched.add(element);
    io.observe(element);
    if (!listening) {
      listening = true;
      document.addEventListener("visibilitychange", onVisibility);
    }
    return () => {
      io.unobserve(element);
      watched.delete(element);
      onScreen.delete(element);
      element.classList.remove(PAUSED_CLASS);
    };
  }, [ref]);
}
