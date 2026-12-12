import { useCallback, useEffect, useState } from "react";
import {
  supportCloseCase, supportCloseFlag, supportListCases, supportListFlags,
  type SupportCase, type SupportMarketFlag,
} from "../../markets/marketApi";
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
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(async () => {
    if (!address) return;
    setError("");
    try {
      const [flagList, caseList] = await Promise.all([supportListFlags(address, signMessage), supportListCases(address, signMessage)]);
      setFlags(flagList.flags); setCases(caseList.cases);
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
      <p className="m4-note">What the Support admin sent you: {openFlags} open flag{openFlags === 1 ? "" : "s"} and {openCases} open case{openCases === 1 ? "" : "s"}. Their proposal pre-checks show on each proposal under Normal proposals. You decide every action.</p>
      <button className="secondary-button" type="button" onClick={() => void load()}>Refresh</button>
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <h3>Flagged markets</h3>
      <FlagList flags={flags} error="" onClose={(flag) => void close("flag", flag.id)} />
      <h3>Escalated cases</h3>
      <CaseList cases={cases} error="" onClose={(item) => void close("case", item.id)} />
    </section>
  );
}
