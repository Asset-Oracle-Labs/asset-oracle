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
const STATE = ["", "Betting", "Live", "Waiting for price", "UP won", "DOWN won", "Refund"] as const;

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

  const [amount, setAmount] = useState("5");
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
  const pool = (round: RoundView | null) => round ? formatUnits(round.upPool + round.downPool, decimals) : "0";

  return (
    <section className="quick-rounds" aria-label="Quick Rounds">
      <div className="quick-rounds-intro">
        <h2>Quick Rounds: Bitcoin up or down in 5 minutes</h2>
        <p>Pick UP or DOWN before betting closes. Five minutes later, if Bitcoin is higher, UP wins; lower, DOWN wins; unchanged, everyone is refunded. Winners share the losing side, less 10% of their profit.</p>
      </div>

      <div className="quick-rounds-grid">
        <article className="quick-round-card is-betting">
          <div className="quick-round-head"><span>Taking bets · {clock(betting)} round</span><strong>{countdown(betting - now)}</strong></div>
          <p className="quick-round-pool">Pool {pool(bettingRound)} {symbol} · UP {formatUnits(bettingRound?.upPool ?? 0n, decimals)} · DOWN {formatUnits(bettingRound?.downPool ?? 0n, decimals)}</p>
          {myBet.amount > 0n && <p className="quick-round-mine">Your bet: {formatUnits(myBet.amount, decimals)} {symbol} on {myBet.up ? "UP" : "DOWN"}</p>}
          {!isConnected ? <p className="quick-round-note">Connect your wallet to play.</p>
            : !onChain ? <p className="quick-round-note">Switch your wallet to {NETWORK.chainName} to play.</p>
            : <>
              <label className="quick-round-amount">
                <span>Stake ({symbol}, 1–100)</span>
                <input type="number" inputMode="decimal" min={1} max={100} step="1" value={amount} onChange={(event) => setAmount(event.target.value)} />
              </label>
              <div className="quick-round-actions">
                <button type="button" className="quick-up" disabled={busy !== ""} onClick={() => void placeBet(true)}>{busy === "up" ? "Check wallet…" : "▲ UP"}</button>
                <button type="button" className="quick-down" disabled={busy !== ""} onClick={() => void placeBet(false)}>{busy === "down" ? "Check wallet…" : "▼ DOWN"}</button>
              </div>
            </>}
        </article>

        <article className="quick-round-card">
          <div className="quick-round-head"><span>Live · {clock(live)} round</span><strong>{countdown(live + ROUND - now)}</strong></div>
          <p className="quick-round-pool">Start price {usd(liveRound?.startPrice ?? 0n)}{liveRound?.startSource ? ` (${sourceName(liveRound.startSource)})` : now - live < 90 ? " · recording…" : ""}</p>
          <p className="quick-round-pool">Pool {pool(liveRound)} {symbol} · UP {formatUnits(liveRound?.upPool ?? 0n, decimals)} · DOWN {formatUnits(liveRound?.downPool ?? 0n, decimals)}</p>
          {mineOf(1).amount > 0n && <p className="quick-round-mine">Your bet: {formatUnits(mineOf(1).amount, decimals)} {symbol} on {mineOf(1).up ? "UP" : "DOWN"}</p>}
        </article>
      </div>

      {claimTotal > 0n && (
        <div className="quick-round-claim">
          <span>{formatUnits(claimTotal, decimals)} {symbol} ready to collect from {claimRounds.length} {claimRounds.length === 1 ? "round" : "rounds"}</span>
          <button type="button" className="primary-button" disabled={busy !== "" || !onChain} onClick={() => void claimAll()}>{busy === "claim" ? "Check wallet…" : "Collect"}</button>
        </div>
      )}
      {message && <p className="wallet-message" role="status">{message}</p>}

      <div className="quick-round-history">
        <h3>Recent rounds</h3>
        <table>
          <thead><tr><th>Round</th><th>Start</th><th>End</th><th>Result</th><th>You</th></tr></thead>
          <tbody>
            {past.map((round, i) => {
              const view = roundOf(i + 2);
              const mine = mineOf(i + 2);
              return (
                <tr key={round}>
                  <td>{clock(round)}</td>
                  <td>{usd(view?.startPrice ?? 0n)}</td>
                  <td>{usd(view?.endPrice ?? 0n)}</td>
                  <td>{view ? STATE[view.state] ?? "" : "…"}</td>
                  <td>{mine.amount === 0n ? "" : mine.payout > 0n ? `+${formatUnits(mine.payout, decimals)}` : mine.claimed ? "Collected" : view && (view.state === 4 || view.state === 5) ? "Lost" : mine.up ? "UP" : "DOWN"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="quick-round-note">Prices are the BTC/USD close of the minute ending at each 5-minute mark, from Coinbase (Binance if Coinbase is down; a round never mixes the two). <a href={`${EXPLORER_URL}/address/${contract}`} target="_blank" rel="noopener noreferrer">View the contract</a></p>
      </div>
    </section>
  );
}
