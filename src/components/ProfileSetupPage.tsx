import "./ProfileSetupPage.css";
import { useEffect, useRef, useState } from "react";
import { CheckCircle2, ShieldAlert, UserRound } from "lucide-react";
import {
  checkProfileNames, ensureWalletSession, saveProfileSetup, type NameCheck, type WalletProfile,
} from "../markets/marketApi";
import { codeProblem, CODE_MAX, suggestCode, usernameProblem, USERNAME_MAX } from "../utils/profileRules";
import { RISK_NOTICE_KEY } from "../utils/responsiblePlay";
import { t } from "../i18n/t";

type Props = {
  address: string;
  profile: WalletProfile;
  /** Owner wallet: may use team names such as Dreazy. */
  isOwner: boolean;
  /** A referral code from an invite link, filled in for them. */
  linkReferralCode: string;
  signWalletMessage: (message: string) => Promise<string>;
  isCurrentWallet: () => boolean;
  onSaved: (profile: WalletProfile, referralNote: string | null, referrerSent: boolean) => void;
  onDisconnect: () => void;
};

type FieldState = { tone: "idle" | "checking" | "good" | "bad"; text: string };
const IDLE: FieldState = { tone: "idle", text: "" };

/**
 * The setup page every wallet passes once, right after connecting (owner, 21 Dec 2026): a username, a referral
 * code (5 to 8 letters or numbers), who referred you, and on mainnet the 18+ confirmation. It can't be skipped;
 * after saving, later visits go straight in.
 */
