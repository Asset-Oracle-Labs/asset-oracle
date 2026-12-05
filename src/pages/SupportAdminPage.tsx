import { LifeBuoy } from "lucide-react";

/**
 * Support admin: a team wallet (listed in REGIONAL_CREATOR_WALLET_ADDRESSES) that will help the owner.
 * No duties yet: the owner decides what to add here. Anything added must stay limited to safe tasks
 * (no contracts, funds, settings or validator controls), and the backend must check every permission itself.
 */
export default function SupportAdminPage() {
  return (
    <section className="page-section">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><LifeBuoy size={14} /> SUPPORT ADMIN</span>
          <h1>Support admin</h1>
        </div>
      </header>
      <div className="empty-state">
        <h3>No tasks yet</h3>
        <p>The owner hasn't given this wallet any tasks. They'll appear here when added.</p>
      </div>
    </section>
  );
}
