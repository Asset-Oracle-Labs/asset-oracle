import BrandedSelect from "../BrandedSelect";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  getSupportAccess, supportFlagMarket, supportListCases, supportListFlags,
  supportListProposals, supportLookupMarket, supportLookupPoints, supportLookupQuickRounds, supportLookupWallet, supportOpenCase,
  supportPrecheckProposal, supportListWealthLines, supportSaveWealthLines,
  type SupportAccess, type SupportWealthWeek, type SupportCase, type SupportFlagReason, type SupportMarketFlag,
  type SupportMarketLookup, type SupportPointsLookup, type SupportProposal, type SupportQuickLookup, type SupportVerdict, type SupportWalletLookup,
} from "../../markets/marketApi";
import { filledCount, wealthGroups } from "./wealthGroups";
import { serverMessageOrFriendly as friendlyError } from "../../utils/friendlyError";
import { useWalletSigner } from "../engagement/useWallet";
import "./support.css";

/**
 * Support Admin tools (owner's request, 12 Dec 2026). Lookups only read; the rest prepares things for the owner,
 * who decides. The server checks the Support admin wallet on every call.
 */

type Signer = (message: string) => Promise<string>;
type ToolProps = { address: string; signMessage: Signer; access: SupportAccess };

const short = (wallet: string) => `${wallet.slice(0, 6)}…${wallet.slice(-4)}`;
const when = (value: string) => new Date(value).toLocaleString();
const WALLET = /^0x[0-9a-fA-F]{40}$/;
const MARKET = /^[1-9][0-9]{0,18}$/;
const REASON_LABELS: Record<SupportFlagReason, string> = {
  BAD_SOURCE: "Bad source", UNCLEAR_QUESTION: "Unclear question", WRONG_DATE: "Wrong date or time", WRONG_RESULT: "Result looks wrong", OTHER: "Other",
};

function useRun<T>() {
  const [result, setResult] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const run = useCallback(async (work: () => Promise<T>, fallback: string) => {
    setBusy(true); setError("");
    try { setResult(await work()); } catch (err) { setResult(null); setError(friendlyError(err, fallback)); } finally { setBusy(false); }
  }, []);
  return { result, error, busy, run, setResult, setError };
}

function ChainPicker({ access, value, onChange }: { access: SupportAccess; value: number | undefined; onChange: (chainId: number | undefined) => void }) {
  if (access.chains.length <= 1) return null;
  return (
    <div className="support-field">
      <span>Chain</span>
      <BrandedSelect
        ariaLabel="Chain"
        value={value === undefined ? "" : String(value)}
        options={access.chains.map((chain) => ({ value: chain.default ? "" : String(chain.chainId), label: chain.name }))}
        onChange={(next) => onChange(next ? Number(next) : undefined)}
      />
    </div>
  );
}

function Panel({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section className="support-panel" aria-label={title}>
      <h2>{title}</h2>
      <p className="m4-note">{note}</p>
      {children}
    </section>
  );
}

const ErrorLine = ({ text }: { text: string }) => text ? <p role="alert" className="support-error">{text}</p> : null;

// ---------------------------------------------------------------- 3. wallet

