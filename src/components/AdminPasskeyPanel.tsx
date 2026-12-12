import { useCallback, useEffect, useRef, useState } from "react";
import { FingerprintPattern as Fingerprint } from "lucide-react";
import { browserSupportsWebAuthn } from "@simplewebauthn/browser";
import {
  addAdminPasskey,
  confirmAdminPasskey,
  getAdminPasskeyStatus,
  PasskeyApiError,
  removeAdminPasskey,
  type AdminSession,
} from "../markets/adminPasskeyApi";
import { getWalletSession, subscribeWalletSession } from "../markets/marketApi";
import {
  guessDeviceName,
  passkeyGate,
  PASSKEY_REQUIRED_EVENT,
  shortDate,
  type AdminPasskeyStatus,
  type PasskeyGate,
} from "../utils/adminPasskeys";
import "./OwnerHealthPanel.css";
import "./OwnerWalletChangePanel.css";

type Props = {
  address?: string;
  /** Signs in with the wallet if needed (AdminDashboard's authenticate). */
  authenticate: () => Promise<AdminSession>;
  /** Tells the dashboard whether to show its tools ("confirm" hides them until the check is done). */
  onGateChange: (gate: PasskeyGate) => void;
  /** Show the panel only while the check is pending (top of the Admin page). The full panel is under Settings → Control. */
  lockedOnly?: boolean;
};

/**
 * The owner's fingerprint (or face) check. After the first device is added, the server refuses owner tools until
 * the device confirms each sign-in, so the wallet alone is no longer enough. Devices are passkeys saved on the phone or
 * computer (or in its password manager), so a second device is the backup.
 */
