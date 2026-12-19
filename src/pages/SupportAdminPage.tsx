import { LifeBuoy } from "lucide-react";
import CommentModeration from "../components/engagement/CommentModeration";
import BrandedSelect from "../components/BrandedSelect";
import { SUPPORT_TOOLS, SupportTool } from "../components/support/SupportDesk";
import { useRouteTab } from "../hooks/useRouteTab";
import "../components/support/support.css";

const SECTIONS = ["comments", ...SUPPORT_TOOLS.map((tool) => tool.value)] as const;
type Section = typeof SECTIONS[number];

/**
 * Support admin: a team wallet (listed in REGIONAL_CREATOR_WALLET_ADDRESSES) that helps the owner.
 * Duties: moderating comments; looking up a user's wallet, a market's state, Quick Rounds history, and points and
 * referrals (reading only); flagging markets, pre-checking proposals and escalating cases for the owner to decide.
 * The wallet may also browse Markets, view only: the site turns off every stake, trade and bet control for it
 * (utils/viewOnlyWallet.ts) and the server's stake check refuses it.
 * Anything added must stay limited to safe tasks (no contracts, funds, fees, settings or validator controls), and the
 * backend checks every permission itself.
 */
export default function SupportAdminPage() {
  const [section, setSection] = useRouteTab("support-admin-section", SECTIONS, "comments");
  return (
    <section className="page-section">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><LifeBuoy size={14} /> SUPPORT ADMIN</span>
          <h1>Support admin</h1>
        </div>
      </header>
      <div className="admin-section-nav admin-section-select">
        <label htmlFor="support-section-select">Tool</label>
        <BrandedSelect
          id="support-section-select"
          ariaLabel="Support tool"
          value={section}
          options={[{ value: "comments", label: "Moderate comments" }, ...SUPPORT_TOOLS.map((tool) => ({ value: tool.value, label: tool.label }))]}
          onChange={(value) => setSection(value as Section)}
        />
      </div>
      {section === "comments" ? <CommentModeration /> : <SupportTool tool={section} />}
    </section>
  );
}