export function WalletLookup({ address, signMessage, access }: ToolProps) {
  const [wallet, setWallet] = useState("");
  const [chainId, setChainId] = useState<number | undefined>();
  const lookup = useRun<SupportWalletLookup>();
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!WALLET.test(wallet.trim())) { lookup.setError("Enter a full 0x wallet address."); return; }
    void lookup.run(() => supportLookupWallet(address, signMessage, wallet.trim(), chainId), "Couldn't read this wallet.");
  }
  const data = lookup.result;
  return (
    <Panel title="Look up a wallet" note="A user's stakes, wins, claims and refunds, to answer “where is my money?”. Reading only.">
      <form className="support-form" onSubmit={submit}>
        <label className="support-field"><span>User's wallet</span><input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="0x…" spellCheck={false} /></label>
        <ChainPicker access={access} value={chainId} onChange={setChainId} />
        <button className="primary-button" type="submit" disabled={lookup.busy}>{lookup.busy ? "Looking…" : "Look up"}</button>
      </form>
      <ErrorLine text={lookup.error} />
      {data && <>
        <p className="m4-note">{data.chainName}: {data.count} market{data.count === 1 ? "" : "s"} with a stake.{data.note ? ` ${data.note}` : ""}</p>
        {data.positions.length > 0 && (
          <div className="support-table-wrap"><table className="support-table">
            <thead><tr><th>Market</th><th>YES</th><th>NO</th><th>Status</th><th>Result</th><th>Paid out?</th></tr></thead>
            <tbody>{data.positions.map((position) => (
              <tr key={position.marketId}>
                <td><a href={position.url} target="_blank" rel="noreferrer">#{position.marketId}</a> {position.question}</td>
                <td>{position.yes} {data.token}</td><td>{position.no} {data.token}</td><td>{position.status}</td><td>{position.result}</td>
                <td>{position.claimed ? "Yes, taken" : position.canClaimOrRefund ? "Not yet: can be claimed on the market page" : "Nothing owed yet"}</td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {data.history && data.history.length > 0 && <>
          <h3>Recent activity</h3>
          <ul className="support-list">{data.history.map((item) => (
            <li key={`${item.txHash}-${item.kind}-${item.marketId}`}>{when(item.at)} · {item.kind === "Staked" ? "Predicted on" : item.kind === "Claimed" ? "Paid winnings for" : "Refunded for"} #{item.marketId}</li>
          ))}</ul>
        </>}
        {data.historyNote && <p className="m4-note">{data.historyNote}</p>}
      </>}
    </Panel>
  );
}

// ---------------------------------------------------------------- 4. market

export function MarketLookup({ address, signMessage, access }: ToolProps) {
  const [marketId, setMarketId] = useState("");
  const [chainId, setChainId] = useState<number | undefined>();
  const lookup = useRun<SupportMarketLookup>();
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!MARKET.test(marketId.trim())) { lookup.setError("Enter the market's number, such as 42."); return; }
    void lookup.run(() => supportLookupMarket(address, signMessage, marketId.trim(), chainId), "Couldn't read this market.");
  }
  const data = lookup.result;
  return (
    <Panel title="Explain a market's state" note="Open, waiting on validators, disputed, refunded or cancelled, and why.">
      <form className="support-form" onSubmit={submit}>
        <label className="support-field"><span>Market number</span><input value={marketId} onChange={(e) => setMarketId(e.target.value)} placeholder="42" inputMode="numeric" /></label>
        <ChainPicker access={access} value={chainId} onChange={setChainId} />
        <button className="primary-button" type="submit" disabled={lookup.busy}>{lookup.busy ? "Looking…" : "Explain"}</button>
      </form>
      <ErrorLine text={lookup.error} />
      {data && (
        <div className="support-card">
          <p><strong>#{data.marketId} · {data.chainName}</strong> {data.question}</p>
          <p><span className="support-badge">{data.state.replaceAll("_", " ")}</span> {data.summary}</p>
          <p><strong>What the user can do:</strong> {data.userCan}</p>
          <p className="m4-note">Closes {when(data.closesAt)}{data.resolvedAt ? ` · result in ${when(data.resolvedAt)}` : ""}{data.evidenceSource ? ` · source: ${data.evidenceSource}` : ""}</p>
          {data.flags.length > 0 && <p className="m4-note">Flags on this market: {data.flags.map((flag) => `${REASON_LABELS[flag.reason]} (${flag.status === "OPEN" ? "open" : "closed"})`).join(", ")}</p>}
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- 5. Quick Rounds

export function QuickRoundsLookup({ address, signMessage }: ToolProps) {
  const [wallet, setWallet] = useState("");
  const lookup = useRun<SupportQuickLookup>();
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!WALLET.test(wallet.trim())) { lookup.setError("Enter a full 0x wallet address."); return; }
    void lookup.run(() => supportLookupQuickRounds(address, signMessage, wallet.trim()), "Couldn't read Quick Rounds.");
  }
  const data = lookup.result;
  return (
    <Panel title="Quick Rounds history" note="A user's newest bets (up to 30), each round's result, and whether the payout or refund was taken.">
      <form className="support-form" onSubmit={submit}>
        <label className="support-field"><span>User's wallet</span><input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="0x…" spellCheck={false} /></label>
        <button className="primary-button" type="submit" disabled={lookup.busy}>{lookup.busy ? "Looking…" : "Look up"}</button>
      </form>
      <ErrorLine text={lookup.error} />
      {data?.note && <p className="m4-note">{data.note}</p>}
      {data && data.bets.length > 0 && (
        <div className="support-table-wrap"><table className="support-table">
          <thead><tr><th>Round</th><th>Asset</th><th>Side</th><th>Stake</th><th>Result</th><th>What it means</th></tr></thead>
          <tbody>{data.bets.map((bet) => (
            <tr key={`${bet.asset}-${bet.round}-${bet.side}`}>
              <td>{when(bet.roundStartsAt)}</td><td>{bet.asset}</td><td>{bet.side}</td><td>{bet.amount ?? "?"} {data.token}</td>
              <td>{bet.state.replaceAll("_", " ")}</td><td>{bet.note}{bet.claimable ? ` (${bet.claimable} ${data.token})` : ""}</td>
            </tr>
          ))}</tbody>
        </table></div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- 6. points and referrals

export function PointsLookup({ address, signMessage }: ToolProps) {
  const [wallet, setWallet] = useState("");
  const lookup = useRun<SupportPointsLookup>();
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!WALLET.test(wallet.trim())) { lookup.setError("Enter a full 0x wallet address."); return; }
    void lookup.run(() => supportLookupPoints(address, signMessage, wallet.trim()), "Couldn't read points.");
  }
  const data = lookup.result;
  return (
    <Panel title="Points and referrals" note="A user's points, referral link and who referred them, when they say points are missing. Only the owner can adjust points.">
      <form className="support-form" onSubmit={submit}>
        <label className="support-field"><span>User's wallet</span><input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="0x…" spellCheck={false} /></label>
        <button className="primary-button" type="submit" disabled={lookup.busy}>{lookup.busy ? "Looking…" : "Look up"}</button>
      </form>
      <ErrorLine text={lookup.error} />
      {data && (
        <div className="support-card">
          {data.points.teamWallet
            ? <p>This is a team wallet, so it never earns points.</p>
            : <p><strong>{data.points.allTime.toLocaleString()} points</strong> all time · {data.points.seasonPoints.toLocaleString()} this season ({data.points.season}){data.points.tier ? ` · tier ${data.points.tier}` : ""}. At most {data.points.dailyCap} a day.</p>}
          {Object.keys(data.points.byType).length > 0 && <p className="m4-note">By activity: {Object.entries(data.points.byType).map(([kind, points]) => `${kind.replaceAll("_", " ").toLowerCase()} ${points}`).join(", ")}</p>}
          <p><strong>Referral link:</strong> {data.referralLink.link ?? data.referralLink.reason ?? "None yet."}</p>
          <p><strong>Referred by:</strong> {data.referredBy ? `${short(data.referredBy.referrer)} · ${data.referredBy.status.replaceAll("_", " ").toLowerCase()}${data.referredBy.status === "PENDING_PREDICTION" ? " (counts once this wallet's first prediction is made; points come when it settles)" : ""}` : "nobody"}</p>
          <p><strong>Their referrals:</strong> {data.referrals.QUALIFIED ?? 0} counted, {data.referrals.PENDING_PREDICTION ?? 0} waiting for a first prediction, {data.referrals.FLAGGED ?? 0} held for the owner's review</p>
        </div>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- 7. flag a market

export function FlagMarket({ address, signMessage, access }: ToolProps) {
  const [marketId, setMarketId] = useState("");
  const [chainId, setChainId] = useState<number | undefined>();
  const [reason, setReason] = useState<SupportFlagReason>("BAD_SOURCE");
  const [note, setNote] = useState("");
  const [notice, setNotice] = useState("");
  const send = useRun<SupportMarketFlag>();
  const list = useRun<SupportMarketFlag[]>();
  const load = useCallback(() => list.run(async () => (await supportListFlags(address, signMessage)).flags, "Couldn't load flags."), [address, signMessage, list.run]);
  useEffect(() => { void load(); }, [load]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setNotice("");
    if (!MARKET.test(marketId.trim())) { send.setError("Enter the market's number, such as 42."); return; }
    if (note.trim().length < 10) { send.setError("Write a note of at least 10 characters for the owner."); return; }
    await send.run(async () => {
      const result = await supportFlagMarket(address, signMessage, { marketId: marketId.trim(), chainId, reason, note: note.trim() });
      setNotice(result.message); setNote(""); setMarketId(""); void load();
      return result.flag;
    }, "Couldn't flag this market.");
  }
  return (
    <Panel title="Flag a market" note="Mark a market with a bad source or an unclear question, with a note for the owner. The owner decides what to do.">
      <form className="support-form" onSubmit={(event) => void submit(event)}>
        <label className="support-field"><span>Market number</span><input value={marketId} onChange={(e) => setMarketId(e.target.value)} placeholder="42" inputMode="numeric" /></label>
        <ChainPicker access={access} value={chainId} onChange={setChainId} />
        <div className="support-field"><span>Reason</span>
          <BrandedSelect
            ariaLabel="Reason"
            value={reason}
            options={access.flagReasons.map((item) => ({ value: item, label: REASON_LABELS[item] }))}
            onChange={(next) => setReason(next as SupportFlagReason)}
          />
        </div>
        <label className="support-field support-wide"><span>Note for the owner</span><textarea value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} rows={3} /></label>
        <button className="primary-button" type="submit" disabled={send.busy}>{send.busy ? "Sending…" : "Flag it"}</button>
      </form>
      <ErrorLine text={send.error} />
      {notice && <p role="status">{notice}</p>}
      <FlagList flags={list.result} error={list.error} />
    </Panel>
  );
}

export function FlagList({ flags, error, onClose }: { flags: SupportMarketFlag[] | null; error: string; onClose?: (flag: SupportMarketFlag) => void }) {
  return <>
    <ErrorLine text={error} />
    {flags && flags.length === 0 && <p className="m4-note">No flags yet.</p>}
    {flags && flags.length > 0 && <ul className="support-list support-items">{flags.map((flag) => (
      <li key={flag.id} className={flag.status === "DONE" ? "done" : ""}>
        <div className="moderation-meta"><span>#{flag.marketId} · chain {flag.chainId}</span><span>{REASON_LABELS[flag.reason]}</span><span>{short(flag.flaggedBy)} · {when(flag.createdAt)}</span><span>{flag.status === "OPEN" ? "Open" : `Closed${flag.ownerNote ? `: ${flag.ownerNote}` : ""}`}</span></div>
        {flag.question && <p>{flag.question}</p>}
        <p>{flag.note}</p>
        {onClose && flag.status === "OPEN" && <button className="secondary-button" type="button" onClick={() => onClose(flag)}>Mark done</button>}
      </li>
    ))}</ul>}
  </>;
}

// ---------------------------------------------------------------- 8. pre-check proposals

export function PrecheckProposals({ address, signMessage }: ToolProps) {
  const list = useRun<SupportProposal[]>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState("");
  const [notice, setNotice] = useState("");
  const load = useCallback(() => list.run(async () => (await supportListProposals(address, signMessage)).proposals, "Couldn't load proposals."), [address, signMessage, list.run]);
  useEffect(() => { void load(); }, [load]);
  async function check(id: string, verdict: SupportVerdict) {
    const note = (drafts[id] ?? "").trim();
    if (note.length < 10) { list.setError("Write a note of at least 10 characters, so the owner knows why."); return; }
    setBusyId(id); setNotice(""); list.setError("");
    try { setNotice((await supportPrecheckProposal(address, signMessage, id, verdict, note)).message); await load(); }
    catch (err) { list.setError(friendlyError(err, "Couldn't save the pre-check.")); }
    finally { setBusyId(""); }
  }
  return (
    <Panel title="Pre-check proposals" note="Read each user proposal waiting for the owner. “Looks good” passes it to the owner; “Needs work” leaves your note for them. Only the owner approves or rejects.">
      <button className="secondary-button" type="button" onClick={() => void load()} disabled={list.busy}>{list.busy ? "Loading…" : "Refresh"}</button>
      <ErrorLine text={list.error} />
      {notice && <p role="status">{notice}</p>}
      {list.result && list.result.length === 0 && <p className="m4-note">No proposals are waiting.</p>}
      <ul className="support-list support-items">{list.result?.map((proposal) => (
        <li key={proposal.id}>
          <div className="moderation-meta"><span>{proposal.category}</span><span>closes {when(proposal.closesAt)}</span>{proposal.proposer && <span>by {short(proposal.proposer)}</span>}
            {proposal.check && <span className="support-badge">{proposal.check.verdict === "LOOKS_GOOD" ? "Looks good" : "Needs work"} · {short(proposal.check.checkedBy)}</span>}</div>
          <p><strong>{proposal.question}</strong></p>
          <p>{proposal.description}</p>
          {proposal.check && <p className="m4-note">Last note: {proposal.check.note}</p>}
          <textarea value={drafts[proposal.id] ?? ""} onChange={(e) => setDrafts({ ...drafts, [proposal.id]: e.target.value })} maxLength={500} rows={2} placeholder="Your note for the owner: is the source official, the question clear, the dates right?" />
          <div className="support-actions">
            <button className="primary-button" type="button" disabled={!!busyId} onClick={() => void check(proposal.id, "LOOKS_GOOD")}>{busyId === proposal.id ? "Saving…" : "Looks good"}</button>
            <button className="secondary-button" type="button" disabled={!!busyId} onClick={() => void check(proposal.id, "NEEDS_WORK")}>Needs work</button>
          </div>
        </li>
      ))}</ul>
    </Panel>
  );
}

// ---------------------------------------------------------------- 10. escalate

export function EscalateCase({ address, signMessage, access }: ToolProps) {
  const [wallet, setWallet] = useState("");
  const [marketId, setMarketId] = useState("");
  const [chainId, setChainId] = useState<number | undefined>();
  const [summary, setSummary] = useState("");
  const [notice, setNotice] = useState("");
  const send = useRun<SupportCase>();
  const list = useRun<SupportCase[]>();
  const load = useCallback(() => list.run(async () => (await supportListCases(address, signMessage)).cases, "Couldn't load cases."), [address, signMessage, list.run]);
  useEffect(() => { void load(); }, [load]);
  async function submit(event: FormEvent) {
    event.preventDefault();
    setNotice("");
    if (!WALLET.test(wallet.trim())) { send.setError("Enter the user's full 0x wallet address."); return; }
    if (marketId.trim() && !MARKET.test(marketId.trim())) { send.setError("The market number should look like 42, or leave it empty."); return; }
    if (summary.trim().length < 10) { send.setError("Describe the problem in at least 10 characters."); return; }
    await send.run(async () => {
      const result = await supportOpenCase(address, signMessage, { wallet: wallet.trim(), summary: summary.trim(), ...(marketId.trim() ? { marketId: marketId.trim(), chainId } : {}) });
      setNotice(result.message); setSummary(""); setMarketId(""); setWallet(""); void load();
      return result.case;
    }, "Couldn't send this to the owner.");
  }
  return (
    <Panel title="Escalate a case" note="Send the owner a user's problem with the wallet and market attached. Never ask a user for a private key or recovery phrase.">
      <form className="support-form" onSubmit={(event) => void submit(event)}>
        <label className="support-field"><span>User's wallet</span><input value={wallet} onChange={(e) => setWallet(e.target.value)} placeholder="0x…" spellCheck={false} /></label>
        <label className="support-field"><span>Market number (optional)</span><input value={marketId} onChange={(e) => setMarketId(e.target.value)} placeholder="42" inputMode="numeric" /></label>
        <ChainPicker access={access} value={chainId} onChange={setChainId} />
        <label className="support-field support-wide"><span>What's wrong</span><textarea value={summary} onChange={(e) => setSummary(e.target.value)} maxLength={1000} rows={4} /></label>
        <button className="primary-button" type="submit" disabled={send.busy}>{send.busy ? "Sending…" : "Send to the owner"}</button>
      </form>
      <ErrorLine text={send.error} />
      {notice && <p role="status">{notice}</p>}
      <CaseList cases={list.result} error={list.error} />
    </Panel>
  );
}

export function CaseList({ cases, error, onClose }: { cases: SupportCase[] | null; error: string; onClose?: (item: SupportCase) => void }) {
  return <>
    <ErrorLine text={error} />
    {cases && cases.length === 0 && <p className="m4-note">No cases yet.</p>}
    {cases && cases.length > 0 && <ul className="support-list support-items">{cases.map((item) => (
      <li key={item.id} className={item.status === "DONE" ? "done" : ""}>
        <div className="moderation-meta"><span>User {item.userWallet}</span>{item.marketId && <span>#{item.marketId} · chain {item.chainId}</span>}<span>{short(item.openedBy)} · {when(item.createdAt)}</span><span>{item.status === "OPEN" ? "Open" : `Closed${item.ownerNote ? `: ${item.ownerNote}` : ""}`}</span></div>
        <p>{item.summary}</p>
        {onClose && item.status === "OPEN" && <button className="secondary-button" type="button" onClick={() => onClose(item)}>Mark done</button>}
      </li>
    ))}</ul>}
  </>;
}

// ---------------------------------------------------------------- 11. Wealth lines

/**
 * RWA > Wealth (owner, 22 Dec 2026): each week the Support admin sets every person's line from Forbes Real-Time
 * Billionaires. The markets open on Monday morning (Lagos) and validators settle them on Friday night.
 */
export function WealthLines({ address, signMessage }: ToolProps) {
  const week = useRun<SupportWealthWeek>();
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const load = useCallback(() => week.run(async () => {
    const data = await supportListWealthLines(address, signMessage);
    setDrafts(Object.fromEntries(data.lines.map((line) => [line.personKey, line.lineBillions === null ? "" : String(line.lineBillions)])));
    return data;
  }, "Couldn't load this week's lines."), [address, signMessage, week.run]);
  useEffect(() => { void load(); }, [load]);
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!week.result || week.result.locked || saving) return;
    setNotice(""); week.setError("");
    const bad = week.result.lines.find((line) => (drafts[line.personKey] ?? "").trim() !== "" && !/^\d{1,4}(\.\d{1,2})?$/.test((drafts[line.personKey] ?? "").trim()));
    if (bad) { week.setError(`${bad.name}'s line should be a number of billions, such as 28.6.`); return; }
    setSaving(true);
    try {
      const saved = await supportSaveWealthLines(address, signMessage, week.result.week,
        week.result.lines.map((line) => ({ personKey: line.personKey, lineBillions: (drafts[line.personKey] ?? "").trim() || null })));
      week.setResult(saved);
      setNotice(saved.message);
    } catch (err) { week.setError(friendlyError(err, "Couldn't save the lines.")); }
    finally { setSaving(false); }
  }
  const data = week.result;
  const locked = Boolean(data?.locked);
  return (
    <Panel title="Wealth lines" note="Each week, set every person's line in billions of US dollars, read from each person's Forbes profile (the Forbes link by their name). The markets ask whether each person will be worth more than the line on Friday night, after the US market closes. A person left blank gets no market that week.">
      <ErrorLine text={week.error} />
      {notice && <p role="status">{notice}</p>}
      {data && <form className="support-form" onSubmit={(event) => void save(event)}>
        <p className="m4-note support-wide">For the week starting Monday {data.week}. <a href={data.forbesUrl} target="_blank" rel="noopener noreferrer">Open Forbes Real-Time Billionaires</a></p>
        {wealthGroups(data.lines).map(({ group, lines }) => (
          <fieldset key={group} className="support-wealth-group">
            <legend>{group} <span className="support-wealth-count">{filledCount(lines, drafts)} of {lines.length} set</span></legend>
            {lines.map((line) => (
              <label key={line.personKey} className="support-field">
                <span>
                  {line.name} ($ billion)
                  {line.forbesUrl && <> · <a href={line.forbesUrl} target="_blank" rel="noopener noreferrer" aria-label={`${line.name} on Forbes`}>Forbes</a></>}
                </span>
                <input value={drafts[line.personKey] ?? ""} onChange={(e) => setDrafts({ ...drafts, [line.personKey]: e.target.value })} inputMode="decimal" placeholder="No market" readOnly={locked} aria-readonly={locked} />
              </label>
            ))}
          </fieldset>
        ))}
        <p className="m4-note support-wide">{filledCount(data.lines, drafts)} of {data.lines.length} people have a line. The rest get no market this week.</p>
        {locked && <p className="support-wealth-saved" role="status">Lines saved for the week starting Monday {data.week}. Save opens again once that week's markets are made on Monday.</p>}
        <button className="primary-button" type="submit" disabled={saving || locked}>{saving ? "Saving…" : locked ? "Saved" : "Save lines"}</button>
      </form>}
      {week.busy && !data && <p className="m4-note">Loading…</p>}
    </Panel>
  );
}

// ---------------------------------------------------------------- the page's switcher

export const SUPPORT_TOOLS = [
  { value: "wallet", label: "Look up a wallet", Tool: WalletLookup },
  { value: "market", label: "Explain a market", Tool: MarketLookup },
  { value: "quick", label: "Quick Rounds history", Tool: QuickRoundsLookup },
  { value: "points", label: "Points and referrals", Tool: PointsLookup },
  { value: "flag", label: "Flag a market", Tool: FlagMarket },
  { value: "proposals", label: "Pre-check proposals", Tool: PrecheckProposals },
  { value: "escalate", label: "Escalate a case", Tool: EscalateCase },
  { value: "wealth", label: "Wealth lines", Tool: WealthLines },
] as const;

/** Loads the wallet's access once (this also signs the wallet in), then shows the chosen tool. */
export function SupportTool({ tool }: { tool: typeof SUPPORT_TOOLS[number]["value"] }) {
  const { address, signMessage } = useWalletSigner();
  const [access, setAccess] = useState<SupportAccess | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    if (!address) return;
    setError("");
    try { setAccess(await getSupportAccess(address, signMessage)); } catch (err) { setError(friendlyError(err, "Couldn't open the Support tools.")); }
  }, [address, signMessage]);
  useEffect(() => { void load(); }, [load]);
  if (!address) return <p className="m4-note">Connect the Support admin wallet.</p>;
  if (error) return <p role="alert">{error} <button type="button" className="text-action" onClick={() => void load()}>Retry</button></p>;
  if (!access) return <p className="m4-note">Checking your wallet…</p>;
  const Tool = SUPPORT_TOOLS.find((item) => item.value === tool)?.Tool ?? WalletLookup;
  return <Tool address={address} signMessage={signMessage} access={access} />;
}
