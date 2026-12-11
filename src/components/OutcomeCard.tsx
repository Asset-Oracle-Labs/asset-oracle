import "./MatchCard.css";
import "./OutcomeCard.css";
import { Clock } from "lucide-react";
import { useCountdown } from "./MatchCard";
import type { OutcomeGroup, OutcomeMarket } from "../utils/outcomeGroups";

/**
 * A multi-outcome or range market: one question with several levels, each its own YES/NO market.
 * Tapping a level opens that market to predict on it.
 */
export default function OutcomeCard<T extends OutcomeMarket>({ group, kicker, onOpenOption }: {
  group: OutcomeGroup<T>;
  kicker: string;
  onOpenOption: (market: T) => void;
}) {
  const countdown = useCountdown(Date.parse(group.closesAt));
  return (
    <article className="market-card market-card-compact outcome-card" aria-label={`${group.title}: ${group.options.length} options`}>
      <div className="market-card-top">
        <span className="market-category market-card-kicker">{kicker}</span>
        <div className="market-card-badges">
          <span className={`market-status market-status-${countdown ? "open" : "closed"}`}>{countdown ? "OPEN" : "CLOSED"}</span>
        </div>
      </div>
      <h3 className="outcome-card-title">{group.title}</h3>
      <ul className="outcome-card-options">
        {group.options.map((option) => (
          <li key={option.market.id}>
            <button type="button" className="outcome-card-option" onClick={() => onOpenOption(option.market)}>
              <span className="outcome-card-label">{option.label}</span>
              <span className="outcome-card-bar" aria-hidden="true">
                {/* No bets yet: an empty bar, not a sliver that looks like a share. */}
                {option.percent !== null && <span style={{ width: `${Math.max(2, Math.min(100, option.percent))}%` }} />}
              </span>
              <strong className="outcome-card-percent">{option.percent === null ? "–" : `${option.percent}%`}</strong>
            </button>
          </li>
        ))}
      </ul>
      <p className="match-card-countdown">
        <Clock size={15} aria-hidden="true" />
        {countdown ? <>Closes in <strong>{countdown}</strong></> : <>Closed</>}
      </p>
      <div className="market-card-footline">
        <span>{group.options.length} options · tap one to predict YES or NO</span>
      </div>
    </article>
  );
}
