import { useEffect, useState } from "react";
import { LOGO_MARK_SRC } from "../assets/logoData";
import { createPortal } from "react-dom";
import { Share2, Download, X } from "lucide-react";
import { encodeQr } from "../utils/qr";
import { SITE_URL } from "../config/env";
import { FEE_TOKEN_SYMBOL } from "../contracts/assetOracle";
import { useSignMessage } from "wagmi";
import { uploadShareCard } from "../markets/marketApi";

/**
 * Share cards: a 1080×1350 image of a prediction or a win, drawn in the browser on a canvas. It carries the
 * person's referral link as text and as a QR code. Save image and Share store it on the server (until a day after the market settles, at most 10 days) and
 * open its own page, which downloads it or shares it anywhere, and shows the card as the preview of a posted link.
 */

export type ShareCardData = {
  kind: "prediction" | "win";
  marketId: string;
  question: string;
  category?: string;
  side: "YES" | "NO";
  staked: string;
  /** Prediction: estimated payout if right. Win: amount paid out. */
  payout: string;
  /** Numeric amounts (the strings above are formatted for display). */
  stakedValue?: number;
  payoutValue?: number;
  /** Prediction: nobody is on the other side yet, so there is no profit to show. */
  firstIn?: boolean;
  /** Prediction: the payout on the last card this wallet shared for this market, when the new one is higher. */
  previousPayout?: number | null;
  oddsYes?: number | null;
  pool?: string | null;
  closesAt?: number | null;
  evidenceSource?: string | null;
};

const W = 1080;
const H = 1350;
const C = { bg: "#071A24", bg2: "#0A2631", glow: "#0E3A47", surface: "#0B2A35", accent: "#12D9F5", teal: "#00B8A9", highlight: "#63F3FF", text: "#F2FCFF", muted: "#8DA9B3" };
const SANS = "'Bricolage Grotesque', sans-serif";
const MONO = "ui-monospace, 'SFMono-Regular', Menlo, Consolas, monospace";

function referralLink(address: string | undefined, marketId: string): string {
  try {
    const saved = address ? window.localStorage.getItem("asset-oracle-referral-link:" + address.toLowerCase()) : null;
    if (saved) {
      const url = new URL(saved);
      url.pathname = `/markets/${marketId}`;
      return url.toString();
    }
  } catch { /* storage unavailable */ }
  return `${SITE_URL}/markets/${marketId}`;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width <= maxWidth || !line) line = test;
    else { lines.push(line); line = word; }
  }
  if (line) lines.push(line);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (ctx.measureText(`${last}…`).width > maxWidth && last.length > 1) last = last.slice(0, -1);
    kept[maxLines - 1] = `${last}…`;
    return kept;
  }
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = src;
  });
}

function drawGlobe(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(99,243,255,.22)";
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = "rgba(18,217,245,.16)";
  for (const rx of [0.45, 0.82]) { ctx.beginPath(); ctx.ellipse(cx, cy, r * rx, r, 0, 0, Math.PI * 2); ctx.stroke(); }
  for (const ry of [0.34, 0.67]) { ctx.beginPath(); ctx.ellipse(cx, cy, r, r * ry, 0, 0, Math.PI * 2); ctx.stroke(); }
  ctx.setLineDash([4, 16]);
  ctx.strokeStyle = "rgba(0,184,169,.35)";
  ctx.beginPath(); ctx.arc(cx, cy, r * 1.13, 0, Math.PI * 2); ctx.stroke();
  ctx.restore();
}

function drawQr(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number) {
  ctx.fillStyle = C.text;
  roundRect(ctx, x, y, size, size, 18); ctx.fill();
  try {
    const matrix = encodeQr(text);
    const pad = 12;
    const cell = (size - pad * 2) / (matrix.length + 2);
    ctx.fillStyle = C.bg;
    matrix.forEach((row, my) => row.forEach((dark, mx) => {
      if (dark) ctx.fillRect(Math.floor(x + pad + (mx + 1) * cell), Math.floor(y + pad + (my + 1) * cell), Math.ceil(cell), Math.ceil(cell));
    }));
  } catch { /* link too long for a code: the printed link still works */ }
}

