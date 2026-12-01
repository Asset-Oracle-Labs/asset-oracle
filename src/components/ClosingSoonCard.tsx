import { useEffect, useState } from "react";
import { formatClosesIn } from "../utils/marketCard";

type Props = {
  category: string;
  status: string;
  question: string;
  closesAt?: string;
  onOpen: () => void;
};

/**
 * The standard "Closing soon" card: category (top left), status (top right), the question only, then
 * "Closes in: …" and an Open market button. No logos, odds or data panel, so the strip stays easy to scan.
 */
export default function ClosingSoonCard({ category, status, question, closesAt, onOpen }: Props) {
  // Ticks every 30 seconds so the countdown stays current.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  const left = formatClosesIn(closesAt, now).replace(/^Closes in /, "");

  return (
    <article
      className="closing-soon-card"
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); onOpen(); } }}
    >
      <div className="closing-soon-card-top">
        <span className="closing-soon-card-category">{category}</span>
        <span className={`market-status market-status-${status.toLowerCase()}`}>{status}</span>
      </div>
      <h3 className="closing-soon-card-question">{question}</h3>
      <div className="closing-soon-card-bottom">
        <span className="closing-soon-card-closes">Closes in: <strong>{left}</strong></span>
        <button type="button" className="closing-soon-card-open" onClick={(event) => { event.stopPropagation(); onOpen(); }}>
          Open market
        </button>
      </div>
    </article>
  );
}
