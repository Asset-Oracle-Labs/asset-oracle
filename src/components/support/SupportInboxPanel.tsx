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

/**
 * Owner only: what the Support admin prepared. Flagged markets and escalated cases, each closed with "Mark done".
 * Proposal pre-checks show on each proposal under Normal proposals. Nothing here changes a market or moves money.
 */
export default function SupportInboxPanel() {
  const { address, signMessage } = useWalletSigner();
  const [flags, setFlags] = useState<SupportMarketFlag[] | null>(null);
  const [cases, setCases] = useState<SupportCase[] | null>(null);
  const [checked, setChecked] = useState<SupportProposal[] | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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

  const openFlags = flags?.filter((flag) => flag.status === "OPEN").length ?? 0;
  const openCases = cases?.filter((item) => item.status === "OPEN").length ?? 0;
  return (
    <section className="support-panel" aria-label="Support inbox">
      <h2>Support inbox</h2>
      <p className="m4-note">Everything the Support admin sends you lands here: {openFlags} open flag{openFlags === 1 ? "" : "s"}, {openCases} open case{openCases === 1 ? "" : "s"} and {checked?.length ?? 0} checked proposal{checked?.length === 1 ? "" : "s"}. You also get each one on Telegram. You decide every action.</p>
      <button className="secondary-button" type="button" onClick={() => void load()}>Refresh</button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <h3>Flagged markets</h3>
      <FlagList flags={flags} error="" onClose={(flag) => void close("flag", flag.id)} />
      <h3>Escalated cases</h3>
      <CaseList cases={cases} error="" onClose={(item) => void close("case", item.id)} />
      <h3>Proposals they checked</h3>
      <p className="m4-note">Approve or reject these under Normal proposals, where each one shows the same check.</p>
      {checked && checked.length === 0 && <p className="m4-note">No checked proposals are waiting.</p>}
      {checked && checked.length > 0 && <ul className="support-list support-items">{checked.map((proposal) => (
        <li key={proposal.id}>
          <div className="moderation-meta">
            <span className="support-badge">{proposal.check!.verdict === "LOOKS_GOOD" ? "Looks good" : "Needs work"}</span>
            <span>{proposal.category}</span>
          </div>
          <p><strong>{proposal.question}</strong></p>
          {proposal.check!.note && <p>{proposal.check!.note}</p>}
        </li>
      ))}</ul>}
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
