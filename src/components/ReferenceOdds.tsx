import "./MarketTabs.css";
import { useEffect, useState } from "react";
import { ExternalLink } from "lucide-react";
import { useAccount, useSignMessage } from "wagmi";
import { usePublicWalletRole } from "../data/queries";
import { getReferenceOdds, setReferenceOdds, type ReferenceOdds as Odds } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";

/**
 * "For reference: Polymarket 58%" under a market's own odds, when the owner has linked the same question there.
 * Display only: it never changes Asset Oracle's odds or result. The owner sees a box to set or remove the link.
 */
export default function ReferenceOdds({ proposalId, marketClosed }: { proposalId: string; marketClosed: boolean }) {
  const [odds, setOdds] = useState<Odds | null>(null);
  const { address } = useAccount();
  const role = usePublicWalletRole(address, Boolean(address));
  const { signMessageAsync } = useSignMessage();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    getReferenceOdds(proposalId).then((result) => { if (!cancelled) setOdds(result.reference); }).catch(() => { if (!cancelled) setOdds(null); });
    return () => { cancelled = true; };
  }, [proposalId]);

  async function save(url: string | null) {
    if (!address) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await setReferenceOdds(proposalId, url, address, (text) => signMessageAsync({ message: text }));
      setOdds(result.reference);
      setLink("");
      setMessage(result.message);
    } catch (error) {
      setMessage(friendlyError(error, "The reference odds could not be changed."));
    } finally {
      setBusy(false);
    }
  }

  const owner = Boolean(address && role.data?.isOwner);
  if (!odds && !owner) return null;
  return (
    <div className="reference-odds">
      {odds && (
        <p className="reference-odds-line">
          <span>For reference</span>
          <a href={odds.url} target="_blank" rel="noreferrer">{odds.source} {Math.round(odds.probabilityYes * 100)}% YES <ExternalLink size={13} aria-hidden="true" /></a>
        </p>
      )}
      {owner && !marketClosed && (
        <form className="reference-odds-admin" onSubmit={(event) => { event.preventDefault(); if (link.trim()) void save(link.trim()); }}>
          <label htmlFor={`reference-${proposalId}`}>Owner: same question on Polymarket</label>
          <div>
            <input id={`reference-${proposalId}`} type="url" inputMode="url" placeholder="https://polymarket.com/event/…" value={link} onChange={(event) => setLink(event.target.value)} />
            <button className="secondary-button" type="submit" disabled={busy || !link.trim()}>{odds ? "Change" : "Link"}</button>
            {odds && <button className="secondary-button" type="button" disabled={busy} onClick={() => void save(null)}>Remove</button>}
          </div>
          {message && <p className="wallet-message" role="status">{message}</p>}
        </form>
      )}
    </div>
  );
}