export async function drawShareCard(canvas: HTMLCanvasElement, data: ShareCardData, link: string): Promise<void> {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  try { await Promise.all([document.fonts.load(`800 76px ${SANS}`), document.fonts.load(`600 40px ${SANS}`)]); } catch { /* fallback fonts */ }
  const logo = await loadImage(LOGO_MARK_SRC);

  // Background and globe.
  const bg = ctx.createRadialGradient(W, 0, 0, W, 0, W * 1.25);
  bg.addColorStop(0, C.glow); bg.addColorStop(0.45, C.bg2); bg.addColorStop(1, C.bg);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  drawGlobe(ctx, data.kind === "win" ? W / 2 : W - 40, data.kind === "win" ? 520 : 150, data.kind === "win" ? 470 : 380);

  // Header.
  if (logo) ctx.drawImage(logo, 84, 80, 72, 68);
  ctx.fillStyle = C.text; ctx.font = `800 26px ${SANS}`; ctx.textBaseline = "alphabetic";
  ctx.fillText("ASSET ORACLE", 174, 110);
  ctx.fillStyle = C.muted; ctx.font = `500 15px ${MONO}`;
  ctx.fillText("REAL-WORLD TRUTH · ON-CHAIN", 174, 138);
  const chip = data.kind === "win" ? "SETTLED ON-CHAIN" : (data.category ?? "MARKET").toUpperCase();
  ctx.font = `700 16px ${MONO}`;
  const chipW = ctx.measureText(chip).width + 40;
  roundRect(ctx, W - 84 - chipW, 86, chipW, 46, 23);
  if (data.kind === "win") { ctx.fillStyle = C.highlight; ctx.fill(); ctx.fillStyle = C.bg; }
  else { ctx.fillStyle = "rgba(7,26,36,.6)"; ctx.fill(); ctx.strokeStyle = "rgba(99,243,255,.35)"; ctx.lineWidth = 1.5; ctx.stroke(); ctx.fillStyle = C.highlight; }
  ctx.fillText(chip, W - 84 - chipW + 20, 115);

  if (data.kind === "prediction") {
    ctx.fillStyle = C.teal; ctx.font = `700 18px ${MONO}`;
    ctx.fillText("MY PREDICTION", 84, 300);
    ctx.fillStyle = C.text; ctx.font = `800 72px ${SANS}`;
    const lines = wrap(ctx, data.question, 900, 3);
    lines.forEach((line, i) => ctx.fillText(line, 84, 384 + i * 78));
    const top = 384 + lines.length * 78 + 30;

    // Side orb.
    const cx = 84 + 150; const cy = top + 150;
    ctx.save();
    ctx.shadowColor = "rgba(18,217,245,.45)"; ctx.shadowBlur = 80;
    const orb = ctx.createRadialGradient(cx - 50, cy - 60, 10, cx, cy, 150);
    orb.addColorStop(0, "#1D6675"); orb.addColorStop(0.6, C.surface); orb.addColorStop(1, C.bg);
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(cx, cy, 150, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.strokeStyle = "rgba(99,243,255,.55)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 150, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = data.side === "YES" ? C.accent : C.highlight; ctx.font = `800 116px ${SANS}`; ctx.textAlign = "center";
    ctx.fillText(data.side, cx, cy + 30);
    ctx.fillStyle = C.muted; ctx.font = `500 15px ${MONO}`; ctx.fillText("MY SIDE", cx, cy + 72);
    ctx.textAlign = "left";

    const sx = 84 + 300 + 56;
    ctx.fillStyle = C.muted; ctx.font = `500 16px ${MONO}`; ctx.fillText("STAKED", sx, top + 74);
    ctx.fillStyle = C.text; ctx.font = `800 52px ${SANS}`; ctx.fillText(`${data.staked} ${FEE_TOKEN_SYMBOL}`, sx, top + 132);
    // The payout is a snapshot: it moves as others stake until the market closes, so the card says so.
    if (data.firstIn) {
      ctx.fillStyle = C.muted; ctx.font = `500 16px ${MONO}`; ctx.fillText("FIRST IN", sx, top + 198);
      ctx.fillStyle = C.highlight; ctx.font = `800 44px ${SANS}`; ctx.fillText("Payout grows", sx, top + 252);
      ctx.fillStyle = C.muted; ctx.font = `400 20px ${SANS}`; ctx.fillText("as others take the other side", sx, top + 290);
    } else {
      ctx.fillStyle = C.muted; ctx.font = `500 16px ${MONO}`; ctx.fillText("PAYOUT IF RIGHT · NOW", sx, top + 198);
      ctx.fillStyle = C.highlight; ctx.font = `800 52px ${SANS}`; ctx.fillText(`≈ ${data.payout} ${FEE_TOKEN_SYMBOL}`, sx, top + 256);
      const note = data.previousPayout
        ? `Up from ${data.previousPayout.toLocaleString(undefined, { maximumFractionDigits: 2 })} ${FEE_TOKEN_SYMBOL} · can change until close`
        : "Can change until the market closes";
      ctx.fillStyle = data.previousPayout ? C.accent : C.muted; ctx.font = `${data.previousPayout ? 600 : 400} 20px ${SANS}`; ctx.fillText(note, sx, top + 294);
    }

    // Odds bar.
    const by = top + 360;
    if (data.oddsYes !== null && data.oddsYes !== undefined) {
      ctx.font = `700 17px ${MONO}`;
      ctx.fillStyle = C.accent; ctx.fillText(`YES ${data.oddsYes}%`, 84, by);
      ctx.fillStyle = C.muted; ctx.textAlign = "right"; ctx.fillText(`NO ${100 - data.oddsYes}%`, W - 84, by); ctx.textAlign = "left";
      ctx.fillStyle = "rgba(141,169,179,.18)"; roundRect(ctx, 84, by + 16, W - 168, 14, 7); ctx.fill();
      const bar = ctx.createLinearGradient(84, 0, 84 + (W - 168) * data.oddsYes / 100, 0);
      bar.addColorStop(0, C.teal); bar.addColorStop(1, C.accent);
      ctx.fillStyle = bar; roundRect(ctx, 84, by + 16, Math.max(14, (W - 168) * data.oddsYes / 100), 14, 7); ctx.fill();
    }
    const meta = [data.pool ? `Pool ${data.pool} ${FEE_TOKEN_SYMBOL}` : "", data.closesAt ? `Closes ${new Date(data.closesAt * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} WAT` : ""].filter(Boolean).join(" · ");
    ctx.fillStyle = C.muted; ctx.font = `400 20px ${SANS}`; ctx.fillText(meta, 84, by + 68);
  } else {
    ctx.textAlign = "center";
    ctx.fillStyle = C.teal; ctx.font = `700 20px ${MONO}`; ctx.fillText("I  CALLED  IT", W / 2, 330);
    ctx.save(); ctx.shadowColor = "rgba(18,217,245,.45)"; ctx.shadowBlur = 60;
    ctx.fillStyle = C.accent; ctx.font = `800 190px ${SANS}`;
    const profit = Math.max(0, (data.payoutValue ?? Number(data.payout.replace(/,/g, ""))) - (data.stakedValue ?? Number(data.staked.replace(/,/g, ""))));
    ctx.fillText(`+${profit.toLocaleString(undefined, { maximumFractionDigits: 2 })}`, W / 2, 510);
    ctx.restore();
    ctx.fillStyle = C.text; ctx.font = `600 44px ${SANS}`; ctx.fillText(`${FEE_TOKEN_SYMBOL} profit`, W / 2, 575);
    ctx.textAlign = "left";

    const panelY = 650; const panelH = 330;
    ctx.fillStyle = "rgba(11,42,53,.82)"; roundRect(ctx, 84, panelY, W - 168, panelH, 28); ctx.fill();
    ctx.strokeStyle = "rgba(99,243,255,.22)"; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = C.text; ctx.font = `800 36px ${SANS}`;
    wrap(ctx, data.question, W - 248, 2).forEach((line, i) => ctx.fillText(line, 124, panelY + 70 + i * 42));
    const cols: Array<[string, string, string]> = [["RESULT", data.side, C.accent], ["STAKED", `${data.staked} ${FEE_TOKEN_SYMBOL}`, C.text], ["PAID OUT", `${data.payout} ${FEE_TOKEN_SYMBOL}`, C.highlight]];
    cols.forEach(([label, value, color], i) => {
      const x = 124 + i * ((W - 248) / 3);
      ctx.fillStyle = C.muted; ctx.font = `500 15px ${MONO}`; ctx.fillText(label, x, panelY + 200);
      ctx.fillStyle = color; ctx.font = `800 34px ${SANS}`; ctx.fillText(value, x, panelY + 244);
    });
    ctx.fillStyle = C.muted; ctx.font = `400 19px ${SANS}`;
    ctx.fillText(`✓ Evidence: ${data.evidenceSource || "published source"} · Checked by Asset Oracle validators`, 124, panelY + 296);
  }

  // Footer with the link and QR code.
  const fy = H - 72 - 196;
  ctx.fillStyle = "rgba(11,42,53,.78)"; roundRect(ctx, 84, fy, W - 168, 196, 28); ctx.fill();
  ctx.strokeStyle = "rgba(99,243,255,.22)"; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.fillStyle = C.text; ctx.font = `800 32px ${SANS}`;
  ctx.fillText(data.kind === "win" ? "Your turn. Make a call." : "Think I'm wrong? Predict with me.", 118, fy + 70);
  ctx.fillStyle = C.highlight; ctx.font = `500 19px ${MONO}`;
  const shown = link.replace(/^https?:\/\//, "");
  ctx.fillText(shown.length > 52 ? `${shown.slice(0, 51)}…` : shown, 118, fy + 112);
  ctx.fillStyle = C.muted; ctx.font = `400 17px ${SANS}`;
  ctx.fillText("Results settled on-chain, with evidence you can check.", 118, fy + 150);
  drawQr(ctx, link, W - 84 - 34 - 132, fy + 32, 132);
}

/** Where this browser remembers the payout on the last prediction card shared for a market (for "Up from"). */
function sharedPayoutKey(address: string | undefined, data: ShareCardData) {
  return `asset-oracle-shared-payout:${(address ?? "").toLowerCase()}:${data.marketId}:${data.side}`;
}

function readSharedPayout(address: string | undefined, data: ShareCardData): number | null {
  try {
    const value = Number(window.localStorage.getItem(sharedPayoutKey(address, data)));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch { return null; }
}

export default function ShareCardButton({ data: base, address, label }: { data: ShareCardData; address?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState<{ url: string; blob: Blob } | null>(null);
  const [message, setMessage] = useState("");
  // Read when the card opens, so a payout that grew since the last share says "Up from".
  const [previousPayout, setPreviousPayout] = useState<number | null>(null);
  const data: ShareCardData = base.kind === "prediction" && !base.firstIn && previousPayout !== null &&
    base.payoutValue !== undefined && base.payoutValue > previousPayout + 0.005
    ? { ...base, previousPayout }
    : base;
  const link = referralLink(address, data.marketId);
  // Redraw only when the card's content changes, not on every refresh of the page around it.
  const dataKey = JSON.stringify(data);

  function rememberShared() {
    if (data.kind !== "prediction" || data.firstIn || data.payoutValue === undefined) return;
    try { window.localStorage.setItem(sharedPayoutKey(address, data), String(data.payoutValue)); } catch { /* storage unavailable */ }
  }

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let url = "";
    const canvas = document.createElement("canvas");
    void drawShareCard(canvas, data, link).then(() => {
      if (cancelled) return;
      canvas.toBlob((blob) => {
        if (cancelled) return;
        if (!blob) {
          setMessage("Your share card could not be rendered. Close it and try again.");
          return;
        }
        url = URL.createObjectURL(blob);
        setImage({ url, blob });
      }, "image/png");
    }).catch(() => {
      if (!cancelled) setMessage("Your share card could not be rendered. Close it and try again.");
    });
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); setImage(null); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dataKey, link]);

  const { signMessageAsync } = useSignMessage();
  const [cardPage, setCardPage] = useState<{ key: string; url: string } | null>(null);
  const [busy, setBusy] = useState(false);

  /** The card's own page: stored once per card, then reused by both buttons. */
  async function cardPageUrl(): Promise<string> {
    if (cardPage && cardPage.key === dataKey) return cardPage.url;
    if (!image || !address) throw new Error("Connect your wallet to save or share this card.");
    const stored = await uploadShareCard(image.blob, { marketId: data.marketId, kind: data.kind, address }, (message) => signMessageAsync({ message }));
    setCardPage({ key: dataKey, url: stored.url });
    return stored.url;
  }

  /**
   * Opens the card's page in this browser tab (wallet browsers often block new tabs). Save opens it with only Download
   * and Copy link; Share opens it with the X, WhatsApp, Telegram and Facebook logos. Both have a way back.
   */
  async function openCardPage(mode: "save" | "share") {
    if (!image || busy) return;
    rememberShared();
    setBusy(true);
    setMessage("Preparing your image…");
    try {
      const url = await cardPageUrl();
      window.location.assign(`${url}?mode=${mode}`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The card could not be prepared. Try again.");
      setBusy(false);
    }
  }

  async function share() {
    if (!image) return;
    const file = new File([image.blob], `asset-oracle-market-${data.marketId}.png`, { type: "image/png" });
    rememberShared();
    const text = data.kind === "win" ? `I called it on Asset Oracle! ${link}` : `I predicted ${data.side} on Asset Oracle. Think I'm wrong? ${link}`;
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], text });
        return;
      }
      if (navigator.share) { await navigator.share({ text, url: link }); return; }
    } catch (error) {
      if ((error as { name?: string })?.name === "AbortError") return;
    }
    download();
    setMessage("Downloading. Check your gallery or Downloads, then attach it to your post.");
  }

  function download() {
    if (!image || busy) return;
    rememberShared();
    // Lock the buttons for a while so repeat taps don't start several downloads.
    setBusy(true);
    setMessage("Downloading… check your Downloads or Gallery.");
    window.setTimeout(() => setBusy(false), 10_000);
    const anchor = document.createElement("a");
    anchor.href = image.url;
    anchor.download = `asset-oracle-market-${data.marketId}.png`;
    anchor.click();
  }

  return (
    <>
      <button type="button" className="secondary-button share-card-button" onClick={(event) => { event.preventDefault(); event.stopPropagation(); setImage(null); setMessage(""); setPreviousPayout(readSharedPayout(address, base)); setOpen(true); }}>
        <Share2 size={16} aria-hidden="true" /> {label ?? (data.kind === "win" ? "Share my win" : "Share my prediction")}
      </button>
      {open && createPortal(
        <div className="approval-modal-backdrop share-card-backdrop" role="dialog" aria-modal="true" aria-label="Share card" onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
          <div className="share-card-modal">
            <button type="button" className="share-card-close" aria-label="Close" onClick={() => setOpen(false)}><X size={18} /></button>
            {image ? <img className="share-card-preview" src={image.url} alt={`Share card for market ${data.marketId}`} /> : <div className="share-card-preview skeleton" aria-label="Drawing your card" />}
            <div className="share-card-actions">
              <button type="button" className="primary-button" disabled={!image || busy} onClick={() => void (address ? openCardPage("share") : share())}><Share2 size={16} aria-hidden="true" /> Share</button>
              <button type="button" className="secondary-button" disabled={!image || busy} onClick={() => (address ? void openCardPage("save") : download())}><Download size={16} aria-hidden="true" /> Save image</button>
            </div>
            {message && <p className="wallet-message" role="status">{message}</p>}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
