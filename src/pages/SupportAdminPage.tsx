import { LifeBuoy } from "lucide-react";
import CommentModeration from "../components/engagement/CommentModeration";

/**
 * Support admin: a team wallet (listed in REGIONAL_CREATOR_WALLET_ADDRESSES) that helps the owner.
 * Duties (Milestone 5): moderating market comments. Anything added must stay limited to safe tasks
 * (no contracts, funds, settings or validator controls), and the backend checks every permission itself.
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
      <CommentModeration />
    </section>
  );
}
