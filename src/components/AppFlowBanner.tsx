import { useRef, useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import "./AppFlowBanner.css";
import { appFlowModelOf, compactDollars, type AppSide } from "../utils/appFlow";
import { usePauseOffscreen } from "../hooks/usePauseOffscreen";

type FlowMarket = {
  closesAt?: string;
  resolutionRule?: { sourceId?: unknown; metric?: unknown; targetValue?: unknown; query?: unknown } | null;
};

function closingLine(closesAt?: string): string | null {
  const ms = closesAt ? Date.parse(closesAt) : NaN;
  if (!Number.isFinite(ms)) return null;
  return `Closes ${new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

/** One app's logo in a glowing disc; its initials when it has no logo yet or the logo fails to load. */
function AppDisc({ app, size }: { app: AppSide; size: "large" | "medium" }) {
  const [failed, setFailed] = useState(false);
  const showLogo = Boolean(app.logo) && !failed;
  const disc = useRef<HTMLSpanElement>(null);
  usePauseOffscreen(disc);
  return (
    <span ref={disc} className={`app-flow-disc app-flow-disc-${size}`}>
      {/* The ring and its glow are drawn once; only the outer span turns (see AppFlowBanner.css). */}
      <span className="app-flow-ring-turn" aria-hidden="true"><span className="app-flow-ring" /></span>
      <span className={`app-flow-face${showLogo ? " has-logo" : ""}`}>
        {showLogo
          ? <img src={app.logo!.url} alt={app.logo!.alt} decoding="async" loading="lazy" onError={() => setFailed(true)} />
          : <span className="app-flow-initials" aria-label={app.name}>{app.initials}</span>}
      </span>
    </span>
  );
}

/**
 * The banner on an AfriFlux stablecoin app market (owner, 14 Dec 2026): the app's own logo as the hero, with last
 * week's money in as the line; a race shows both apps facing each other.
 */
export default function AppFlowBanner({ market }: { market: FlowMarket }) {
  const model = appFlowModelOf(market.resolutionRule);
  if (!model) return null;
  const closes = closingLine(market.closesAt);
  return (
    <div className={`app-flow-banner app-flow-kind-${model.kind}`} role="group" aria-label="Stablecoin app market">
      <span className="app-flow-glow" aria-hidden="true" />
      {model.kind === "race" ? (
        <>
          {/* A race (owner, 14 Dec 2026): the label at the top left, both logos under it, then the closing day. */}
          <span className="app-flow-label"><ArrowDownToLine size={12} aria-hidden="true" /> App race · Weekly</span>
          <div className="app-flow-race">
            <span className="app-flow-side">
              <AppDisc app={model.app} size="medium" />
              <strong>{model.app.name}</strong>
            </span>
            <span className="app-flow-vs" aria-label="versus">VS</span>
            <span className="app-flow-side">
              <AppDisc app={model.versus} size="medium" />
              <strong>{model.versus.name}</strong>
            </span>
          </div>
          {closes && <span className="app-flow-closing">{closes}</span>}
        </>
      ) : (
        <>
          <div className="app-flow-head">
            <span className="app-flow-tag"><ArrowDownToLine size={11} aria-hidden="true" /> Stablecoin app · Weekly</span>
            {closes && <span className="app-flow-closes">{closes}</span>}
          </div>
          <div className="app-flow-body">
            <AppDisc app={model.app} size="large" />
            <span className="app-flow-text">
              <strong>{model.app.name}</strong>
              {model.line !== null
                ? <span><b>{compactDollars(model.line)}</b> in stablecoins over its last 7 days</span>
                : <span>Stablecoins customers deposited this week</span>}
            </span>
          </div>
        </>
      )}
      <span className="app-flow-source">Money in, in US dollars · Data: AfriFlux</span>
    </div>
  );
}
