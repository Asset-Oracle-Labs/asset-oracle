import { useCallback, useEffect, useState } from "react";
import {
  supportCloseCase, supportCloseFlag, supportListCases, supportListFlags, supportListProposals,
  type SupportCase, type SupportMarketFlag, type SupportProposal,
} from "../../markets/marketApi";
import { useHasWalletSession } from "../../data/queries";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "../engagement/useWallet";
import { CaseList, FlagList } from "./SupportDesk";
import "./support.css";

const INBOX_TABS = ["flags", "cases", "proposals"] as const;
type InboxTab = typeof INBOX_TABS[number];
/** Items on one page of a Support inbox list. */
export const INBOX_PAGE_SIZE = 10;

/** The items on page `page` (counted from 1) of `items`, and how many pages there are (at least 1). */
export function pageOf<T>(items: T[], page: number, size = INBOX_PAGE_SIZE): { shown: T[]; page: number; pages: number } {
  const pages = Math.max(1, Math.ceil(items.length / size));
  const current = Math.min(Math.max(1, page), pages);
  return { shown: items.slice((current - 1) * size, current * size), page: current, pages };
}

function Pager({ page, pages, onChange }: { page: number; pages: number; onChange: (page: number) => void }) {
  if (pages <= 1) return null;
  return (
    <nav className="support-pager" aria-label="Pages">
      <button type="button" className="secondary-button" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button type="button" className="secondary-button" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}

/**
 * Owner only: what the Support admin prepared, on three tabs side by side (flagged markets, escalated cases, checked
 * proposals), each list in pages of 10 with open items first. Flags and cases close with "Mark done"; checked
 * proposals are approved or rejected under Normal proposals. Nothing here changes a market or moves money.
 */
export default function SupportInboxPanel() {
  const { address, signMessage } = useWalletSigner();
  const [flags, setFlags] = useState<SupportMarketFlag[] | null>(null);
  const [cases, setCases] = useState<SupportCase[] | null>(null);
  const [checked, setChecked] = useState<SupportProposal[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [tab, setTab] = useState<InboxTab>("flags");
  const [pages, setPages] = useState<Record<InboxTab, number>>({ flags: 1, cases: 1, proposals: 1 });
  const load = useCallback(async () => {
    if (!address) return;
    setError("");
    try {
      const [flagList, caseList, proposalList] = await Promise.all([
        supportListFlags(address, signMessage), supportListCases(address, signMessage), supportListProposals(address, signMessage),
      ]);
      setFlags(flagList.flags); setCases(caseList.cases);
      setChecked(proposalList.proposals.filter((proposal) => proposal.check));
    } catch (err) { setError(friendlyError(err, "Couldn't load the Support inbox.")); }
  }, [address, signMessage]);
  useEffect(() => { void load(); }, [load]);

  async function close(kind: "flag" | "case", id: string) {
    if (!address) return;
    const note = window.prompt("Optional note for the Support admin (what you did):") ?? undefined;
    setNotice(""); setError("");
    try {
      const result = kind === "flag" ? await supportCloseFlag(address, signMessage, id, note?.trim() || undefined) : await supportCloseCase(address, signMessage, id, note?.trim() || undefined);
      setNotice(result.message);
      await load();
    } catch (err) { setError(friendlyError(err, "Couldn't close this.")); }
  }

  // Open items first (the server sends them newest first, then recently closed ones).
  const openFirst = <T extends { status: string }>(items: T[] | null) => items
    ? [...items.filter((item) => item.status === "OPEN"), ...items.filter((item) => item.status !== "OPEN")]
    : null;
  const flagItems = openFirst(flags);
  const caseItems = openFirst(cases);
  const openFlags = flags?.filter((flag) => flag.status === "OPEN").length ?? 0;
  const openCases = cases?.filter((item) => item.status === "OPEN").length ?? 0;
  const counts: Record<InboxTab, number> = { flags: openFlags, cases: openCases, proposals: checked?.length ?? 0 };
  const labels: Record<InboxTab, string> = { flags: "Flagged markets", cases: "Escalated cases", proposals: "Checked proposals" };
  const setPage = (page: number) => setPages((current) => ({ ...current, [tab]: page }));

  const flagPage = pageOf(flagItems ?? [], pages.flags);
  const casePage = pageOf(caseItems ?? [], pages.cases);
  const proposalPage = pageOf(checked ?? [], pages.proposals);

  return (
    <section className="support-panel" aria-label="Support inbox">
      <h2>Support inbox</h2>
      <p className="m4-note">Everything the Support admin sends you lands here. You also get each one on Telegram. You decide every action.</p>
      <nav className="admin-section-nav support-inbox-tabs" aria-label="Support inbox lists">
        {INBOX_TABS.map((item) => (
          <button
            key={item}
            type="button"
            className={item === tab ? "primary-button" : "secondary-button"}
            aria-current={item === tab ? "page" : undefined}
            onClick={() => setTab(item)}
          >
            {labels[item]} ({counts[item]})
          </button>
        ))}
      </nav>
      <div className="support-actions">
        <button className="secondary-button" type="button" onClick={() => void load()}>Refresh</button>
      </div>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}

      {tab === "flags" && <>
        <p className="m4-note">{openFlags} open. Markets the Support admin flagged, with their note. Mark each one done when you've dealt with it.</p>
        <FlagList flags={flagItems && flagPage.shown} error="" onClose={(flag) => void close("flag", flag.id)} />
        <Pager page={flagPage.page} pages={flagPage.pages} onChange={setPage} />
      </>}

      {tab === "cases" && <>
        <p className="m4-note">{openCases} open. Users' problems the Support admin passed to you. Mark each one done when you've dealt with it.</p>
        <CaseList cases={caseItems && casePage.shown} error="" onClose={(item) => void close("case", item.id)} />
        <Pager page={casePage.page} pages={casePage.pages} onChange={setPage} />
      </>}

      {tab === "proposals" && <>
        <p className="m4-note">Proposals the Support admin checked. Approve or reject them under Normal proposals, where each one shows the same check.</p>
        {checked && checked.length === 0 && <p className="m4-note">No checked proposals are waiting.</p>}
        {proposalPage.shown.length > 0 && <ul className="support-list support-items">{proposalPage.shown.map((proposal) => (
          <li key={proposal.id}>
            <div className="moderation-meta">
              <span className="support-badge">{proposal.check!.verdict === "LOOKS_GOOD" ? "Looks good" : "Needs work"}</span>
              <span>{proposal.category}</span>
            </div>
            <p><strong>{proposal.question}</strong></p>
            {proposal.check!.note && <p>{proposal.check!.note}</p>}
          </li>
        ))}</ul>}
        <Pager page={proposalPage.page} pages={proposalPage.pages} onChange={setPage} />
      </>}
    </section>
  );
}

/**
 * Owner only, at the top of the Admin page: a line when the Support admin has sent something still open, with a button
 * that opens the Support inbox. Reads with the stored sign-in only, so opening the page never asks for a signature.
 */
export function SupportInboxNotice({ address, onOpen }: { address: string | undefined; onOpen: () => void }) {
  const { signMessage } = useWalletSigner();
  const hasSession = useHasWalletSession(address);
  const [counts, setCounts] = useState<{ flags: number; cases: number; checked: number } | null>(null);
  useEffect(() => {
    if (!address || !hasSession) { setCounts(null); return; }
    let live = true;
    void Promise.all([supportListFlags(address, signMessage), supportListCases(address, signMessage), supportListProposals(address, signMessage)])
      .then(([flagList, caseList, proposalList]) => {
        if (!live) return;
        setCounts({
          flags: flagList.flags.filter((flag) => flag.status === "OPEN").length,
          cases: caseList.cases.filter((item) => item.status === "OPEN").length,
          checked: proposalList.proposals.filter((proposal) => proposal.check).length,
        });
      })
      .catch(() => { if (live) setCounts(null); });
    return () => { live = false; };
  }, [address, hasSession, signMessage]);
  if (!counts || counts.flags + counts.cases + counts.checked === 0) return null;
  const parts = [
    counts.flags && `${counts.flags} flagged market${counts.flags === 1 ? "" : "s"}`,
    counts.cases && `${counts.cases} case${counts.cases === 1 ? "" : "s"}`,
    counts.checked && `${counts.checked} checked proposal${counts.checked === 1 ? "" : "s"}`,
  ].filter(Boolean).join(", ");
  return (
    <div className="validator-access-card support-inbox-notice" role="status">
      <span>Support inbox</span>
      <strong>The Support admin sent you {parts}.</strong>
      <button type="button" className="primary-button" onClick={onOpen}>Open Support inbox</button>
    </div>
  );
}