export default function AdminPasskeyPanel({ address, authenticate, onGateChange, lockedOnly = false }: Props) {
  const [status, setStatus] = useState<AdminPasskeyStatus | null>(null);
  const [label, setLabel] = useState(() => (typeof navigator === "undefined" ? "This device" : guessDeviceName(navigator.userAgent)));
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [removing, setRemoving] = useState("");
  const supported = typeof window !== "undefined" && browserSupportsWebAuthn();
  const loadId = useRef(0);

  // Reads the status with the stored sign-in only, so opening the page never asks for a wallet signature.
  const load = useCallback(async () => {
    const id = ++loadId.current;
    const session = address ? getWalletSession(address) : null;
    if (!address || !session) {
      setStatus(null);
      return;
    }
    try {
      const next = await getAdminPasskeyStatus({ address, token: session.token });
      if (id === loadId.current) setStatus(next);
    } catch (caught) {
      // An older backend has no passkey routes (404); a signed-out wallet gets 401. Neither has a check to show.
      if (id !== loadId.current) return;
      if (caught instanceof PasskeyApiError && (caught.status === 404 || caught.status === 401)) setStatus(null);
    }
  }, [address]);

  useEffect(() => {
    void load();
    const unsubscribe = subscribeWalletSession(() => void load());
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    window.addEventListener(PASSKEY_REQUIRED_EVENT, onFocus);
    return () => {
      unsubscribe();
      window.removeEventListener("focus", onFocus);
      window.removeEventListener(PASSKEY_REQUIRED_EVENT, onFocus);
    };
  }, [load]);

  const gate = passkeyGate(status);
  useEffect(() => onGateChange(gate), [gate, onGateChange]);

  async function run(kind: string, action: (session: AdminSession) => Promise<AdminPasskeyStatus>, done: string) {
    setBusy(kind);
    setError("");
    setNotice("");
    try {
      const session = await authenticate();
      setStatus(await action(session));
      setNotice(done);
    } catch (caught) {
      setError(caught instanceof Error && caught.message ? caught.message : "That didn't work. Try again.");
      void load();
    } finally {
      setBusy("");
      setRemoving("");
    }
  }

  if (!status || !status.available) return null;
  if (lockedOnly && gate !== "confirm") return null;

  const count = status.passkeys.length;
  const addForm = status.canAdd && (
    <div className="owner-health-block owner-change-form">
      <h3>{count === 0 ? "Add your fingerprint" : "Add another device"}</h3>
      <label htmlFor="admin-passkey-name">Name for this device</label>
      <input id="admin-passkey-name" type="text" maxLength={40} autoComplete="off" value={label} onChange={(event) => setLabel(event.target.value)} />
      <p className="site-note">
        {count === 0
          ? "Your phone or computer will ask for your fingerprint, face or screen lock. After this, owner tools also need this device, not only the wallet."
          : "Use a different phone or computer, or a security key, so you aren't locked out if one is lost."}
      </p>
      <div>
        <button type="button" className="primary-button" disabled={Boolean(busy) || !supported}
          onClick={() => void run("add", (session) => addAdminPasskey(session, label), "Device added. Owner tools now need your fingerprint or face.")}>
          <Fingerprint size={16} /> {busy === "add" ? "Waiting for your device…" : count === 0 ? "Add fingerprint" : "Add this device"}
        </button>
      </div>
    </div>
  );

  return (
    <section className="owner-health owner-change" aria-label="Fingerprint check">
      <div className="owner-health-head">
        <div>
          <span className="eyebrow">FINGERPRINT CHECK</span>
          <p className="market-description">
            {gate === "setup" && "Owner tools work with the wallet alone today. Add your fingerprint or face so a stolen wallet key isn't enough to use them."}
            {gate === "confirm" && "Confirm it's you with your fingerprint or face to open the owner tools for this sign-in."}
            {gate === "ready" && "Owner tools need the wallet and your fingerprint or face. Confirmed for this sign-in."}
          </p>
        </div>
        <span className={`owner-health-pill is-${gate === "ready" ? "ok" : gate === "confirm" ? "bad" : "warn"}`}>
          {gate === "ready" ? "On" : gate === "confirm" ? "Locked" : "Off"}
        </span>
      </div>

      {!supported && <p role="alert">This browser can't use fingerprints or passkeys. Open the admin page in an up-to-date browser on your phone or computer.</p>}

      {status.recoveryUntil && (
        <p role="status" className="site-note">
          <span className="owner-health-pill is-warn">Recovery open</span>{" "}
          Until {shortDate(status.recoveryUntil)}, the owner wallet alone can add or remove devices. Once your new device is added, remove the recovery setting on the backend.
        </p>
      )}

      {gate === "confirm" && (
        <div className="owner-health-block">
          <button type="button" className="primary-button" disabled={Boolean(busy) || !supported}
            onClick={() => void run("confirm", confirmAdminPasskey, "Confirmed. The owner tools are open for this sign-in.")}>
            <Fingerprint size={16} /> {busy === "confirm" ? "Waiting for your device…" : "Confirm with fingerprint"}
          </button>
          <p className="site-note">Lost every device? Turn on the recovery setting on the backend, and the owner wallet alone can add a new device for up to 24 hours.</p>
        </div>
      )}

      {error && <p role="alert">{error}</p>}
      {notice && !error && <p role="status">{notice}</p>}

      {count > 0 && (
        <section className="owner-health-block">
          <h3>Devices</h3>
          <div className="owner-health-table" role="table">
            {status.passkeys.map((passkey) => (
              <div className="owner-health-row" role="row" key={passkey.id}>
                <span role="cell">{passkey.label}</span>
                <span role="cell" className={`owner-health-pill is-${passkey.synced ? "ok" : "warn"}`}>{passkey.synced ? "Synced" : "This device only"}</span>
                <span role="cell" className="site-note">Added {shortDate(passkey.createdAt)} · last used {shortDate(passkey.lastUsedAt)}</span>
                <span role="cell">
                  {status.canRemove && (removing === passkey.id ? (
                    <>
                      <button type="button" className="secondary-button" disabled={Boolean(busy)}
                        onClick={() => void run(`remove:${passkey.id}`, (session) => removeAdminPasskey(session, passkey.id), "Device removed. Other sign-ins need to confirm again.")}>
                        {busy === `remove:${passkey.id}` ? "Removing…" : "Yes, remove"}
                      </button>{" "}
                      <button type="button" className="secondary-button" disabled={Boolean(busy)} onClick={() => setRemoving("")}>Keep</button>
                    </>
                  ) : (
                    <button type="button" className="secondary-button" disabled={Boolean(busy)} onClick={() => setRemoving(passkey.id)}>Remove</button>
                  ))}
                </span>
              </div>
            ))}
          </div>
          {count === 1 && <p className="site-note">Add a second device as a backup. With only one, losing it locks you out of the owner tools until you use the recovery setting.</p>}
        </section>
      )}

      {addForm}
    </section>
  );
}
