import { useEffect } from "react";
import "./FilterSheet.css";

type Option = readonly [string, string];

type Props = {
  open: boolean;
  onClose: () => void;
  status: string;
  statusOptions: readonly Option[];
  onStatus: (value: string) => void;
  duration: string;
  durationOptions: readonly Option[];
  onDuration: (value: string) => void;
  sort: string;
  sortOptions: readonly Option[];
  onSort: (value: string) => void;
  onClear: () => void;
  resultCount: number;
};

/**
 * Browse markets filters (owner's choice A, 6 Dec 2026): status, when it closes and sort, in a panel that drops down
 * straight under the Filters button, with a small pointer to it. Tapping outside or Escape closes it.
 */
export default function FilterSheet(props: Props) {
  const { open, onClose } = props;
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);
  if (!open) return null;

  const group = (title: string, options: readonly Option[], value: string, onPick: (value: string) => void) => (
    <div className="filter-sheet-group" role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className="filter-sheet-options">
        {options.map(([key, label]) => (
          <button key={key} type="button" className={value === key ? "is-on" : ""} aria-pressed={value === key} onClick={() => onPick(key)}>
            {key === "live" && <span className="live-indicator" aria-hidden="true" />}{label}
          </button>
        ))}
      </div>
    </div>
  );

  return (<>
    <div className="filter-sheet-backdrop" onClick={onClose} aria-hidden="true" />
    <section className="filter-sheet" role="dialog" aria-label="Filters">
        <div className="filter-sheet-head">
          <h2>Filters</h2>
          <button type="button" className="filter-sheet-clear" onClick={props.onClear}>Clear all</button>
        </div>
        {group("Status", props.statusOptions, props.status, props.onStatus)}
        {group("When it closes", props.durationOptions, props.duration, props.onDuration)}
        {group("Sort by", props.sortOptions, props.sort, props.onSort)}
        <button type="button" className="filter-sheet-apply" onClick={onClose}>
          Show {props.resultCount} {props.resultCount === 1 ? "market" : "markets"}
        </button>
    </section>
  </>);
}
