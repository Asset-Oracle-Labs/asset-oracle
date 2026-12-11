import "./RiskNotice.css";
import { useState } from "react";
import { useAccount } from "wagmi";
import { ShieldAlert } from "lucide-react";
import { RISK_NOTICE_KEY, riskNoticeAccepted } from "../utils/responsiblePlay";
import { t } from "../i18n/t";

function storage(): Storage | null {
  try { return window.localStorage; } catch { return null; }
}

/**
 * The first time a wallet connects in this browser: confirm you are 18 or older and understand you can lose your stake.
 * Nothing else on the page is blocked before connecting.
 */
export default function RiskNotice() {
  const { isConnected } = useAccount();
  const [accepted, setAccepted] = useState(() => riskNoticeAccepted(typeof window === "undefined" ? null : storage()));
  const [checked, setChecked] = useState(false);
  if (!isConnected || accepted) return null;
  return (
    <div className="risk-notice-backdrop" role="dialog" aria-modal="true" aria-labelledby="risk-notice-title">
      <div className="risk-notice">
        <ShieldAlert size={28} aria-hidden="true" />
        <h2 id="risk-notice-title">{t("risk.title")}</h2>
        <ul>
          <li><strong>{t("risk.age")}</strong></li>
          <li><strong>{t("risk.loss")}</strong></li>
          <li>{t("risk.limits")}</li>
          <li>{t("risk.legal")}</li>
        </ul>
        <label className="risk-notice-check">
          <input type="checkbox" checked={checked} onChange={(event) => setChecked(event.target.checked)} />
          {t("risk.confirm")}
        </label>
        <button className="primary-button" type="button" disabled={!checked} onClick={() => {
          try { storage()?.setItem(RISK_NOTICE_KEY, "yes"); } catch { /* private mode: ask again next time */ }
          setAccepted(true);
        }}>{t("risk.continue")}</button>
      </div>
    </div>
  );
}
