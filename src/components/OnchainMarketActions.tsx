import { friendlyError } from "../utils/friendlyError";
import { PICK_SIDE_EVENT, type PickSideDetail } from "../ui/pickSide";
import { insufficientFundsMessage, insufficientGasMessage, MIN_GAS_WEI } from "../utils/funds";
import { TestUsdcClaim } from "./TestUsdcClaim";
import { OwlletAddMoneyLine } from "./OwlletPay";
import { API_BASE_URL } from "../config/env";
import { useEffect, useMemo, useState } from "react";
import { formatUnits, isAddress, keccak256, parseUnits, toBytes, type Address } from "viem";
import {
  useBalance, useSignMessage } from "wagmi";
import {
  useAccount,
  useChainId,
  usePublicClient,
  useReadContract,
  useWriteContract,
  useWaitForTransactionReceipt,
} from "wagmi";
import {
  assetOracleMarketManagerAbi,
  feeTokenAbi,
  MARKET_OUTCOME,
  MARKET_STATUS,
  FEE_TOKEN_STABLECOIN_INDEX,
  FEE_TOKEN_SYMBOL,
} from "../contracts/assetOracle";
import { NETWORK } from "../config/network";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { productionChainById } from "../config/productionChainRegistry";
import { disputeWindowText, durationLeft } from "../utils/disputeWindow";
import { VERIFY_QUESTION_STATUS, assetOracleVerifyAbi, marketManagerV5Abi } from "../contracts/assetOracleVerify";
import { ensureWalletSession, stakeAllowedByPlaySettings } from "../markets/marketApi";
import { useViewOnlyWallet } from "../ui/viewOnlyWallet";
import { checkManager, managerCheckMessage, managerRetryDelayMs, type ManagerCheck } from "../utils/managerCheck";
import { VIEW_ONLY_NOTE } from "../utils/viewOnlyWallet";
import { influenceRoom, type MarketInfluence } from "../utils/marketInfluence";
import { bridgedUsdtNote, chainCapMessage, chainStakeCaps, isBridgedUsdtChain } from "../utils/bridgedStablecoin";
import { useQueryClient } from "@tanstack/react-query";
import { usePublicWalletRole } from "../data/queries";
import { estimatePayout, getStakeTotalWithFee, maxStakeForBalance, tradingFeeLabel, winnerPayout } from "../utils/stakeFee";
import { useTradingFeeBps } from "../hooks/useTradingFeeBps";
import ShareCardButton, { type ShareCardData } from "./ShareCardButton";
import LocalAmount from "./LocalAmount";
import { STAKE_SUCCESS_EVENT } from "./FirstPredictionGuide";
import { useSettings } from "../settings/SettingsContext";
import { oddsLabel } from "../settings/settingsStore";
import { t } from "../i18n/t";
import { AGENT_PREFILL_NOTE, linkAmountWarning, readAgentPrefill } from "../utils/agentLink";

type Props = {
  marketId: bigint; managerAddress?: string | null; closeTime: number;
  /** Deep audit D1: a player could move this market's number, so stakes stay under its caps. */
  influence?: MarketInfluence | null;
};

/** 2 whole fee tokens (2 USDC on testnet, 2 USDT on mainnet) in atomic units. */
const minimumStake = (decimals: number) => 2n * 10n ** BigInt(decimals);
/** How much to approve when the person opts into one-tap stakes: 50 tokens, never unlimited. */
const ONE_TAP_ALLOWANCE = (decimals: number) => 100n * 10n ** BigInt(decimals);

export { getStakeTotalWithFee };


/** Shown when a wallet's own limit or break stops a stake. */
const PLAY_LIMIT_MESSAGE = "This wallet has a daily limit or a break in place, so this stake can't be placed now. See Portfolio → Responsible play.";

/** Plain words for a stake over an influenceable market's caps. */
function influenceCapMessage(influence: MarketInfluence, room: number, symbol: string): string {
  if (room <= 0) return `This market is full on this site: each wallet can stake up to ${influence.maxStakePerWallet} ${symbol} and the whole market up to ${influence.maxPool} ${symbol}, because a player could move its number.`;
  return `You can stake up to ${Number(room.toFixed(2))} ${symbol} more on this market, because a player could move its number.`;
}

