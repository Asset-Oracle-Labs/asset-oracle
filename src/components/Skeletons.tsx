/** Placeholder shapes shown only on a page's very first load, in the same layout as the real content. */

export function MarketGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="market-grid" role="status" aria-label="Loading markets" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="skeleton-market-card" key={index} aria-hidden="true">
          <div className="skeleton-row">
            <span className="skeleton skeleton-circle" />
            <span className="skeleton skeleton-line skeleton-w40" />
          </div>
          <span className="skeleton skeleton-panel" />
          <span className="skeleton skeleton-line skeleton-title skeleton-w90" />
          <span className="skeleton skeleton-line skeleton-w60" />
          <span className="skeleton skeleton-button" />
        </div>
      ))}
    </div>
  );
}

export function TableSkeleton({ rows = 6, label = "Loading" }: { rows?: number; label?: string }) {
  return (
    <div className="skeleton-table" role="status" aria-label={label} aria-busy="true">
      {Array.from({ length: rows }, (_, index) => <span className="skeleton skeleton-line" key={index} aria-hidden="true" />)}
    </div>
  );
}

/** A short shimmering bar in place of a number that has not loaded yet. */
export function ValueSkeleton() {
  return <span className="skeleton skeleton-value" aria-label="Loading" />;
}
