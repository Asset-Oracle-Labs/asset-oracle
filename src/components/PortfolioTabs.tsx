import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import type { Page } from "./Nav";

/** Portfolio, Claims, History and My stats live under one Portfolio menu item, as tabs. */
const TABS: Array<{ page: Page; label: string }> = [
  { page: "Portfolio", label: "Overview" },
  { page: "Claims", label: "Claims" },
  { page: "History", label: "History" },
  { page: "Stats", label: "My stats" },
];

export default function PortfolioTabs({ page, onNavigate }: { page: Page; onNavigate: (page: Page) => void }) {
  return (
    <div className="page-section portfolio-tabs">
      <ResponsiveSectionTabs as="nav" className="page-section-tabs" ariaLabel="Portfolio sections">
        {TABS.map((tab) => (
          <button key={tab.page} type="button" className={page === tab.page ? "active" : ""} aria-pressed={page === tab.page} onClick={() => onNavigate(tab.page)}>
            {tab.label}
          </button>
        ))}
      </ResponsiveSectionTabs>
    </div>
  );
}
