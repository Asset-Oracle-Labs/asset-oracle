import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAccount, useChainId, useSignMessage, useSwitchChain } from "wagmi";
import { ArrowDownLeft, ArrowUpRight, BadgePercent, Building2, Check, ExternalLink, Fingerprint, ShieldCheck, Wallet, X } from "lucide-react";
import { NETWORK } from "../config/network";
import { SUPPORTED_CHAINS } from "../config/chains";
import { isChainReleased } from "../config/chainGate";
import { productionChainById } from "../config/productionChainRegistry";
import { checkOwlletPaySession, getOwlletPayConfig, startOwlletPaySession } from "../markets/marketApi";
import { friendlyError } from "../utils/friendlyError";
import {
  OWLLET_FEE_PERCENT, OWLLET_READY_TIMEOUT_MS, isOwlletWidgetUrl, owlletFeeNaira, owlletWidgetSrc, parseOwlletMessage, type OwlletDirection,
} from "../utils/owlletPay";
import "./OwlletPay.css";

/** Owllet Pay's own logo (the green tile), the same one the site footer uses; not the Owllet wallet app's. */
const OWLLET_PAY_LOGO = "/partners/owllet-pay.webp";
const OWLLET_PAY_LOGO_RATIO = 286 / 344;

/**
 * Add money (naira to USDT) and Cash out (USDT to naira) with Owllet Pay, official partner, on BNB Smart Chain and
 * Base. Owllet's own widget opens in a sheet on the site; the money goes only between the user's bank and their own
 * wallet. Shows nothing until the backend has Owllet's keys.
 */

const QUICK_AMOUNTS = [5_000, 10_000, 25_000, 50_000] as const;
const naira = (amount: number) => `₦${amount.toLocaleString("en-NG")}`;
const shortChain = (chainId: number) => (chainId === 56 ? "BNB" : chainId === 8453 ? "Base" : `Chain ${chainId}`);
const chainLogo = (chainId: number) => SUPPORTED_CHAINS.find((chain) => chain.chainId === chainId)?.logo
  ?? (chainId === 56 ? "/logos/bnbchain.webp" : "/partners/base-square-blue.svg");

function OwlMark({ size = 16, className = "" }: { size?: number; className?: string }) {
  return <img className={`owl-mark ${className}`} src={OWLLET_PAY_LOGO} alt="" width={Math.round(size * OWLLET_PAY_LOGO_RATIO)} height={size} aria-hidden="true" />;
}

function useOwlletPay() {
  const config = useQuery({ queryKey: ["owllet-pay-config"], queryFn: getOwlletPayConfig, staleTime: 5 * 60_000, enabled: !NETWORK.isTestnet });
  const chainId = useChainId();
  // Owllet works on BNB Smart Chain and Base only, so it stays hidden until one of them is released (chainRelease.ts).
  const chains = config.data?.enabled ? config.data.chains.filter((chain) => isChainReleased(chain.chainId)) : [];
  return { available: chains.length > 0, chains, here: chains.find((chain) => chain.chainId === chainId) ?? null };
}

type Open = { direction: OwlletDirection; chainId: number; chainName: string; sessionId: string; widgetUrl: string; amountNaira: number | null };

/** Starts a session in the button's own tap (wallet sign-in needs a tap), then opens the sheet. */
function useOwlletLauncher() {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const signMessage = useCallback((message: string) => signMessageAsync({ message }), [signMessageAsync]);
  const [busy, setBusy] = useState<OwlletDirection | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState<Open | null>(null);

  async function launch(direction: OwlletDirection, chain: { chainId: number; name: string }, amountNaira: number | null = null) {
    if (!address) { setError("Connect your wallet first."); return; }
    setBusy(direction); setError("");
    try {
      const session = await startOwlletPaySession(address, chain.chainId, direction, signMessage, direction === "add" ? amountNaira : null);
      if (!isOwlletWidgetUrl(session.widgetUrl)) throw new Error("Owllet Pay couldn't be opened. Try again.");
      setOpen({ direction, chainId: chain.chainId, chainName: chain.name, sessionId: session.sessionId, widgetUrl: session.widgetUrl, amountNaira });
    } catch (err) {
      setError(friendlyError(err, "Owllet Pay couldn't be opened. Try again."));
    } finally { setBusy(null); }
  }
  return { address, busy, error, open, close: () => setOpen(null), launch };
}

