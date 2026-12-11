import { useEffect, useMemo, useState } from "react";
import { SLOT_LABELS, SLOT_TITLES, groupBySlot, slotOf, type SlotDay } from "../utils/timeSlots";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import "./TimeSlotBar.css";

/**
 * Sorts a work list by deadline and splits it into six 4-hour windows (Lagos time), so creators and validators
 * can do what is due first and come back for the rest. Overdue items always show on top.
 */
export function useTimeSlots<T>(items: T[], deadline: (item: T) => number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const [day, setDay] = useState<SlotDay>("today");
  // Opens on the current window; tapping the selected window again shows the whole day.
  const [slot, setSlot] = useState<number | null>(() => slotOf(Date.now()));
  const summary = useMemo(() => groupBySlot(items, deadline, now, day, slot), [items, deadline, now, day, slot]);
  const currentSlot = slotOf(now);

  const bar = (
    <div className="time-slot-bar" aria-label="Filter by deadline (Lagos time)">
      <ResponsiveSectionTabs as="div" className="time-slot-days" role="tablist">
        {(["today", "tomorrow", "later"] as const).map((value) => {
          const total = value === "later" ? summary.later : summary.counts[value].reduce((a, b) => a + b, 0);
          return (
            <button key={value} type="button" role="tab" aria-selected={day === value}
              className={day === value ? "is-active" : ""}
              onClick={() => { setDay(value); setSlot(value === "today" ? currentSlot : null); }}>
              {value === "today" ? "Today" : value === "tomorrow" ? "Tomorrow" : "Later"} <span>{total}</span>
            </button>
          );
        })}
      </ResponsiveSectionTabs>
      {day !== "later" && (
        <div className="time-slot-row">
          {SLOT_LABELS.map((label, index) => {
            const count = summary.counts[day][index];
            const past = day === "today" && index < currentSlot;
            return (
              <button key={label} type="button" title={`${SLOT_TITLES[index]} (Lagos time)`}
                aria-pressed={slot === index}
                className={`${slot === index ? "is-active" : ""}${count > 0 ? " has-items" : ""}${past ? " is-past" : ""}`}
                onClick={() => setSlot(slot === index ? null : index)}>
                <span className="time-slot-label">{label}</span>
                <span className="time-slot-count">{count}</span>
              </button>
            );
          })}
        </div>
      )}
      <p className="time-slot-hint">
        {day === "later" ? "Everything due after tomorrow, or with no deadline, soonest first." : slot === null
          ? `All of ${day === "today" ? "today" : "tomorrow"}, soonest first. Tap a window to narrow it.`
          : `Due ${SLOT_TITLES[slot]} ${day === "today" ? "today" : "tomorrow"} (Lagos time). Tap it again for the whole day.`}
      </p>
    </div>
  );
  return { bar, shown: summary.shown, overdue: summary.overdue };
}

/** The red "Overdue" heading shown above the list when something is past its time. */
export function OverdueHeading({ count }: { count: number }) {
  if (count === 0) return null;
  return <p className="time-slot-overdue" role="alert">Overdue: {count} {count === 1 ? "item is" : "items are"} past the time it should have been done. Do these first.</p>;
}