export default function OnchainMarketActions({ marketId, managerAddress, closeTime, influence = null }: Props) {
  const chainId = useChainId();
  const transaction = useSelectedTransactionContext();
  const explorerUrl = productionChainById(transaction.chainId)?.explorerUrl ?? NETWORK.explorerUrl;
  const feeTokenAddress = transaction.feeTokenAddress as Address | undefined;
  const decimals = transaction.feeTokenDecimals;
  const { address, isConnected } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const client = usePublicClient({ chainId: transaction.chainId });
  // A link an AI assistant prepared (?amount=..&via=agent) fills in the amount; the person still checks and confirms.
  const [agentPrefill] = useState(() => readAgentPrefill(window.location.search));
  const [amount, setAmount] = useState(() => agentPrefill.amount ?? "");
  // Approving a little more once lets the next stakes go through with one tap (capped, never unlimited).
  const [approveExtra, setApproveExtra] = useState(true);
  const [stakeSuccessHandled, setStakeSuccessHandled] = useState<string | null>(null);
  const [pendingStakeAmount, setPendingStakeAmount] = useState<bigint | null>(null);
  const [pendingStakeSide, setPendingStakeSide] = useState<"YES" | "NO">("YES");
  // A YES / NO tap on a market card arrives as ?side=yes|no: that side is picked.
  const [yesSide, setYesSide] = useState(() => new URLSearchParams(window.location.search).get("side") !== "no");
  const [codeVerified, setCodeVerified] = useState(false);
  // "checking" until the manager answers; a failed read is "unreachable" and is tried again (21 Dec 2026).
  const [managerCheck, setManagerCheck] = useState<ManagerCheck>("checking");
  const [managerRetry, setManagerRetry] = useState(0);
  const managerCompatible = managerCheck === "compatible";
  // The Asset Oracle Verify contract that decides this market (null until the contract check finishes).
  const [verifyAddress, setVerifyAddress] = useState<Address | null>(null);
  const [codeCheckDone, setCodeCheckDone] = useState(false);
  const [message, setMessage] = useState("");
  const [lastAction, setLastAction] = useState<"approve" | "stake" | "close" | "claim" | "refund" | "timeout" | "dispute" | null>(null);
  const [disputeUrl, setDisputeUrl] = useState("");
  const [referralQualificationAttempted, setReferralQualificationAttempted] = useState<string | null>(null);
  const [referralAttributionReady, setReferralAttributionReady] = useState(false);
  const [referralPreparing, setReferralPreparing] = useState(false);
  // Closing an expired market is for the owner, market makers and validators. The automation bot also closes
  // expired markets, so everyone else only sees a note. This hides the button; the contract itself stays open.
  const roleQuery = usePublicWalletRole(address, Boolean(address));
  const canManageMarkets = Boolean(roleQuery.data && (roleQuery.data.isOwner || roleQuery.data.role === "MARKET_CREATOR" || roleQuery.data.humanValidator));
  const queryClient = useQueryClient();
  const configuredManager = transaction.managerAddress;
  const manager = configuredManager && (managerAddress == null ||
    (isAddress(managerAddress) && managerAddress.toLowerCase() === configuredManager.toLowerCase()))
    ? configuredManager as Address
    : undefined;
  const isCurrentManager = Boolean(manager);

  const managerCode = useMemo(() => manager, [manager]);
  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;
    setCodeCheckDone(false);
    setCodeVerified(false);
    setManagerCheck("checking");
    setVerifyAddress(null);
    if (!client || !managerCode || chainId !== transaction.chainId || !transaction.isReady || !isAddress(feeTokenAddress!)) {
      setCodeCheckDone(true);
      return;
    }
    // A read that fails (busy RPC, phone switching networks) is tried again by itself instead of leaving Stake
    // greyed out until the page is reloaded.
    const tryAgainLater = () => {
      if (cancelled) return;
      setManagerCheck("unreachable");
      retryTimer = window.setTimeout(() => { if (!cancelled) setManagerRetry((attempt) => attempt + 1); }, managerRetryDelayMs(managerRetry));
    };
    Promise.all([
      client.getBytecode({ address: managerCode }),
      client.getBytecode({ address: feeTokenAddress! as Address }),
    ]).then(async ([managerBytecode, tokenBytecode]) => {
      if (cancelled) return;
      const codeExists = Boolean(managerBytecode && managerBytecode !== "0x" && tokenBytecode && tokenBytecode !== "0x");
      setCodeVerified(codeExists);
      setCodeCheckDone(true);
      if (!codeExists) { setManagerCheck("incompatible"); return; }
      // Markets V5 and V6 have verify(): the Asset Oracle Verify contract decides their results.
      const check = await checkManager(
        () => client.readContract({ address: managerCode, abi: marketManagerV5Abi, functionName: "verify" }),
        () => client.readContract({ address: managerCode, abi: assetOracleMarketManagerAbi, functionName: "getMarket", args: [marketId] }),
      );
      if (cancelled) return;
      if (check.result === "unreachable") { tryAgainLater(); return; }
      setVerifyAddress(check.verifyAddress as Address | null);
      setManagerCheck(check.result);
    }).catch(() => {
      if (cancelled) return;
      // The bytecode reads failed: the network, not the contract. Show "checking" and try again.
      setCodeCheckDone(false);
      tryAgainLater();
    });
    return () => { cancelled = true; if (retryTimer !== undefined) window.clearTimeout(retryTimer); };
    // managerRetry re-runs the check after a failed read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client, managerCode, chainId, marketId, transaction.chainId, transaction.isReady, feeTokenAddress, managerRetry]);

  const market = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "getMarket",
    args: [marketId],
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 15_000 },
  });
  const participantCount = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "participantCountByMarket",
    args: [marketId],
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 15_000 },
  });
  // Markets V5: this market's question on Verify (status, proposed result, challenge window, dispute).
  const verifyQuestionId = useReadContract({
    address: manager,
    abi: marketManagerV5Abi,
    functionName: "verifyQuestionId",
    args: [marketId],
    query: { enabled: Boolean(manager && verifyAddress) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 15_000 },
  });
  const verifyQuestion = useReadContract({
    address: verifyAddress ?? undefined,
    abi: assetOracleVerifyAbi,
    functionName: "getQuestion",
    args: [verifyQuestionId.data ?? 0n],
    query: { enabled: Boolean(verifyAddress && verifyQuestionId.data) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 15_000 },
  });
  // Version 3 contract reads. An older contract has none of these, so a failed read means "not set".
  const settlementFeeBps = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "marketSettlementFeeBps",
    args: [marketId],
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, staleTime: 300_000 },
  });
  const contractPaused = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "paused",
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 60_000, retry: false },
  });
  // The contract owner settles disputes and fees, so it does not play either.
  const contractOwner = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "owner",
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, staleTime: 300_000, retry: false },
  });
  const walletIsValidator = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "isValidator",
    args: [address!],
    query: { enabled: Boolean(manager && address) && chainId === transaction.chainId && transaction.isReady, staleTime: 300_000 },
  });
  const disputeBond = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "marketDisputeBond",
    args: [marketId],
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, staleTime: 300_000, retry: false },
  });
  const tokenConfig = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "stablecoins",
    args: [FEE_TOKEN_STABLECOIN_INDEX],
    query: { enabled: Boolean(manager) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 30_000 },
  });
  const tokenDecimals = useReadContract({
    address: feeTokenAddress!,
    abi: feeTokenAbi,
    functionName: "decimals",
    query: { enabled: chainId === transaction.chainId && transaction.isReady, refetchInterval: 60_000 },
  });
  const position = useReadContract({
    address: manager,
    abi: assetOracleMarketManagerAbi,
    functionName: "positions",
    args: [marketId, address!],
    query: { enabled: Boolean(manager && address) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 15_000 },
  });
  const balance = useReadContract({
    address: feeTokenAddress!,
    abi: feeTokenAbi,
    functionName: "balanceOf",
    args: [address!],
    query: { enabled: Boolean(address) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 15_000 },
  });
  const parsedAmount = (() => {
    try {
      if (!amount.trim() || !/^\d+(\.\d{1,6})?$/.test(amount.trim())) return 0n;
      return parseUnits(amount.trim(), decimals);
    } catch { return 0n; }
  })();
  // Markets V7 (Asset Chain mainnet) charges 2%, V5 and V6 1%: read from the market's own contract.
  const tradingFeeBps = useTradingFeeBps(manager, transaction.chainId, chainId === transaction.chainId && transaction.isReady);
  const feeLabel = tradingFeeLabel(tradingFeeBps);
  const totalRequired = parsedAmount > 0n ? getStakeTotalWithFee(parsedAmount, tradingFeeBps) : 0n;
  const poolYes = market.data?.totalYes ?? 0n;
  const poolNo = market.data?.totalNo ?? 0n;
  const { settings: viewSettings } = useSettings();
  const masked = (text: string) => (viewSettings.hideBalances ? "••••" : text);
  const oddsYes = poolYes + poolNo > 0n ? Number((poolYes * 100n) / (poolYes + poolNo)) : null;
  const payoutIfRight = market.data && parsedAmount > 0n
    ? estimatePayout(parsedAmount, yesSide ? poolYes : poolNo, poolYes + poolNo, settlementFeeBps.data ?? 1_000n)
    : null;
  const allowance = useReadContract({
    address: feeTokenAddress!,
    abi: feeTokenAbi,
    functionName: "allowance",
    args: [address!, manager!],
    query: { enabled: Boolean(address && manager) && chainId === transaction.chainId && transaction.isReady, refetchInterval: 10_000 },
  });

  const { writeContract, data: txHash, isPending: isWalletPending, error: writeError, reset } = useWriteContract();
  const receipt = useWaitForTransactionReceipt({ hash: txHash, query: { enabled: Boolean(txHash) } });

  const stablecoinVerified = Boolean(
    tokenConfig.data &&
    tokenConfig.data[2] &&
    tokenConfig.data[0].toLowerCase() === feeTokenAddress!.toLowerCase() &&
    Number(tokenConfig.data[1]) === decimals &&
    tokenDecimals.data === decimals
  );
  const marketData = market.data;
  // After a YES / NO tap on a card, bring the amount box into view once the market is open for staking.
  const [sideFocused, setSideFocused] = useState(false);
  const stakingOpen = Number(marketData?.status) === MARKET_STATUS.OPEN;
  useEffect(() => {
    if (sideFocused || !stakingOpen || !new URLSearchParams(window.location.search).get("side")) return;
    const input = document.getElementById(`onchain-amount-${marketId}`) as HTMLInputElement | null;
    if (!input) return;
    setSideFocused(true);
    input.scrollIntoView({ block: "center", behavior: "smooth" });
    input.focus({ preventScroll: true });
  });
  // The market page's pinned Buy YES / Buy NO buttons pick the side here and bring the amount box into view.
  useEffect(() => {
    const onPick = (event: Event) => {
      const detail = (event as CustomEvent<PickSideDetail>).detail;
      if (!detail || detail.marketId !== marketId.toString()) return;
      setYesSide(detail.side === "yes");
      const input = document.getElementById(`onchain-amount-${marketId}`) as HTMLInputElement | null;
      const target = input ?? document.querySelector<HTMLElement>(".onchain-status");
      target?.scrollIntoView({ block: "center", behavior: "smooth" });
      input?.focus({ preventScroll: true });
    };
    window.addEventListener(PICK_SIDE_EVENT, onPick);
    return () => window.removeEventListener(PICK_SIDE_EVENT, onPick);
  }, [marketId]);
  const marketVerified = Boolean(
    marketData &&
    marketData.id === marketId &&
    Number(marketData.stablecoin) === FEE_TOKEN_STABLECOIN_INDEX &&
    Number(marketData.closeTime) === closeTime
  );
  const positionYes = position.data?.[0] ?? 0n;
  const positionNo = position.data?.[1] ?? 0n;
  const claimed = position.data?.[2] ?? true;
  const hasPosition = positionYes > 0n || positionNo > 0n;
  // Share card for this wallet's position: a prediction while the market runs, a win once it pays out.
  const decimalsForShare = decimals;
  const shareCard: ShareCardData | null = (() => {
    const data = market.data;
    if (!data || (positionYes === 0n && positionNo === 0n)) return null;
    const side: "YES" | "NO" = positionYes >= positionNo ? "YES" : "NO";
    const toNumber = (value: bigint) => Number(formatUnits(value, decimalsForShare));
    const fmt = (value: bigint) => toNumber(value).toLocaleString(undefined, { maximumFractionDigits: 2 });
    const feeBps = settlementFeeBps.data ?? 1_000n;
    const status = Number(data.status);
    const outcome = Number(data.outcome);
    if (status === MARKET_STATUS.SETTLED && (outcome === MARKET_OUTCOME.YES || outcome === MARKET_OUTCOME.NO)) {
      const won = outcome === MARKET_OUTCOME.YES ? positionYes : positionNo;
      const winPool = outcome === MARKET_OUTCOME.YES ? data.totalYes : data.totalNo;
      if (won === 0n || winPool === 0n) return null;
      const paid = winnerPayout(won, winPool, data.totalStaked, feeBps);
      return {
        kind: "win", marketId: marketId.toString(), question: data.question, side: outcome === MARKET_OUTCOME.YES ? "YES" : "NO",
        staked: fmt(won), payout: fmt(paid), stakedValue: toNumber(won), payoutValue: toNumber(paid), evidenceSource: (() => { try { return new URL(data.evidenceSource).hostname.replace(/^www\./, ""); } catch { return null; } })(),
      };
    }
    if (status !== MARKET_STATUS.OPEN && status !== MARKET_STATUS.CLOSED && status !== MARKET_STATUS.DISPUTED) return null;
    const mine = side === "YES" ? positionYes : positionNo;
    const sidePool = side === "YES" ? data.totalYes : data.totalNo;
    // Same split as the contract; it is only a snapshot, since it moves until the market closes.
    const payout = sidePool > 0n ? winnerPayout(mine, sidePool, data.totalStaked, feeBps) : mine;
    return {
      kind: "prediction", marketId: marketId.toString(), question: data.question, side,
      staked: fmt(mine), payout: fmt(payout), stakedValue: toNumber(mine), payoutValue: toNumber(payout),
      firstIn: data.totalStaked - sidePool === 0n,
      oddsYes, pool: fmt(data.totalStaked), closesAt: Number(data.closeTime),
    };
  })();
  // What this wallet's stakes would pay right now if each side won. Moves as others stake, fixed at close.
  const livePayouts = (() => {
    const data = market.data;
    if (!data) return [] as Array<{ side: "YES" | "NO"; amount: bigint; firstIn: boolean }>;
    const status = Number(data.status);
    if (status !== MARKET_STATUS.OPEN && status !== MARKET_STATUS.CLOSED && status !== MARKET_STATUS.DISPUTED) return [];
    const feeBps = settlementFeeBps.data ?? 1_000n;
    const rows: Array<{ side: "YES" | "NO"; amount: bigint; firstIn: boolean }> = [];
    for (const [side, mine, sidePool, otherPool] of [["YES", positionYes, data.totalYes, data.totalNo], ["NO", positionNo, data.totalNo, data.totalYes]] as const) {
      if (mine <= 0n || sidePool <= 0n) continue;
      rows.push({ side, amount: winnerPayout(mine, sidePool, data.totalStaked, feeBps), firstIn: otherPool === 0n });
    }
    return rows;
  })();
  const safe = Boolean(
    isCurrentManager && manager && chainId === transaction.chainId && transaction.isReady && codeCheckDone && codeVerified &&
    managerCompatible && stablecoinVerified && marketVerified && !market.isError && !tokenConfig.isError &&
    !tokenDecimals.isError && !position.isError && !balance.isError && !allowance.isError &&
    balance.data !== undefined && allowance.data !== undefined
  );
  const isPaused = contractPaused.data === true;
  const isValidatorWallet = walletIsValidator.data === true;
  const isOwnerWallet = Boolean(address && contractOwner.data && contractOwner.data.toLowerCase() === address.toLowerCase());
  const viewOnly = useViewOnlyWallet();
  const disputeBondAmount = disputeBond.data ?? 0n;
  const gasBalance = useBalance({ address, chainId: transaction.chainId, query: { enabled: Boolean(address), refetchInterval: 30_000 } });
  const hasGas = gasBalance.data === undefined || gasBalance.data.value >= MIN_GAS_WEI;
  // Deep audit D1: on a market whose number a player could move, one wallet and the whole market stay under the caps.
  const influenceRoomLeft = influence && marketData
    ? influenceRoom(influence, Number(formatUnits(positionYes + positionNo, decimals)), Number(formatUnits(marketData.totalStaked, decimals)))
    : null;
  const overInfluenceCap = influenceRoomLeft !== null && Number(formatUnits(parsedAmount, decimals)) > influenceRoomLeft;
  // Full audit N6: Base settles in bridged USDT, so Base stakes stay small for now.
  const chainCaps = chainStakeCaps(transaction.chainId);
  const chainRoomLeft = chainCaps && marketData
    ? influenceRoom(chainCaps, Number(formatUnits(positionYes + positionNo, decimals)), Number(formatUnits(marketData.totalStaked, decimals)))
    : null;
  const overChainCap = chainRoomLeft !== null && Number(formatUnits(parsedAmount, decimals)) > chainRoomLeft;
  const canStake = safe && managerCompatible && isConnected && Boolean(address) && !isPaused && !isValidatorWallet && !isOwnerWallet && !viewOnly && hasGas &&
    Number(marketData?.status) === MARKET_STATUS.OPEN &&
    Date.now() / 1000 < closeTime && parsedAmount >= minimumStake(decimals) && !overInfluenceCap && !overChainCap &&
    balance.data !== undefined && totalRequired <= balance.data;
  const stakeDisabledReason = !isConnected
    ? "Connect your wallet to stake."
    : chainId !== transaction.chainId || !transaction.isReady
      ? `Switch your wallet to ${NETWORK.chainName} (Chain ID ${transaction.chainId}).`
      : managerCheck === "unreachable"
        ? managerCheckMessage(managerCheck, NETWORK.chainName)
      : !codeCheckDone
        ? `Verifying the market and ${FEE_TOKEN_SYMBOL} contracts…`
        : !codeVerified
          ? `Staking is blocked because the configured market manager or ${FEE_TOKEN_SYMBOL} contract could not be verified.`
          : market.isPending || tokenConfig.isPending || tokenDecimals.isPending
            ? `Waiting for on-chain market and ${FEE_TOKEN_SYMBOL} verification…`
            : !stablecoinVerified
              ? `Staking is blocked because the approved ${FEE_TOKEN_SYMBOL} configuration is not verified.`
              : !marketVerified
                ? "Staking is blocked because this market's on-chain details do not match the listing."
                : market.isError || tokenConfig.isError || tokenDecimals.isError || position.isError || balance.isError || allowance.isError
                  ? "A required on-chain read failed. Check your network connection and try again."
                  : !managerCompatible
                    ? managerCheckMessage(managerCheck, NETWORK.chainName)
                  : balance.data === undefined || allowance.data === undefined
                    ? `Reading your ${FEE_TOKEN_SYMBOL} balance…`
                  : isOwnerWallet
                    ? "This is the owner wallet. Use a personal wallet to play."
                  : viewOnly
                    ? VIEW_ONLY_NOTE
                  : isValidatorWallet
                    ? "Validator wallets cannot stake, because validators decide results. Use a different wallet to stake."
                  : isPaused
                    ? "New stakes are paused for now. Claims and refunds still work."
                  : Number(marketData?.status) !== MARKET_STATUS.OPEN
                    ? "This market is not currently open for staking."
                    : Date.now() / 1000 >= closeTime
                      ? "The staking window has closed."
                      : !amount.trim()
                        ? ""
                        : parsedAmount <= 0n
                          ? "Enter a valid amount greater than zero (up to 6 decimal places)."
                          : parsedAmount < minimumStake(decimals)
                            ? `Minimum stake is 2 ${FEE_TOKEN_SYMBOL}.`
                            : overInfluenceCap && influence
                            ? influenceCapMessage(influence, influenceRoomLeft ?? 0, FEE_TOKEN_SYMBOL)
                            : overChainCap
                            ? chainCapMessage(chainRoomLeft ?? 0, FEE_TOKEN_SYMBOL)
                            : balance.data !== undefined && totalRequired > balance.data
                            ? `${insufficientFundsMessage({ need: formatUnits(totalRequired, decimals), have: formatUnits(balance.data, decimals) })} (The amount includes the ${feeLabel} trading fee.)`
                            : gasBalance.data !== undefined && gasBalance.data.value < MIN_GAS_WEI
                            ? insufficientGasMessage()
                            : "Staking is temporarily unavailable. Check your wallet and market status.";
  const canClose = safe && managerCompatible && isConnected && Number(marketData?.status) === MARKET_STATUS.OPEN &&
    Date.now() / 1000 >= closeTime;
  const canClaim = safe && isConnected && hasPosition && !claimed &&
    Number(marketData?.status) === MARKET_STATUS.SETTLED;
  const canRefund = safe && isConnected && hasPosition && !claimed &&
    (Number(marketData?.status) === MARKET_STATUS.CANCELLED ||
     Number(marketData?.status) === MARKET_STATUS.REFUNDABLE);
  // Markets V5 keeps a market CLOSED while Verify decides; its safety refund opens 30 days after close.
  const question = verifyAddress && Number(marketData?.status) === MARKET_STATUS.CLOSED ? verifyQuestion.data : undefined;
  const v5Stage = question ? Number(question.status) : null;
  const canStartTimeoutRefund = safe && isConnected && hasPosition && !claimed &&
    Number(marketData?.status) === MARKET_STATUS.CLOSED &&
    Boolean(verifyAddress) && v5Stage !== VERIFY_QUESTION_STATUS.FINAL && Date.now() / 1000 >= closeTime + 30 * 24 * 3600;

  // Dispute: a staker may challenge a validator result while its challenge window is open.
  // The contract allows one dispute per market; after the validators re-review it, the result cannot be disputed again.
  const marketStatus = Number(marketData?.status);
  // The challenge stage: Verify has proposed a result and its window is running.
  const inChallengeStage = v5Stage === VERIFY_QUESTION_STATUS.PROPOSED;
  const challengeEndsAt = question && v5Stage === VERIFY_QUESTION_STATUS.PROPOSED
    ? Number(question.proposedAt + question.challengePeriod)
    : marketData ? Number(marketData.resolvedAt + marketData.challengePeriod) : 0;
  const challengeOpen = Date.now() / 1000 < challengeEndsAt;
  const disputeAlreadyDecided = Boolean(question?.disputed);
  const disputeUrlValid = (() => {
    try {
      const parsed = new URL(disputeUrl.trim());
      return parsed.protocol === "https:" || parsed.protocol === "http:";
    } catch { return false; }
  })();
  const canDispute = safe && isConnected && hasPosition &&
    (disputeBondAmount === 0n || (balance.data ?? 0n) >= disputeBondAmount) &&
    inChallengeStage && challengeOpen && !disputeAlreadyDecided && disputeUrlValid;
  const shownOutcome = question && v5Stage === VERIFY_QUESTION_STATUS.PROPOSED ? Number(question.outcome) : Number(marketData?.outcome);
  const resultLabel = shownOutcome === MARKET_OUTCOME.YES
    ? "YES"
    : shownOutcome === MARKET_OUTCOME.NO
      ? "NO"
      : shownOutcome === MARKET_OUTCOME.INVALID
        ? "INVALID"
        : "not set";


  useEffect(() => {
    if (receipt.isSuccess && receipt.data?.status === "success") {
      if (lastAction === "stake" && txHash && stakeSuccessHandled !== txHash) {
        setMessage(`Successfully staked ${formatUnits(pendingStakeAmount ?? parsedAmount, decimals)} ${FEE_TOKEN_SYMBOL} on ${pendingStakeSide}.`);
        window.dispatchEvent(new Event(STAKE_SUCCESS_EVENT));
        setAmount("");
        setStakeSuccessHandled(txHash);
      } else if (lastAction === "dispute") {
        setMessage("Dispute filed on-chain. The validators will now review this result again. Share your evidence link with them.");
        setDisputeUrl("");
      } else if (lastAction !== "stake" && lastAction !== "approve") {
        setMessage("Transaction confirmed. Refreshing your on-chain position and balance.");
      }
      // Portfolio, Claims and History must show this transaction when the user opens them next.
      void queryClient.invalidateQueries({ queryKey: ["account"] });
      void queryClient.invalidateQueries({ queryKey: ["balances"] });
      void market.refetch();
      void position.refetch();
      void balance.refetch();
      void allowance.refetch();
      void tokenConfig.refetch();
    } else if (receipt.isError) {
      setMessage("Transaction receipt failed. Check the transaction in the explorer.");
    }
  }, [receipt.isSuccess, receipt.isError, receipt.data?.status, lastAction, txHash, stakeSuccessHandled, pendingStakeAmount, pendingStakeSide, parsedAmount]);

  useEffect(() => {
    if (writeError) setMessage(friendlyError(writeError, "Transaction failed."));
  }, [writeError]);

  async function submitStake() {
    if (!canStake || !manager || parsedAmount === 0n || referralPreparing) return;
    setMessage("");
    const referralCode = new URLSearchParams(window.location.search).get("ref");
    if (referralCode && !referralAttributionReady && address) {
      setReferralPreparing(true);
      try {
        const base = API_BASE_URL;
        const session = await ensureWalletSession(address, (message) => signMessageAsync({ message }));
        const attributionResponse = await fetch(`${base}/api/referrals/attribute`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${session.token}` },
          body: JSON.stringify({ address, referralCode }),
        });
        const attributionData = await attributionResponse.json();
        if (!attributionResponse.ok) throw new Error(attributionData.error || "Referral attribution could not be confirmed.");
        setReferralAttributionReady(true);
        setMessage("Referral attribution confirmed. Continue with the stake transaction.");
      } catch (error) {
        setMessage(friendlyError(error, "Referral check failed."));
        setReferralPreparing(false);
        return;
      }
      setReferralPreparing(false);
    }
    // Responsible play: a wallet's own daily limit and breaks are respected before anything is sent.
    if (address && !await stakeAllowedByPlaySettings(address, Number(formatUnits(parsedAmount, decimals)))) {
      setMessage(PLAY_LIMIT_MESSAGE);
      return;
    }
    reset();
    if ((allowance.data ?? 0n) < totalRequired) {
      setLastAction("approve");
      writeContract({
        address: feeTokenAddress!,
        abi: feeTokenAbi,
        functionName: "approve",
        args: [manager, approveExtra ? (totalRequired > ONE_TAP_ALLOWANCE(decimals) ? totalRequired : ONE_TAP_ALLOWANCE(decimals)) : totalRequired],
        chainId: transaction.chainId,
      });
      return;
    }
    setPendingStakeAmount(parsedAmount);
    setPendingStakeSide(yesSide ? "YES" : "NO");
    setLastAction("stake");
    writeContract({
      address: manager,
      abi: assetOracleMarketManagerAbi,
      functionName: "stake",
      args: [marketId, yesSide, parsedAmount],
      chainId: transaction.chainId,
    });
  }

  function submitAction(action: "close" | "claim" | "refund" | "timeout") {
    if (!manager) return;
    if (action === "close" && !canClose) return;
    if (action === "claim" && !canClaim) return;
    if (action === "refund" && !canRefund) return;
    if (action === "timeout" && !canStartTimeoutRefund) return;
    setMessage("");
    reset();
    setLastAction(action);
    writeContract({
      address: manager,
      abi: assetOracleMarketManagerAbi,
      functionName: action === "close"
        ? "closeMarket"
        : action === "claim"
          ? "claim"
        : action === "timeout"
          ? "refundTimedOutMarket"
          : "refundCancelled",
      args: [marketId],
      chainId: transaction.chainId,
    });
  }

  function submitDispute() {
    if (!manager || !canDispute) return;
    setMessage("");
    reset();
    // The refundable dispute deposit must be approved first.
    if (disputeBondAmount > 0n && (allowance.data ?? 0n) < disputeBondAmount) {
      setLastAction("approve");
      writeContract({
        address: feeTokenAddress!,
        abi: feeTokenAbi,
        functionName: "approve",
        args: [manager, disputeBondAmount],
        chainId: transaction.chainId,
      });
      return;
    }
    setLastAction("dispute");
    // The contract stores a fingerprint of the evidence link, which validators can check against the link you share.
    writeContract({
      address: manager,
      abi: assetOracleMarketManagerAbi,
      functionName: "disputeResolution",
      args: [marketId, keccak256(toBytes(disputeUrl.trim()))],
      chainId: transaction.chainId,
    });
  }


  useEffect(() => {
    if (!receipt.isSuccess || !txHash || !manager || !lastAction) return;
    if (lastAction === "approve") {
      setMessage(parsedAmount > 0n
        ? `${FEE_TOKEN_SYMBOL} approval confirmed. Press Stake again to submit the stake transaction.`
        : `${FEE_TOKEN_SYMBOL} deposit approved. Press "Dispute this result" again to file the dispute.`);
    }
  }, [receipt.isSuccess, txHash, manager, lastAction, allowance.data, parsedAmount]);

  useEffect(() => {
    if (!receipt.isSuccess || receipt.data?.status !== "success" || !txHash ||
        lastAction !== "stake" || !address || referralQualificationAttempted === txHash) return;
    // Qualify any existing attribution after the wallet's confirmed first stake.
    // The referred wallet may have navigated away from the original ?ref= URL.
    setReferralQualificationAttempted(txHash);
    
    void (async () => {
      try {
        const base = API_BASE_URL;
        // A one-off follow-up to the stake the user just made, so it may ask without a fresh tap.
        const session = await ensureWalletSession(address, (message) => signMessageAsync({ message }), () => true, { allowWithoutTap: true });
        const qualificationResponse = await fetch(`${base}/api/referrals/qualify/session`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: `Bearer ${session.token}` },
          body: JSON.stringify({ address, transactionHash: txHash }),
        });
        const qualificationData = await qualificationResponse.json();
        if (!qualificationResponse.ok) throw new Error(qualificationData.error || "Referral qualification could not be verified.");
        // Keep the stake-success confirmation visible; referral qualification runs in the background.
        void qualificationData;
      } catch (error) {
        // A wallet without a referral attribution is expected to receive 404 here.
        // Do not replace a successful stake confirmation with a referral warning.
        void error;
      }
    })();
    
  }, [receipt.isSuccess, receipt.data?.status, txHash, manager, lastAction, address, referralQualificationAttempted, signMessageAsync]);

  return (
    <section className="resolution-preview onchain-status" aria-live="polite">
      <span className="eyebrow">{NETWORK.isTestnet ? "TESTNET PARTICIPATION" : "MARKET PARTICIPATION"}</span>
      <div className="onchain-market-title-row">
      <div>
        <span className="eyebrow">ON-CHAIN MARKET ID</span>
        <h3 className="onchain-market-id">#{marketId.toString()}</h3>
      </div>
      <span className="onchain-market-asset">{FEE_TOKEN_SYMBOL} · {NETWORK.shortLabel.toUpperCase()}</span>
    </div>
      {!manager ? <p>Transactions are disabled: this market belongs to a retired deployment or has no verified manager.</p>
      : chainId !== transaction.chainId || !transaction.isReady ? <p>Switch to {NETWORK.chainName} (Chain ID {transaction.chainId}).</p>
      : !codeCheckDone ? <p>Verifying deployed contract bytecode…</p>
      : !codeVerified ? <p>Transactions blocked: market manager or {FEE_TOKEN_SYMBOL} contract has no deployed bytecode at the configured address.</p>
      : tokenConfig.isPending || tokenDecimals.isPending || market.isPending || (address && position.isPending) ? <p>Verifying on-chain market, {FEE_TOKEN_SYMBOL} configuration, and wallet position…</p>
      : !stablecoinVerified ? <p>Transactions blocked: the manager must explicitly enable the approved {FEE_TOKEN_SYMBOL} address with its on-chain decimals.</p>
      : !marketVerified ? <p>Transactions blocked: on-chain market ID, {FEE_TOKEN_SYMBOL} asset, or close time does not match the displayed market record.</p>
      : market.isError || tokenConfig.isError || tokenDecimals.isError || position.isError ? <p>Transactions blocked because one or more verification reads failed.</p>
      : !isConnected ? <p>Sign in on {NETWORK.chainName} to check your position and participate.</p>
      : <>
          {managerCheck === "incompatible" && <p role="alert">Market actions are blocked because the configured manager does not match the current Asset Oracle contract interface. Legacy contracts are not supported; verify the canonical {NETWORK.shortLabel.toLowerCase()} manager before retrying.</p>}
          <div className="market-detail-grid">
            <article className="detail-info-card"><span>Participants</span><strong>{participantCount.data === undefined ? "Unavailable" : participantCount.data.toString()}</strong></article>
            <article className="detail-info-card"><span>Total amount staked</span><strong>{marketData?.totalStaked === undefined ? "Unavailable" : `${formatUnits(marketData.totalStaked, decimals)} ${FEE_TOKEN_SYMBOL}`}</strong></article>
            <article className="detail-info-card"><span>Your YES stake</span><strong>{formatUnits(positionYes, decimals)} {FEE_TOKEN_SYMBOL}</strong></article>
            <article className="detail-info-card"><span>Your NO stake</span><strong>{formatUnits(positionNo, decimals)} {FEE_TOKEN_SYMBOL}</strong></article>
            {livePayouts.map(({ side, amount, firstIn }) => (
              <article className="detail-info-card" key={side}>
                <span>{t("stake.ifWins", { side })}</span>
                <strong>{masked(`${Number(formatUnits(amount, decimals)).toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL}`)}<LocalAmount usdt={Number(formatUnits(amount, decimals))} /></strong>
                <small>{firstIn ? "Grows as others take the other side." : "Right now. Changes until the market closes."}</small>
              </article>
            ))}
            <article className="detail-info-card"><span>{t("stake.balance", { symbol: FEE_TOKEN_SYMBOL })}</span><strong>{balance.data === undefined ? "Unavailable" : masked(formatUnits(balance.data, decimals))}{balance.data !== undefined && <LocalAmount usdt={Number(formatUnits(balance.data, decimals))} />}</strong></article>
            <article className="detail-info-card"><span>Position status</span><strong>{claimed ? (hasPosition ? "Already claimed" : "No active position") : hasPosition ? "Unclaimed" : "No position"}</strong></article>
          </div>
          {hasPosition && marketData && shareCard && (
            <div className="share-card-row">
              <ShareCardButton data={shareCard} address={address} />
            </div>
          )}
          {Number(marketData?.status) === MARKET_STATUS.OPEN && Date.now() / 1000 < closeTime && <>
            {new URLSearchParams(window.location.search).get("ref") && <p>Referral link detected. By continuing to stake, you can sign once to record the referral attribution; it counts only after this wallet’s first confirmed prediction.</p>}
            {agentPrefill.fromAgent && <p className="stake-disabled-note" role="note">{AGENT_PREFILL_NOTE}</p>}
            {/* Add money with Owllet Pay, right under the balance, where every staker looks (shows only when Owllet is set up). */}
            <OwlletAddMoneyLine short={balance.data !== undefined && totalRequired > balance.data} />
            {linkAmountWarning(agentPrefill.amount, amount) && <p className="stake-influence-note" role="alert">{linkAmountWarning(agentPrefill.amount, amount)}</p>}
            {influence && <p className="stake-influence-note" role="note">
              <strong>Can be influenced.</strong> {influence.note} So this site lets each wallet stake up to {influence.maxStakePerWallet} {FEE_TOKEN_SYMBOL} here, and the whole market up to {influence.maxPool} {FEE_TOKEN_SYMBOL}. The contract doesn't enforce this yet.
            </p>}
            {isBridgedUsdtChain(transaction.chainId) && <p className="stake-influence-note" role="note">
              <strong>Bridged {FEE_TOKEN_SYMBOL}.</strong> {bridgedUsdtNote(FEE_TOKEN_SYMBOL)}
            </p>}
            <label htmlFor={`onchain-amount-${marketId}`}>Stake amount ({NETWORK.isTestnet ? "test " : ""}{FEE_TOKEN_SYMBOL} · minimum 2 {FEE_TOKEN_SYMBOL})</label>
            <input id={`onchain-amount-${marketId}`} inputMode="decimal" autoComplete="off" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder={`Minimum 2.00 ${FEE_TOKEN_SYMBOL}`} disabled={isWalletPending || receipt.isLoading || referralPreparing} />
            <div className="stake-quick-amounts" role="group" aria-label={t("stake.quick")}>
              {viewSettings.quickStakes.map(String).map((value) => (
                <button key={value} type="button" className={amount === value ? "stake-quick-amount is-active" : "stake-quick-amount"} onClick={() => setAmount(value)} disabled={isWalletPending || receipt.isLoading}>{value}</button>
              ))}
              <button type="button" className="stake-quick-amount" disabled={isWalletPending || receipt.isLoading || !balance.data || maxStakeForBalance(balance.data, tradingFeeBps) < minimumStake(decimals)}
                onClick={() => balance.data && setAmount(formatUnits(maxStakeForBalance(balance.data, tradingFeeBps), decimals))}>{t("stake.max")}</button>
            </div>
            <div className="outcome-preview">
              <button className="outcome-choice-yes" type="button" aria-pressed={yesSide} onClick={() => setYesSide(true)}>YES{oddsYes !== null ? ` · ${oddsLabel(oddsYes, viewSettings.oddsFormat)}` : ""}</button>
              <button className="outcome-choice-no" type="button" aria-pressed={!yesSide} onClick={() => setYesSide(false)}>NO{oddsYes !== null ? ` · ${oddsLabel(100 - oddsYes, viewSettings.oddsFormat)}` : ""}</button>
            </div>
            {parsedAmount >= minimumStake(decimals) && payoutIfRight !== null && (
              <div className="stake-payout-preview" role="status">
                <span>{t("stake.ifWins", { side: yesSide ? "YES" : "NO" })}</span>
                <strong>{Number(formatUnits(payoutIfRight, decimals)).toLocaleString(undefined, { maximumFractionDigits: 2 })} {FEE_TOKEN_SYMBOL}<LocalAmount usdt={Number(formatUnits(payoutIfRight, decimals))} /></strong>
                <small>You pay {formatUnits(totalRequired, decimals)} {FEE_TOKEN_SYMBOL} (stake + {feeLabel} fee). The estimate changes as others stake; winners get their stake back plus their share of the other side,
                  after a {Number(settlementFeeBps.data ?? 1_000n) / 100}% fee on that profit.</small>
              </div>
            )}
            {(allowance.data ?? 0n) < totalRequired && parsedAmount > 0n && (
              <label className="stake-one-tap">
                <input type="checkbox" checked={approveExtra} onChange={(event) => setApproveExtra(event.target.checked)} />
                <span>Approve {formatUnits(ONE_TAP_ALLOWANCE(decimals), decimals)} {FEE_TOKEN_SYMBOL} once, so your next stakes need only one tap. Nothing is spent until you stake.</span>
              </label>
            )}
            {parsedAmount > 0n && (
              <ol className="stake-steps" aria-label="Stake progress">
                <li className={(allowance.data ?? 0n) >= totalRequired ? "is-done" : lastAction === "approve" && (isWalletPending || receipt.isLoading) ? "is-active" : ""}>Approve</li>
                <li className={lastAction === "stake" && receipt.isSuccess ? "is-done" : lastAction === "stake" && (isWalletPending || receipt.isLoading) ? "is-active" : ""}>Stake</li>
                <li className={lastAction === "stake" && receipt.isSuccess ? "is-done" : ""}>Done</li>
              </ol>
            )}
            <button className="primary-button" type="button" disabled={!canStake || isWalletPending || receipt.isLoading || referralPreparing || !amount.trim()} onClick={submitStake}>
              {referralPreparing ? "Confirm referral in wallet…" : isWalletPending ? "Confirm in wallet…" : receipt.isLoading ? "Waiting for confirmation…" : (allowance.data ?? 0n) < totalRequired ? `Approve ${formatUnits(totalRequired, decimals)} ${FEE_TOKEN_SYMBOL} (including fee)` : `Stake ${amount || FEE_TOKEN_SYMBOL} on ${yesSide ? "YES" : "NO"}`}
            </button>
            {!canStake && stakeDisabledReason && !isWalletPending && !receipt.isLoading && <p className="stake-disabled-note" role="status">{stakeDisabledReason}</p>}
            {balance.data !== undefined && totalRequired > balance.data && <TestUsdcClaim compact />}
          </>}
          {Number(marketData?.status) === MARKET_STATUS.OPEN && Date.now() / 1000 >= closeTime && (canManageMarkets
            ? <button className="primary-button" type="button" disabled={!canClose || isWalletPending || receipt.isLoading} onClick={() => submitAction("close")}>Close expired market</button>
            : <p className="disabled-note">Staking has ended for this market. It is closed automatically shortly after its closing time.</p>)}
          {Number(marketData?.status) === MARKET_STATUS.CLOSED && !verifyAddress && <p className="disabled-note">This market is closed.</p>}
          {verifyAddress && v5Stage === VERIFY_QUESTION_STATUS.VOTING && question && <p className="disabled-note">This market is closed. Asset Oracle Verify's validators are deciding the result (3 of 5 must agree) until {new Date((Number(question.askedAt) + 48 * 3600) * 1000).toLocaleString()}. Without a majority by then, the result is INVALID and stakes are refunded.</p>}
          {verifyAddress && v5Stage === VERIFY_QUESTION_STATUS.FINAL && <p className="disabled-note">The result is final on Asset Oracle Verify. The market is settled automatically within a few minutes, then payouts follow.</p>}
          {Number(marketData?.status) === MARKET_STATUS.SETTLED && <button className="primary-button" type="button" disabled={!canClaim || isWalletPending || receipt.isLoading} onClick={() => submitAction("claim")}>Claim settlement</button>}
          {/* Milestone 4: every market shows its dispute window, whatever stage it is in. */}
          {!inChallengeStage && marketData && <div className="dispute-window-note">
            <strong>Dispute window</strong>
            <p>{disputeWindowText({
              stage: v5Stage, status: marketStatus, disputed: Boolean(question?.disputed),
              windowSeconds: Number(question?.challengePeriod ?? marketData.challengePeriod ?? 0n),
              deposit: disputeBondAmount > 0n ? `${formatUnits(disputeBondAmount, decimals)} ${FEE_TOKEN_SYMBOL}` : null,
            })}</p>
            <a href="/track-record?disputes=1">See every past dispute and how it ended</a>
          </div>}
          {inChallengeStage && <div className="dispute-panel">
            <p>The validators decided <strong>{resultLabel}</strong>. {challengeOpen
              ? `The dispute window is open: it ends ${new Date(challengeEndsAt * 1000).toLocaleString()} (${durationLeft(challengeEndsAt * 1000 - Date.now())} left).`
              : "The challenge window has ended. The result is finalized automatically within about 10 minutes, then payouts follow."}</p>
            {disputeAlreadyDecided && <p className="disabled-note">The validators have already re-reviewed this result, so it cannot be disputed again.</p>}
            {challengeOpen && !disputeAlreadyDecided && !hasPosition && <p className="disabled-note">Only people who staked in this market can dispute its result.</p>}
            {challengeOpen && !disputeAlreadyDecided && hasPosition && <>
              <label htmlFor={`dispute-url-${marketId}`}>Evidence link for your dispute</label>
              <input id={`dispute-url-${marketId}`} type="url" inputMode="url" autoComplete="url" placeholder="https://example.com/evidence" value={disputeUrl} onChange={(event) => setDisputeUrl(event.target.value)} disabled={isWalletPending || receipt.isLoading} />
              <button className="secondary-button" type="button" disabled={!canDispute || isWalletPending || receipt.isLoading} onClick={submitDispute}>
                {isWalletPending && lastAction === "dispute" ? "Confirm dispute in wallet…" : receipt.isLoading && lastAction === "dispute" ? "Filing dispute…" : "Dispute this result"}
              </button>
              <p className="disabled-note">Disputing sends the result to the validators for a second review; three of five must agree. You can dispute once. If they cannot agree within 7 days, every stake becomes refundable.</p>
              {disputeBondAmount > 0n && <p className="disabled-note">
                A refundable deposit of {formatUnits(disputeBondAmount, decimals)} {FEE_TOKEN_SYMBOL} is needed. You get it back if the validators change the result or do not decide in time; it goes to the treasury if they confirm the original result.
                {(allowance.data ?? 0n) < disputeBondAmount ? " Your wallet will first ask you to approve the deposit, then you press Dispute again." : ""}
                {(balance.data ?? 0n) < disputeBondAmount ? ` You need ${formatUnits(disputeBondAmount, decimals)} ${FEE_TOKEN_SYMBOL} in your wallet.` : ""}
              </p>}
            </>}
          </div>}
          {(marketStatus === MARKET_STATUS.ARBITRATION || v5Stage === VERIFY_QUESTION_STATUS.DISPUTED) && <p>This result was disputed and the validators are reviewing it again. If they cannot agree within 7 days, every stake becomes refundable.</p>}
          {Number(marketData?.status) === MARKET_STATUS.CLOSED && canStartTimeoutRefund && <p>This market has closed but has not been resolved. After the contract timeout, an eligible participant can enable refunds.</p>}
          {Number(marketData?.status) === MARKET_STATUS.CLOSED && canStartTimeoutRefund && <button className="primary-button" type="button" disabled={!canStartTimeoutRefund || isWalletPending || receipt.isLoading} onClick={() => submitAction("timeout")}>Enable timeout refunds</button>}
          {(Number(marketData?.status) === MARKET_STATUS.CANCELLED || Number(marketData?.status) === MARKET_STATUS.REFUNDABLE) && <button className="primary-button" type="button" disabled={!canRefund || isWalletPending || receipt.isLoading} onClick={() => submitAction("refund")}>Refund position</button>}
          {Number(marketData?.outcome) === MARKET_OUTCOME.INVALID && <p>Invalid outcome: the contract returns the net stake through the settlement claim path.</p>}
        </>}
      {txHash && <p>Transaction: <a href={`${explorerUrl}/tx/${txHash}`} target="_blank" rel="noreferrer">{txHash.slice(0, 12)}…</a></p>}
      {message && <p role="status">{message}</p>}
      {writeError && <p role="alert">Wallet transaction failed or was rejected.</p>}
      <p className="disabled-note">{NETWORK.isTestnet ? "Testnet only. " : ""}Approval covers the stake plus the {feeLabel} trading fee. Review the transaction in your wallet before confirming.</p>
    </section>
  );
}
