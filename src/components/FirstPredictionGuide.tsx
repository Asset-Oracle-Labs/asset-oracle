import { useEffect, useState } from "react";
import { featureOn } from "../config/features";
import { t } from "../i18n/t";
import "./FirstPredictionGuide.css";

export const STAKE_SUCCESS_EVENT = "asset-oracle:stake-success";
export const GUIDE_KEY = "ao-first-prediction-v1";

type GuideState = "new" | "dismissed" | "done";

/** Pure: whether to show the walkthrough card. */
export function showGuide(state: GuideState, connected: boolean, page: string): boolean {
  return state === "new" && connected && (page === "Home" || page === "Discover");
}

function readState(): GuideState {
  try {
    const value = window.localStorage.getItem(GUIDE_KEY);
    return value === "dismissed" || value === "done" ? value : "new";
  } catch { return "dismissed"; }
}
function writeState(value: GuideState) {
  try { window.localStorage.setItem(GUIDE_KEY, value); } catch { /* ignore */ }
}

/**
 * First-prediction walkthrough (Milestone 2): three short steps for a connected wallet that has not predicted yet in
 * this browser. Closes for good after "Not now" or the first successful stake. Switch: "walkthrough".
 */
export default function FirstPredictionGuide({ connected, page, onOpenMarkets }: { connected: boolean; page: string; onOpenMarkets: () => void }) {
  const enabled = featureOn("walkthrough");
  const [state, setState] = useState<GuideState>(() => (enabled ? readState() : "dismissed"));
  const [celebrate, setCelebrate] = useState(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const onStake = () => {
      if (readState() !== "done") {
        writeState("done");
        setState("done");
        setCelebrate(true);
        window.setTimeout(() => setCelebrate(false), 8_000);
      }
    };
    window.addEventListener(STAKE_SUCCESS_EVENT, onStake);
    return () => window.removeEventListener(STAKE_SUCCESS_EVENT, onStake);
  }, [enabled]);

  if (celebrate) {
    return <div className="first-guide first-guide--done" role="status"><p>{t("guide.done")}</p></div>;
  }
  if (!enabled || !showGuide(state, connected, page)) return null;

  return (
    <aside className="first-guide" aria-labelledby="first-guide-title">
      <h2 id="first-guide-title">{t("guide.title")}</h2>
      <ol>
        <li>{t("guide.step1")}</li>
        <li>{t("guide.step2")}</li>
        <li>{t("guide.step3")}</li>
      </ol>
      <div className="first-guide-actions">
        {page !== "Discover" && <button type="button" className="primary-button" onClick={onOpenMarkets}>{t("guide.open")}</button>}
        <button type="button" className="secondary-button" onClick={() => { writeState("dismissed"); setState("dismissed"); }}>{t("guide.later")}</button>
      </div>
    </aside>
  );
}
