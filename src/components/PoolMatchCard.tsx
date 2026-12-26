import "./MatchCard.css";
import { ArrowRight, Clock, Users } from "lucide-react";
import { useReadContract } from "wagmi";
import type { Address } from "viem";
import MatchBanner, { type MatchIdentity } from "./MatchBanner";
import { useCountdown } from "./MatchCard";
import { matchCardsAbi } from "../contracts/matchCards";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { useSelectedTransactionContext } from "../config/useSelectedTransactionContext";
import { formatNumber } from "../utils/intlCache";
import type { MatchCardSummary } from "../pages/MatchCardsPage";

/** Crests are only shown from the hosts the site already trusts for match banners; others become lettered badges. */
const TRUSTED_CREST = /^https:\/\/(crests\.football-data\.org|upload\.wikimedia\.org|media\.api-sports\.io|highlightly\.net|[a-z0-9-]+\.highlightly\.net)\//;
const BANNER_SPORT: Record<string, MatchIdentity["sport"]> = {
  football: "football", "highlightly-soccer": "football", nba: "basketball", ncaab: "basketball", nfl: "american-football",
  nhl: "hockey", rugby: "rugby", tennis: "tennis", cricket: "cricket", ufc: "mma", f1: "formula-1",
};
const KICKER: Record<string, string> = {
  football: "FOOTBALL", "highlightly-soccer": "FOOTBALL", nba: "BASKETBALL", ncaab: "BASKETBALL", nfl: "AMERICAN FOOTBALL",
  nhl: "HOCKEY", rugby: "RUGBY", tennis: "TENNIS", cricket: "CRICKET", ufc: "UFC", f1: "FORMULA 1",
};

/** The match a card is for, drawn like every other match card. The kickoff is just after the card closes. */
export function cardIdentity(card: MatchCardSummary): MatchIdentity {
  const [titleHome, titleAway] = card.title.replace(/\s*\(.*\)\s*$/, "").split(" v ");
  const football = card.sport === "football" || card.sport === "highlightly-soccer";
  const crest = (value: string | null | undefined) => (value && TRUSTED_CREST.test(value) ? value : null);
  return {
    home: { name: card.home ?? titleHome ?? card.title, crest: crest(card.homeCrest) },
    away: { name: card.away ?? titleAway ?? "", crest: crest(card.awayCrest) },
    competition: card.competition ?? undefined,
    sport: BANNER_SPORT[card.sport] ?? "football",
    kickoffMs: Date.parse(card.lockTime) + (football ? 10 : 5) * 60_000,
  };
}

/**
 * Option 1 (owner, 26 Dec 2026): a match card in Sports looks like the other match cards (banner, countdown,
 * markets count), with the card's shared pot where the crowd favourite usually is. A tap opens every market.
 */
export default function PoolMatchCard({ card, onOpen }: { card: MatchCardSummary; onOpen: () => void }) {
  const transaction = useSelectedTransactionContext();
  const countdown = useCountdown(Date.parse(card.lockTime));
  const onchain = useReadContract({
    address: card.contract as Address, abi: matchCardsAbi, functionName: "getCard", args: [BigInt(card.cardId ?? "0")],
    chainId: card.chainId, query: { enabled: Boolean(card.cardId), refetchInterval: 60_000 },
  });
  const data = onchain.data as { totalStaked: bigint; wallets: bigint } | undefined;
  const pot = data ? Number(data.totalStaked) / 10 ** transaction.feeTokenDecimals : 0;
  const players = data ? Number(data.wallets) : 0;
  const kicker = `${KICKER[card.sport] ?? "SPORTS"} · MATCH CARD`;
  return (
    <article
      className="market-card market-card-compact market-card-match match-card"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); } }}
      aria-label={`${card.title}: ${card.questionCount} markets on one card`}
    >
      <div className="market-card-top">
        <span className="market-category market-card-kicker">{kicker}</span>
        <div className="market-card-badges">
          <span className={`market-status market-status-${countdown ? "open" : "closed"}`}>{countdown ? "OPEN" : "CLOSED"}</span>
        </div>
      </div>
      <MatchBanner identity={cardIdentity(card)} />
      <div className="match-card-favourite">
        <Users size={18} aria-hidden="true" />
        <div>
          <span className="match-card-label">ONE-STAKE POT</span>
          <strong>{players > 0
            ? <>{formatNumber(pot, "en-US", { maximumFractionDigits: 2 })} {FEE_TOKEN_SYMBOL} · <em>{players} {players === 1 ? "player" : "players"}</em></>
            : "Be the first to play"}</strong>
        </div>
      </div>
      <p className="match-card-countdown">
        <Clock size={15} aria-hidden="true" />
        {countdown ? <>Closes in <strong>{countdown}</strong></> : <>Closed: match in progress</>}
      </p>
      <div className="market-card-footline match-card-foot">
        <span>{card.questionCount} markets · one stake</span>
        <span className="match-card-open">Open card <ArrowRight size={14} aria-hidden="true" /></span>
      </div>
    </article>
  );
}