/** A quiet naira mark: deep green ₦ on a white disc with a fine ring. */
function NairaIcon({ size = 26 }: { size?: number }) {
  return (
    <svg className="owl-naira" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15.25" fill="#FFFFFF" stroke="#D9E3DE" strokeWidth="1.5" />
      <g stroke="#0B6B45" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M11 22.5V9.5l10 13V9.5" />
        <path d="M8.6 14.2h14.8M8.6 17.8h14.8" strokeWidth="1.8" />
      </g>
    </svg>
  );
}

/** Naira → Owllet → USDT on the chosen chain, with a moving light along the line. */
function FlowStrip({ chainId, direction }: { chainId: number | null; direction: OwlletDirection }) {
  const ngn = (
    <span className="owl-flow-end">
      <NairaIcon />
      <span><strong>NGN</strong><small>Your bank</small></span>
    </span>
  );
  const usdt = (
    <span className="owl-flow-end">
      <span className="owl-usdt" aria-hidden="true">₮{chainId && <img src={chainLogo(chainId)} alt="" width={13} height={13} />}</span>
      <span><strong>USDT</strong><small>{chainId ? `Your wallet · ${shortChain(chainId)}` : "Your wallet"}</small></span>
    </span>
  );
  return (
    <div className="owl-flow" aria-hidden="true">
      {direction === "add" ? ngn : usdt}
      <span className="owl-flow-line"><span className="owl-flow-pulse" /><span className="owl-flow-hub"><OwlMark size={30} /></span></span>
      {direction === "add" ? usdt : ngn}
    </div>
  );
}

