import { useEffect, useMemo, useState } from "react";
import { formatUnits, parseUnits, type Address } from "viem";
import { useAccount, useChainId, usePublicClient, useReadContracts, useWriteContract } from "wagmi";
import { CONFIGURED_CHAIN_ID, EXPLORER_URL, FEE_TOKEN_ADDRESS, feeTokenAbi, feeTokenDecimals } from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { friendlyError } from "../utils/friendlyError";
import "./QuickRoundsPanel.css";

/**
 * Quick Rounds: 5-minute "will Bitcoin go up or down?" rounds (QuickRounds contract). A round is named by its lock time
 * T: betting from T-5 min to T, live from T to T+5 min. The bot records the BTC price at every 5-minute boundary.
 */
const ROUND = 300;
const PAST_ROUNDS = 6;
/** The Bitcoin mark (public domain), drawn in a 48×48 box. */
const BTC_PATH = "M31.2 21.1c.4-2.8-1.7-4.3-4.6-5.3l.9-3.8-2.3-.6-.9 3.7-1.9-.4.9-3.7-2.3-.6-.9 3.8-1.5-.4-3.2-.8-.6 2.5s1.7.4 1.7.4c.9.2 1.1.8 1 1.3l-2.6 10.4c-.1.3-.4.8-1.1.6 0 0-1.7-.4-1.7-.4l-1.1 2.6 3 .8 1.7.4-.9 3.8 2.3.6.9-3.8 1.9.5-.9 3.7 2.3.6.9-3.8c3.9.7 6.9.4 8.1-3.1 1-2.9 0-4.5-2.1-5.6 1.5-.3 2.7-1.4 3-3.4zm-5.3 7.4c-.7 2.9-5.6 1.3-7.2.9l1.3-5.1c1.6.4 6.7 1.2 5.9 4.2zm.7-7.5c-.7 2.6-4.7 1.3-6 1l1.1-4.6c1.3.3 5.5.9 4.9 3.6z";

const quickAbi = [
  { type: "function", name: "getRound", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }], outputs: [
    { name: "upPool", type: "uint256" }, { name: "downPool", type: "uint256" }, { name: "roundFeeBps", type: "uint256" },
    { name: "startPrice", type: "uint256" }, { name: "startSource", type: "uint8" }, { name: "endPrice", type: "uint256" },
    { name: "endSource", type: "uint8" }, { name: "state", type: "uint8" },
  ] },
  { type: "function", name: "positionOf", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }, { name: "account", type: "address" }],
    outputs: [{ name: "amount", type: "uint256" }, { name: "up", type: "bool" }, { name: "claimed", type: "bool" }] },
  { type: "function", name: "claimableOf", stateMutability: "view", inputs: [{ name: "round", type: "uint64" }, { name: "account", type: "address" }],
    outputs: [{ name: "payout", type: "uint256" }, { name: "fee", type: "uint256" }, { name: "refund", type: "bool" }] },
  { type: "function", name: "bet", stateMutability: "nonpayable", inputs: [{ name: "round", type: "uint64" }, { name: "up", type: "bool" }, { name: "amount", type: "uint256" }], outputs: [] },
  { type: "function", name: "claim", stateMutability: "nonpayable", inputs: [{ name: "rounds", type: "uint64[]" }], outputs: [] },
] as const;

type RoundView = { upPool: bigint; downPool: bigint; startPrice: bigint; startSource: number; endPrice: bigint; endSource: number; state: number };

