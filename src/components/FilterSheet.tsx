import { useEffect } from "react";
import { createPortal } from "react-dom";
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

/** Browse markets filters (owner-approved, 5 Dec 2026): status, when it closes and sort, in a sheet from the bottom. */
export default function FilterSheet(props: Props) {
  const { open, onClose } = props;
  useEffect(() => {
    if (!open) return;
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;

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

  return createPortal(
    <div className="filter-sheet-backdrop" onClick={onClose}>
      <section className="filter-sheet" role="dialog" aria-modal="true" aria-label="Filters" onClick={(event) => event.stopPropagation()}>
        <span className="filter-sheet-grip" aria-hidden="true" />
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
    </div>,
    document.body,
  );
}