/** The Add money / Cash out card, shown in the pop-up that the Portfolio's funds banner opens. */
export function OwlletPayCard() {
  const { available, chains, here } = useOwlletPay();
  const { switchChain, isPending: switching } = useSwitchChain();
  const { address, busy, error, open, close, launch } = useOwlletLauncher();
  const [mode, setMode] = useState<OwlletDirection>("add");
  const [amount, setAmount] = useState<number | null>(null);
  if (!available || !address) return null;

  return (
    <section className="owl-scope owl-card" aria-labelledby="owl-card-title">
      <span className="owl-aurora" aria-hidden="true" />
      <div className="owl-card-top">
        <span className="owl-partner"><OwlMark size={18} /> Owllet Pay <i>Official partner</i></span>
        <div className="owl-mode" role="tablist" aria-label="Add money or cash out">
          <button type="button" role="tab" aria-selected={mode === "add"} className={mode === "add" ? "on" : ""} onClick={() => setMode("add")}>Add</button>
          <button type="button" role="tab" aria-selected={mode === "cashout"} className={mode === "cashout" ? "on" : ""} onClick={() => setMode("cashout")}>Cash out</button>
        </div>
      </div>

      <h2 id="owl-card-title">{mode === "add"
        ? <>Fund in <em className="owl-hl-brand">naira</em>, play in <em className="owl-hl-cyan">USDT</em></>
        : <>Cash out <em className="owl-hl-cyan">USDT</em> to your <em className="owl-hl-brand">bank</em></>}</h2>
      <p className="owl-lede">{mode === "add"
        ? "Pay by bank transfer and USDT lands in your own wallet, ready to predict."
        : "Send USDT from your wallet and get naira in any Nigerian bank account."}</p>

      <FlowStrip chainId={here?.chainId ?? null} direction={mode} />

      <div className="owl-field">
        <span className="owl-label">Network</span>
        <div className="owl-networks" role="radiogroup" aria-label="Network">
          {chains.map((chain) => (
            <button
              key={chain.chainId} type="button" role="radio" aria-checked={here?.chainId === chain.chainId}
              className={here?.chainId === chain.chainId ? "on" : ""} disabled={switching}
              onClick={() => { if (here?.chainId !== chain.chainId) switchChain({ chainId: chain.chainId }); }}
            >
              <img src={chainLogo(chain.chainId)} alt="" width={18} height={18} /> {shortChain(chain.chainId)}
              {here?.chainId === chain.chainId && <Check size={14} aria-hidden="true" />}
            </button>
          ))}
        </div>
        {!here && <p className="owl-hint">Owllet doesn't support Asset Chain yet. Pick BNB or Base to {mode === "add" ? "add money" : "cash out"}.</p>}
      </div>

      {mode === "add" && here && (
        <div className="owl-field">
          <span className="owl-label">Amount <small>optional, you can change it next</small></span>
          <div className="owl-amounts">
            {QUICK_AMOUNTS.map((value) => (
              <button key={value} type="button" className={amount === value ? "on" : ""} aria-pressed={amount === value} onClick={() => setAmount(amount === value ? null : value)}>
                {naira(value)}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="owl-fee">
        <BadgePercent size={16} aria-hidden="true" />
        <span>
          Owllet Pay charges <strong>{OWLLET_FEE_PERCENT}%</strong> on each {mode === "add" ? "naira to USDT exchange" : "USDT to naira exchange"}
          {mode === "add" && amount ? <>, about <strong>{naira(owlletFeeNaira(amount))}</strong> on {naira(amount)}</> : null}.
          {" "}You see the exact rate and total before you pay.
        </span>
      </p>

      <button
        type="button" className={`owl-cta ${mode}`} disabled={busy !== null || !here}
        onClick={() => { if (here) void launch(mode, here, mode === "add" ? amount : null); }}
      >
        {mode === "add" ? <ArrowDownLeft size={19} aria-hidden="true" /> : <ArrowUpRight size={19} aria-hidden="true" />}
        <span>{busy ? "Opening Owllet Pay…" : mode === "add" ? (amount ? `Add ${naira(amount)}` : "Add money") : "Cash out"}</span>
        <span className="owl-cta-mark"><OwlMark size={24} /></span>
      </button>

      <ul className="owl-trust">
        <li><Wallet size={14} aria-hidden="true" /> Straight to your wallet</li>
        <li><Building2 size={14} aria-hidden="true" /> Any Nigerian bank</li>
        <li><Fingerprint size={14} aria-hidden="true" /> ID check by Owllet</li>
      </ul>
      {error && <p className="owl-error" role="alert">{error}</p>}
      {open && <OwlletSheet {...open} address={address} onClose={close} />}
    </section>
  );
}

/** The Portfolio's small "Add / Withdraw funds" banner. The full Add money / Cash out card opens in a pop-up from it. */
export function OwlletFundsBanner() {
  const { available } = useOwlletPay();
  const { address } = useAccount();
  const [open, setOpen] = useState(false);
  if (!available || !address) return null;
  return (
    <div className="owl-scope owl-line owl-funds-line">
      <OwlMark size={22} />
      <span className="owl-line-copy"><strong>Need USDT?</strong> Add money in naira with Owllet Pay ({OWLLET_FEE_PERCENT}% fee).</span>
      <button type="button" className="owl-cta add small owl-funds-cta" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <span>Add / Withdraw funds</span>
      </button>
      {open && <OwlletFundsDialog onClose={() => setOpen(false)} />}
    </div>
  );
}

function OwlletFundsDialog({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    // Escape closes Owllet's own payment sheet first when it is open on top of this one.
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape" && !document.querySelector(".owl-sheet:not(.owl-funds-sheet)")) onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  return createPortal(
    // Only a tap on this backdrop itself closes it, not one that bubbles up from Owllet's payment sheet.
    <div className="owl-scope owl-backdrop" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="owl-sheet owl-funds-sheet" role="dialog" aria-modal="true" aria-labelledby="owl-funds-title">
        <span className="owl-grabber" aria-hidden="true" />
        <header className="owl-sheet-head">
          <div className="owl-sheet-titles"><h2 id="owl-funds-title">Add / Withdraw funds</h2></div>
          <button type="button" className="owl-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>
        <div className="owl-funds-body"><OwlletPayCard /></div>
      </section>
    </div>,
    document.body,
  );
}

/** A one-line "Add money" at the top of a market's stake panel. short: the wallet holds less than the stake needs. */
export function OwlletAddMoneyLine({ short = false }: { short?: boolean }) {
  const { available, here } = useOwlletPay();
  const { address, busy, error, open, close, launch } = useOwlletLauncher();
  if (!available || !address) return null;
  return (
    <div className={`owl-scope owl-line${short ? " is-short" : ""}`}>
      <OwlMark size={22} />
      <span className="owl-line-copy"><strong>{short ? "Short on USDT?" : "Need USDT?"}</strong> {here ? `Add money in naira with Owllet Pay (${OWLLET_FEE_PERCENT}% fee).` : "Switch to BNB or Base to add money in naira."}</span>
      {here && (
        <button type="button" className="owl-cta add small" disabled={busy !== null} onClick={() => void launch("add", here)}>
          <span>{busy ? "Opening…" : "Add money"}</span>
        </button>
      )}
      {error && <p className="owl-error" role="alert">{error}</p>}
      {open && <OwlletSheet {...open} address={address} onClose={close} />}
    </div>
  );
}

type Stage = "loading" | "slow" | "open" | "completed" | "failed";
const STEPS = ["Details", "Pay", "Confirming", "Done"] as const;

function stepFor(stage: Stage, status: string): number {
  if (stage === "completed") return STEPS.length;
  if (status === "processing") return 2;
  if (status === "awaiting_payment") return 1;
  return 0;
}

function OwlletSheet({ direction, chainId, chainName, sessionId, widgetUrl, amountNaira, address, onClose }: Open & { address: string; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [stage, setStage] = useState<Stage>("loading");
  const [status, setStatus] = useState("");
  const [reloads, setReloads] = useState(0);
  const [kycNote, setKycNote] = useState(false);
  const [result, setResult] = useState<{ fiatAmount: string | null; cryptoAmount: string | null; txHash: string | null } | null>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const theme = typeof document !== "undefined" && document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const src = owlletWidgetSrc(widgetUrl, theme);
  const title = direction === "add" ? "Add money" : "Cash out";
  const step = stepFor(stage, status);
  const explorer = productionChainById(chainId)?.explorerUrl;

  useEffect(() => {
    function onMessage(event: MessageEvent) {
      if (frame.current && event.source !== frame.current.contentWindow) return;
      const message = parseOwlletMessage(event.origin, event.data);
      if (!message) return;
      if (message.kind === "ready") setStage((current) => (current === "loading" || current === "slow" ? "open" : current));
      else if (message.kind === "status") setStatus(message.status);
      else if (message.kind === "completed") {
        setStage("completed");
        void checkOwlletPaySession(address, sessionId).then(setResult).catch(() => undefined);
        void queryClient.invalidateQueries();
      } else if (message.kind === "failed") setStage("failed");
      else if (message.kind === "kyc_required") setKycNote(true);
    }
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [address, sessionId, queryClient]);

  useEffect(() => {
    if (stage !== "loading") return undefined;
    const timer = window.setTimeout(() => setStage("slow"), OWLLET_READY_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [stage, reloads]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [onClose]);

  const shownAmount = direction === "add"
    ? (result?.cryptoAmount ? `${result.cryptoAmount} USDT` : amountNaira ? naira(amountNaira) : null)
    : (result?.fiatAmount ? `₦${Number(result.fiatAmount).toLocaleString("en-NG")}` : null);

  return createPortal(
    <div className="owl-scope owl-backdrop" onClick={onClose}>
      <section className="owl-sheet" role="dialog" aria-modal="true" aria-labelledby="owl-sheet-title" onClick={(event) => event.stopPropagation()}>
        <span className="owl-grabber" aria-hidden="true" />
        <header className="owl-sheet-head">
          <span className="owl-duo" aria-hidden="true">
            <img src="/brand-mark.png" alt="" width={22} height={21} />
            <span className="owl-duo-x">×</span>
            <OwlMark size={22} />
          </span>
          <div className="owl-sheet-titles">
            <h2 id="owl-sheet-title">{title}</h2>
            <p><img src={chainLogo(chainId)} alt="" width={13} height={13} /> USDT on {chainName} · {OWLLET_FEE_PERCENT}% Owllet Pay fee</p>
          </div>
          <button type="button" className="owl-close" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </header>

        <ol className="owl-steps" aria-label="Progress">
          {STEPS.map((label, index) => (
            <li key={label} className={index < step ? "done" : index === step ? "now" : ""} aria-current={index === step ? "step" : undefined}>
              <span className="owl-step-dot">{index < step ? <Check size={11} aria-hidden="true" /> : index + 1}</span>
              <span>{label}</span>
            </li>
          ))}
        </ol>

        {kycNote && stage !== "completed" && <p className="owl-note" role="status"><Fingerprint size={15} aria-hidden="true" /> Owllet needs a quick ID check for this amount. Follow the steps below.</p>}

        <div className="owl-stage">
          {stage === "completed" ? (
            <div className="owl-done" role="status">
              <span className="owl-burst" aria-hidden="true"><span /><span /><span /><span /><span /><span /><span /><span /></span>
              <span className="owl-done-check"><Check size={34} strokeWidth={3} aria-hidden="true" /></span>
              <strong>{direction === "add" ? "Money added" : "Cash out sent"}</strong>
              {shownAmount && <span className="owl-done-amount">{shownAmount}</span>}
              <p>{direction === "add" ? "Your USDT is on its way to your wallet. It shows in your balance once it lands." : "Your naira is on its way to your bank."}</p>
              {result?.txHash && explorer && (
                <a className="owl-done-link" href={`${explorer}/tx/${result.txHash}`} target="_blank" rel="noopener noreferrer">View transaction <ExternalLink size={13} aria-hidden="true" /></a>
              )}
              <div className="owl-done-actions">
                {direction === "add" && <a className="owl-cta add" href="/discover">Start predicting</a>}
                <button type="button" className="owl-ghost" onClick={onClose}>Done</button>
              </div>
            </div>
          ) : (
            <>
              <iframe
                key={reloads}
                ref={frame}
                className={stage === "loading" || stage === "slow" ? "owl-frame is-loading" : "owl-frame"}
                src={src}
                title={`Owllet Pay ${title}`}
                allow="camera; clipboard-write"
                referrerPolicy="strict-origin"
              />
              {(stage === "loading" || stage === "slow") && (
                <div className="owl-loading" aria-live="polite">
                  <span className="owl-orbit"><OwlMark size={48} /></span>
                  {stage === "loading" ? <span>Opening Owllet Pay…</span> : (
                    <>
                      <span>Owllet Pay is taking long to open.</span>
                      <button type="button" className="owl-ghost" onClick={() => { setStage("loading"); setReloads((count) => count + 1); }}>Reload</button>
                    </>
                  )}
                </div>
              )}
              {stage === "failed" && <p className="owl-note failed" role="alert">This payment didn't go through or expired. Close this and try again. If you already paid, contact support.</p>}
            </>
          )}
        </div>
        <p className="owl-sheet-foot"><ShieldCheck size={13} aria-hidden="true" /> Owllet Pay handles the bank transfer and ID checks. Asset Oracle never holds your money or bank details.</p>
      </section>
    </div>,
    document.body,
  );
}