const usd = (price: bigint) => price === 0n ? "—" : `$${(Number(price) / 1e8).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const clock = (seconds: number) => new Date(seconds * 1000).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const sourceName = (source: number) => source === 1 ? "Coinbase" : source === 2 ? "Binance" : "";
function countdown(seconds: number): string {
  const s = Math.max(0, seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function QuickRoundsPanel() {
  const contract = NETWORK.quickRoundsAddress as Address;
  const decimals = feeTokenDecimals();
  const symbol = NETWORK.feeToken.symbol;
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const onChain = isConnected && chainId === CONFIGURED_CHAIN_ID;
  const publicClient = usePublicClient({ chainId: CONFIGURED_CHAIN_ID });
  const { writeContractAsync } = useWriteContract();

  const [now, setNow] = useState(() => Math.floor(Date.now() / 1000));
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Math.floor(Date.now() / 1000)), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const betting = Math.floor(now / ROUND) * ROUND + ROUND; // lock time of the round taking bets
  const live = betting - ROUND;
  const past = useMemo(() => Array.from({ length: PAST_ROUNDS }, (_, i) => live - ROUND * (i + 1)), [live]);
  const rounds = useMemo(() => [betting, live, ...past], [betting, live, past]);

  const roundReads = useReadContracts({
    contracts: rounds.map((round) => ({ address: contract, abi: quickAbi, functionName: "getRound" as const, args: [BigInt(round)], chainId: CONFIGURED_CHAIN_ID })),
    query: { refetchInterval: 10_000 },
  });
  const mineReads = useReadContracts({
    contracts: address ? rounds.flatMap((round) => [
      { address: contract, abi: quickAbi, functionName: "positionOf" as const, args: [BigInt(round), address], chainId: CONFIGURED_CHAIN_ID },
      { address: contract, abi: quickAbi, functionName: "claimableOf" as const, args: [BigInt(round), address], chainId: CONFIGURED_CHAIN_ID },
    ]) : [],
    query: { enabled: Boolean(address), refetchInterval: 10_000 },
  });

  const roundOf = (index: number): RoundView | null => {
    const result = roundReads.data?.[index]?.result as readonly [bigint, bigint, bigint, bigint, number, bigint, number, number] | undefined;
    if (!result) return null;
    return { upPool: result[0], downPool: result[1], startPrice: result[3], startSource: result[4], endPrice: result[5], endSource: result[6], state: result[7] };
  };
  const mineOf = (index: number) => {
    const position = mineReads.data?.[index * 2]?.result as readonly [bigint, boolean, boolean] | undefined;
    const claimable = mineReads.data?.[index * 2 + 1]?.result as readonly [bigint, bigint, boolean] | undefined;
    return { amount: position?.[0] ?? 0n, up: position?.[1] ?? false, claimed: position?.[2] ?? false, payout: claimable?.[0] ?? 0n, refund: claimable?.[2] ?? false };
  };

  const [amount, setAmount] = useState("10");
  const [open, setOpen] = useState(false);
  const [side, setSide] = useState<"up" | "down" | null>(null);
  const [busy, setBusy] = useState<"" | "up" | "down" | "claim">("");
  const [message, setMessage] = useState("");
  const myBet = mineOf(0);
  const claimRounds = rounds.map((round, index) => ({ round, ...mineOf(index) })).filter((item) => item.payout > 0n);
  const claimTotal = claimRounds.reduce((sum, item) => sum + item.payout, 0n);

  async function placeBet(up: boolean) {
    if (!address || !publicClient) return;
    setMessage("");
    let value: bigint;
    try { value = parseUnits(amount.trim() || "0", decimals); } catch { setMessage(`Enter an amount from 1 to 100 ${symbol}.`); return; }
    if (value < parseUnits("1", decimals) || value + myBet.amount > parseUnits("100", decimals)) {
      setMessage(`Stake from 1 to 100 ${symbol} per round${myBet.amount > 0n ? " (including what you already staked)" : ""}.`);
      return;
    }
    const round = betting;
    setBusy(up ? "up" : "down");
    try {
      const allowance = await publicClient.readContract({ address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "allowance", args: [address, contract] }) as bigint;
      if (allowance < value) {
        setMessage(`Step 1 of 2: allow ${amount} ${symbol} in your wallet.`);
        const approval = await writeContractAsync({ address: FEE_TOKEN_ADDRESS, abi: feeTokenAbi, functionName: "approve", args: [contract, value], chainId: CONFIGURED_CHAIN_ID });
        await publicClient.waitForTransactionReceipt({ hash: approval });
      }
      if (Math.floor(Date.now() / 1000) >= round) { setMessage("Betting for that round just closed. Try the next one."); return; }
      setMessage(allowance < value ? "Step 2 of 2: confirm your bet." : "Confirm your bet in your wallet.");
      const hash = await writeContractAsync({ address: contract, abi: quickAbi, functionName: "bet", args: [BigInt(round), up, value], chainId: CONFIGURED_CHAIN_ID });
      await publicClient.waitForTransactionReceipt({ hash });
      setMessage(`You bet ${amount} ${symbol} on ${up ? "UP" : "DOWN"} for the ${clock(round)} round.`);
      void mineReads.refetch(); void roundReads.refetch();
    } catch (error) {
      setMessage(friendlyError(error, "The bet did not go through."));
    } finally { setBusy(""); }
  }

  async function claimAll() {
    if (!publicClient || claimRounds.length === 0) return;
    setBusy("claim"); setMessage("");
    try {
      const hash = await writeContractAsync({ address: contract, abi: quickAbi, functionName: "claim", args: [claimRounds.map((item) => BigInt(item.round))], chainId: CONFIGURED_CHAIN_ID });
      await publicClient.waitForTransactionReceipt({ hash });
      setMessage(`${formatUnits(claimTotal, decimals)} ${symbol} sent to your wallet.`);
      void mineReads.refetch();
    } catch (error) {
      setMessage(friendlyError(error, "The claim did not go through."));
    } finally { setBusy(""); }
  }

  const bettingRound = roundOf(0);
  const liveRound = roundOf(1);
  const liveMine = mineOf(1);
  const fmt = (value: bigint) => formatUnits(value, decimals);
  const upPool = bettingRound?.upPool ?? 0n;
  const downPool = bettingRound?.downPool ?? 0n;
  // What a stake would pay if its side wins: stake + its share of the other side, less 10% of that profit.
  const stakeUnits = (() => { try { return parseUnits(amount.trim() || "0", decimals); } catch { return 0n; } })();
  const winIf = (up: boolean) => {
    if (stakeUnits === 0n) return 0n;
    const mine = up ? upPool + stakeUnits : downPool + stakeUnits;
    const other = up ? downPool : upPool;
    const profit = (stakeUnits * other) / mine;
    return stakeUnits + profit - profit / 10n;
  };
  const multiplier = (up: boolean) => {
    const mine = up ? upPool : downPool;
    const other = up ? downPool : upPool;
    if (mine === 0n || other === 0n) return "—";
    return `${(1 + (Number(other) / Number(mine)) * 0.9).toFixed(1)}×`;
  };
  const choose = (pick: "up" | "down") => { setSide(myBet.amount > 0n ? (myBet.up ? "up" : "down") : pick); setOpen(true); setMessage(""); };
  const resultLabel = (state: number) => state === 4 ? "UP" : state === 5 ? "DOWN" : state === 6 ? "Refund" : state === 3 ? "Waiting" : "…";
  const remaining = parseUnits("100", decimals) - myBet.amount;

  return (
    <section className="quick-rounds" aria-label="Quick Rounds">
      <article className="qr-ticket">
        <button type="button" className="qr-ticket-top" onClick={() => { setOpen(true); setMessage(""); }} aria-expanded={open} aria-controls="qr-details">
          <svg width="72" height="72" viewBox="0 0 48 48" role="img" aria-label="Bitcoin"><circle cx="24" cy="24" r="23" fill="#FFFFFF" stroke="#1B0E00" strokeWidth="2" /><path d={BTC_PATH} fill="#F7931A" /></svg>
          <strong className="qr-ticket-title">Up or down in 5 minutes?</strong>
          <span className="qr-ticket-sub">Round {clock(betting)} · betting closes in</span>
          <strong className="qr-ticket-countdown">{countdown(betting - now)}</strong>
        </button>
        <div className="qr-ticket-actions">
          <button type="button" className="quick-up" onClick={() => choose("up")}>▲ UP</button>
          <button type="button" className="quick-down" onClick={() => choose("down")}>▼ DOWN</button>
        </div>
      </article>

      {claimTotal > 0n && !open && (
        <div className="quick-round-claim">
          <span>{fmt(claimTotal)} {symbol} ready to collect</span>
          <button type="button" className="primary-button" disabled={busy !== "" || !onChain} onClick={() => void claimAll()}>{busy === "claim" ? "Check wallet…" : "Collect"}</button>
        </div>
      )}

      {open && (
        <div className="qr-details" id="qr-details">
          <div className="qr-details-head">
            <svg width="32" height="32" viewBox="0 0 48 48" role="img" aria-label="Bitcoin"><circle cx="24" cy="24" r="24" fill="#F7931A" /><path d={BTC_PATH} fill="#FFFFFF" /></svg>
            <div><strong>Round {clock(betting)}</strong><span>Betting closes in {countdown(betting - now)}</span></div>
            <button type="button" className="qr-close" aria-label="Close" onClick={() => setOpen(false)}>✕</button>
          </div>

          {myBet.amount > 0n && <p className="quick-round-mine">Your bet: {fmt(myBet.amount)} {symbol} on {myBet.up ? "UP" : "DOWN"}</p>}
          <div className="qr-sides">
            <button type="button" className={side === "up" ? "is-picked-up" : ""} aria-pressed={side === "up"} disabled={myBet.amount > 0n && !myBet.up} onClick={() => setSide("up")}>▲ UP · {multiplier(true)}</button>
            <button type="button" className={side === "down" ? "is-picked-down" : ""} aria-pressed={side === "down"} disabled={myBet.amount > 0n && myBet.up} onClick={() => setSide("down")}>▼ DOWN · {multiplier(false)}</button>
          </div>
          <dl className="qr-facts">
            <dt>UP pool</dt><dd>{fmt(upPool)} {symbol}</dd>
            <dt>DOWN pool</dt><dd>{fmt(downPool)} {symbol}</dd>
          </dl>

          {!isConnected ? <p className="quick-round-note">Connect your wallet to play.</p>
            : !onChain ? <p className="quick-round-note">Switch your wallet to {NETWORK.chainName} to play.</p>
            : <>
              <label className="qr-stake" htmlFor="qr-stake-input">
                <span>Stake (1–100 {symbol})</span>
                <span className="qr-stake-row">
                  <input id="qr-stake-input" type="number" inputMode="decimal" min={1} max={100} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} />
                  <button type="button" onClick={() => setAmount("5")}>5</button>
                  <button type="button" onClick={() => setAmount("25")}>25</button>
                  <button type="button" onClick={() => setAmount(fmt(remaining))}>Max</button>
                </span>
              </label>
              {side && <p className="quick-round-note">If {side === "up" ? "UP" : "DOWN"} wins you get about {Number(fmt(winIf(side === "up"))).toFixed(2)} {symbol} (10% fee on winnings only).</p>}
              <button type="button" className="qr-bet" disabled={!side || busy !== ""} onClick={() => side && void placeBet(side === "up")}>
                {busy === "up" || busy === "down" ? "Check wallet…" : side ? `Bet ${amount || 0} ${symbol} on ${side === "up" ? "UP" : "DOWN"}` : "Pick UP or DOWN"}
              </button>
            </>}
          {message && <p className="wallet-message" role="status">{message}</p>}

          <hr />
          <div className="qr-block">
            <strong>Live round {clock(live)} · ends in {countdown(live + ROUND - now)}</strong>
            <span>Start price <b>{usd(liveRound?.startPrice ?? 0n)}</b>{liveRound?.startSource ? ` (${sourceName(liveRound.startSource)})` : now - live < 90 ? " · recording…" : ""}</span>
            {liveMine.amount > 0n && <span>Your bet <b className="qr-green">{fmt(liveMine.amount)} {symbol} on {liveMine.up ? "UP" : "DOWN"}</b></span>}
          </div>
          <hr />
          <div className="qr-block">
            <strong>Recent rounds</strong>
            <div className="qr-recent">
              {past.map((round, i) => {
                const view = roundOf(i + 2);
                const mine = mineOf(i + 2);
                const label = view ? resultLabel(view.state) : "…";
                return (
                  <div key={round} className="qr-recent-row">
                    <span className="qr-muted">{clock(round)}</span>
                    <span>{usd(view?.startPrice ?? 0n)} → {usd(view?.endPrice ?? 0n)}</span>
                    <span className={label === "UP" ? "qr-green" : label === "DOWN" ? "qr-red" : "qr-muted"}>{label}{mine.amount > 0n ? (mine.payout > 0n ? ` · +${fmt(mine.payout)}` : mine.claimed ? " · collected" : view && (view.state === 4 || view.state === 5) ? " · lost" : "") : ""}</span>
                  </div>
                );
              })}
            </div>
          </div>
          {claimTotal > 0n && (
            <button type="button" className="qr-collect" disabled={busy !== "" || !onChain} onClick={() => void claimAll()}>{busy === "claim" ? "Check wallet…" : `Collect ${fmt(claimTotal)} ${symbol}`}</button>
          )}
          <p className="quick-round-note">Higher after 5 minutes: UP wins. Lower: DOWN wins. Same price: everyone is refunded. Prices are the BTC/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down). <a href={`${EXPLORER_URL}/address/${contract}`} target="_blank" rel="noopener noreferrer">View the contract</a></p>
        </div>
      )}
    </section>
  );
}
