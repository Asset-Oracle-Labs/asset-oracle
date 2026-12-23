import { useRef } from "react";
import { LifeBuoy } from "lucide-react";
import CommentModeration from "../components/engagement/CommentModeration";
import ResponsiveSectionTabs from "../components/ResponsiveSectionTabs";
import { SUPPORT_TOOLS, SupportTool } from "../components/support/SupportDesk";
import { useRouteTab } from "../hooks/useRouteTab";
import "../components/support/support.css";

const SECTIONS = ["comments", ...SUPPORT_TOOLS.map((tool) => tool.value)] as const;
type Section = typeof SECTIONS[number];

const SECTION_LABELS = {
  comments: "Moderate comments",
  ...Object.fromEntries(SUPPORT_TOOLS.map((tool) => [tool.value, tool.label])),
} as Record<Section, string>;

// Owner, 23 Dec 2026: the tools are grouped in two categories, each with its own row.
const CATEGORIES: { key: string; label: string; sections: Section[] }[] = [
  { key: "market", label: "Market", sections: ["wealth", "flag", "quick", "market", "proposals"] },
  { key: "users", label: "User support", sections: ["wallet", "points", "escalate", "comments"] },
];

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
  const category = CATEGORIES.find((item) => item.sections.includes(section)) ?? CATEGORIES[0];
  // The tool last opened in each category, so going back to a category returns to it.
  const lastInCategory = useRef(new Map<string, Section>());
  lastInCategory.current.set(category.key, section);
  return (
    <section className="page-section support-admin-page">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><LifeBuoy size={14} /> SUPPORT ADMIN</span>
          <h1>Support admin</h1>
        </div>
      </header>
      <ResponsiveSectionTabs as="nav" className="page-section-tabs admin-category-tabs" ariaLabel="Support category">
        {CATEGORIES.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={item.key === category.key}
            onClick={() => setSection(lastInCategory.current.get(item.key) ?? item.sections[0])}
          >
            {item.label}
          </button>
        ))}
      </ResponsiveSectionTabs>
      <ResponsiveSectionTabs as="div" className="page-section-tabs admin-subsection-tabs" ariaLabel={`${category.label} tools`}>
        {category.sections.map((item) => (
          <button key={item} type="button" aria-pressed={item === section} onClick={() => setSection(item)}>
            {SECTION_LABELS[item]}
          </button>
        ))}
      </ResponsiveSectionTabs>
      {section === "comments" ? <CommentModeration /> : <SupportTool tool={section} />}
    </section>
  );
}