export default function ProfileSetupPage({ address, profile, isOwner, linkReferralCode, signWalletMessage, isCurrentWallet, onSaved, onDisconnect }: Props) {
  const needsCode = !profile.teamWallet;
  const hasName = Boolean(profile.username);
  const [username, setUsername] = useState(profile.username ?? "");
  const [code, setCode] = useState("");
  const [codeEdited, setCodeEdited] = useState(false);
  const [referrer, setReferrer] = useState(profile.referrerSet || !needsCode ? "" : linkReferralCode);
  const [adult, setAdult] = useState(false);
  const [nameState, setNameState] = useState<FieldState>(IDLE);
  const [codeState, setCodeState] = useState<FieldState>(IDLE);
  const [refState, setRefState] = useState<FieldState>(IDLE);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const showReferrer = needsCode && !profile.referrerSet && profile.canAddReferrer;
  const fromLink = Boolean(linkReferralCode) && referrer.trim().toUpperCase() === linkReferralCode.trim().toUpperCase();

  // Live checks, a moment after typing stops. Rules first (instant), then the server says free or taken.
  const latest = useRef(0);
  useEffect(() => {
    const ticket = ++latest.current;
    const nameProblem = hasName ? null : username ? usernameProblem(username, isOwner) : null;
    const theCodeProblem = needsCode && code ? codeProblem(code) : null;
    setNameState(hasName ? IDLE : !username ? IDLE : nameProblem ? { tone: "bad", text: nameProblem } : { tone: "checking", text: "Checking…" });
    setCodeState(!needsCode || !code ? IDLE : theCodeProblem ? { tone: "bad", text: theCodeProblem } : { tone: "checking", text: "Checking…" });
    setRefState(!showReferrer || !referrer.trim() ? IDLE : { tone: "checking", text: "Checking…" });
    const query: { address: string; username?: string; code?: string; referrer?: string } = { address };
    if (!hasName && username && !nameProblem) query.username = username.trim();
    if (needsCode && code && !theCodeProblem) query.code = code.trim();
    if (showReferrer && referrer.trim()) query.referrer = referrer.trim();
    if (!query.username && !query.code && !query.referrer) return;
    const timer = window.setTimeout(() => {
      checkProfileNames(query).then((result) => {
        if (ticket !== latest.current) return;
        const view = (check: NameCheck | undefined, good: string): FieldState =>
          !check ? IDLE : check.ok ? { tone: "good", text: good } : { tone: "bad", text: check.error ?? "Not available." };
        if (query.username) setNameState(view(result.username, `@${query.username} is available.`));
        if (query.code) setCodeState(view(result.code, `${query.code.toUpperCase()} is yours if you save now.`));
        if (query.referrer) setRefState(view(result.referrer, result.referrer?.username ? `@${result.referrer.username} invited you. Thanks for joining through them.` : "Code found."));
      }).catch(() => {
        if (ticket !== latest.current) return;
        // The server decides on save; don't block typing if the check can't be reached.
        if (query.username) setNameState(IDLE);
        if (query.code) setCodeState(IDLE);
        if (query.referrer) setRefState(IDLE);
      });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [address, username, code, referrer, hasName, needsCode, showReferrer, isOwner]);

  function changeUsername(value: string) {
    setUsername(value);
    if (!codeEdited && needsCode) setCode(suggestCode(value));
  }

  const nameReady = hasName || (Boolean(username.trim()) && nameState.tone !== "bad" && !usernameProblem(username, isOwner));
  const codeReady = !needsCode || (Boolean(code.trim()) && codeState.tone !== "bad" && !codeProblem(code));
  const refReady = !showReferrer || !referrer.trim() || refState.tone !== "bad";
  const adultReady = !profile.adultConfirmationNeeded || adult;
  const canSave = nameReady && codeReady && refReady && adultReady && !saving;

  async function save() {
    if (!canSave) return;
    setSaving(true);
    setFormError("");
    try {
      await ensureWalletSession(address, signWalletMessage, isCurrentWallet);
      if (!isCurrentWallet()) return;
      const result = await saveProfileSetup({
        address,
        username: username.trim(),
        referralCode: needsCode ? code.trim() : null,
        referrerCode: showReferrer && referrer.trim() ? referrer.trim() : null,
        adultConfirmed: profile.adultConfirmationNeeded ? adult : false,
      });
      if (!isCurrentWallet()) return;
      if (!result.ok) {
        if (result.field === "username") setNameState({ tone: "bad", text: result.error });
        else if (result.field === "code") setCodeState({ tone: "bad", text: result.error });
        else if (result.field === "referrer") setRefState({ tone: "bad", text: result.error });
        else setFormError(result.error);
        return;
      }
      if (profile.adultConfirmationNeeded) {
        try { window.localStorage.setItem(RISK_NOTICE_KEY, "yes"); } catch { /* private mode: the 18+ notice may ask again */ }
      }
      onSaved(result.profile, result.referralNote, Boolean(showReferrer && referrer.trim()));
    } catch (error) {
      if (isCurrentWallet()) setFormError(error instanceof Error ? error.message : "Saving failed. Try again.");
    } finally {
      setSaving(false);
    }
  }

  const hint = (state: FieldState, idle: string, id: string) => (
    <p id={id} className={`profile-setup-hint is-${state.tone}`} role={state.tone === "bad" ? "alert" : undefined}>
      {state.tone === "good" && <CheckCircle2 size={14} aria-hidden="true" />}
      {state.text || idle}
    </p>
  );

  return (
    <div className="profile-setup-backdrop" role="dialog" aria-modal="true" aria-labelledby="profile-setup-title">
      <form className="profile-setup" onSubmit={(event) => { event.preventDefault(); void save(); }} noValidate>
        <div className="profile-setup-head">
          <span className="profile-setup-icon"><UserRound size={22} aria-hidden="true" /></span>
          <div>
            <span className="eyebrow">WALLET CONNECTED</span>
            <h2 id="profile-setup-title">{hasName ? "Pick your referral code" : "Set up your profile"}</h2>
            <p>{needsCode
              ? "Pick a username and a referral code. Friends who type your code when they join count as your referrals."
              : "Pick the username people see for this wallet."}</p>
          </div>
        </div>

        {!hasName && <>
          <label htmlFor="profile-username">Username</label>
          <input id="profile-username" value={username} onChange={(event) => changeUsername(event.target.value)} maxLength={USERNAME_MAX + 5}
            placeholder="e.g. chidi_k" autoComplete="off" autoCapitalize="off" spellCheck={false} aria-describedby="profile-username-hint" autoFocus />
          {hint(nameState, `3 to ${USERNAME_MAX} letters, numbers or _. Shown on leaderboards.`, "profile-username-hint")}
        </>}

        {needsCode && <>
          <label htmlFor="profile-code">Your referral code</label>
          <input id="profile-code" value={code} onChange={(event) => { setCode(event.target.value.toUpperCase()); setCodeEdited(true); }} maxLength={CODE_MAX + 4}
            placeholder="e.g. CHIDI" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="profile-code-hint" />
          {hint(codeState, `5 to ${CODE_MAX} letters or numbers. People type it when they join. It can't be changed later.`, "profile-code-hint")}
        </>}

        {showReferrer && <>
          <label htmlFor="profile-referrer">Who referred you? <span className="profile-setup-optional">(optional)</span></label>
          <input id="profile-referrer" value={referrer} onChange={(event) => setReferrer(event.target.value.toUpperCase())} maxLength={64}
            placeholder="Their code, e.g. ADA2024" autoComplete="off" autoCapitalize="characters" spellCheck={false} aria-describedby="profile-referrer-hint" />
          {hint(refState, fromLink ? "Filled in from the link you opened." : "Leave it empty if nobody invited you.", "profile-referrer-hint")}
        </>}

        {profile.adultConfirmationNeeded && (
          <div className="profile-setup-risk">
            <div className="profile-setup-risk-title"><ShieldAlert size={18} aria-hidden="true" /><strong>{t("risk.title")}</strong></div>
            <ul>
              <li><strong>{t("risk.age")}</strong></li>
              <li><strong>{t("risk.loss")}</strong></li>
              <li>{t("risk.limits")}</li>
              <li>{t("risk.legal")}</li>
            </ul>
            <label className="profile-setup-check">
              <input type="checkbox" checked={adult} onChange={(event) => setAdult(event.target.checked)} />
              {t("risk.confirm")}
            </label>
          </div>
        )}

        {formError && <p className="profile-setup-error" role="alert">{formError}</p>}
        <button className="primary-button" type="submit" disabled={!canSave}>{saving ? "Check your wallet…" : "Continue"}</button>
        <p className="profile-setup-foot">
          Saving asks your wallet to sign a short message once. No transaction, no fee.{" "}
          <button type="button" className="text-action" onClick={onDisconnect}>Use another wallet</button>
        </p>
      </form>
    </div>
  );
}
