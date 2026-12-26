/**
 * The shareable match card slip (owner, 26 Dec 2026, design C "status story"): a 1080 × 1920 picture sized for
 * WhatsApp status and Instagram stories. Both team crests, every pick numbered, the stake, the share multiplier and
 * the slip's state; after the match it shows WON or LOST, and a win shows what was paid.
 */
export type SlipStory = {
  home: string;
  away: string;
  competition: string | null;
  kickoff: Date;
  homeCrest: HTMLImageElement | null;
  awayCrest: HTMLImageElement | null;
  picks: Array<{ market: string; pick: string }>;
  stake: string;
  weight: number;
  result: "Placed" | "Won" | "Lost" | "Refunded";
  payout: string | null;
  slipId: string;
  token: string;
};

const W = 1080, H = 1920;
const BG = "#071A24", PANEL = "#0B2A35", LINE = "#1D6675", CYAN = "#12D9F5", CYAN_LIGHT = "#63F3FF", MUTED = "#8DA9B3", TEXT = "#F2FCFF";
const GREEN = "#4BE3A0", RED = "#FF7A85";
const SANS = "Inter, 'Segoe UI', Roboto, system-ui, sans-serif";

/** Loads a picture so it can be drawn and the canvas still saved; null if it can't be had within a few seconds. */
export function loadCrest(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return Promise.resolve(null);
  return new Promise((resolve) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 6_000);
    image.onload = () => { window.clearTimeout(timer); resolve(image.naturalWidth > 0 ? image : null); };
    image.onerror = () => { window.clearTimeout(timer); resolve(null); };
    image.src = url;
  });
}

/** A crest's main colour (its average opaque pixel), darkened for a background glow. */
function crestColour(image: HTMLImageElement | null, fallback: string): string {
  if (!image) return fallback;
  try {
    const c = document.createElement("canvas");
    c.width = c.height = 24;
    const x = c.getContext("2d");
    if (!x) return fallback;
    x.drawImage(image, 0, 0, 24, 24);
    const data = x.getImageData(0, 0, 24, 24).data;
    let r = 0, g = 0, b = 0, n = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3]! < 128) continue;
      const light = data[i]! + data[i + 1]! + data[i + 2]!;
      if (light > 720 || light < 30) continue; // skip white and black, which most crests share
      r += data[i]!; g += data[i + 1]!; b += data[i + 2]!; n++;
    }
    if (n < 10) return fallback;
    const k = 0.75 / n;
    return `rgb(${Math.round(r * k)}, ${Math.round(g * k)}, ${Math.round(b * k)})`;
  } catch {
    return fallback;
  }
}

function initials(name: string): string {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words.length === 1 ? words[0]!.slice(0, 3) : words.slice(0, 3).map((w) => w[0]).join("")).toUpperCase();
}

/** Writes text at the given size, shrinking it down to `min` and then cutting it with an ellipsis to fit. */
function fitText(x: CanvasRenderingContext2D, text: string, cx: number, y: number, maxWidth: number, weight: number, size: number, min: number, align: CanvasTextAlign = "center") {
  let s = size;
  x.textAlign = align;
  for (; s > min; s -= 2) {
    x.font = `${weight} ${s}px ${SANS}`;
    if (x.measureText(text).width <= maxWidth) break;
  }
  x.font = `${weight} ${s}px ${SANS}`;
  let out = text;
  while (out.length > 1 && x.measureText(out).width > maxWidth) out = out.slice(0, -2) + "…";
  x.fillText(out, cx, y);
}

function drawCrest(x: CanvasRenderingContext2D, image: HTMLImageElement | null, name: string, cx: number, cy: number, r: number, fill: string) {
  x.save();
  x.beginPath();
  x.arc(cx, cy, r, 0, Math.PI * 2);
  x.fillStyle = image ? "rgba(255,255,255,0.08)" : fill;
  x.fill();
  x.lineWidth = 6;
  x.strokeStyle = "rgba(255,255,255,0.22)";
  x.stroke();
  if (image) {
    const box = r * 1.35;
    const scale = Math.min(box / image.naturalWidth, box / image.naturalHeight);
    const w = image.naturalWidth * scale, h = image.naturalHeight * scale;
    x.drawImage(image, cx - w / 2, cy - h / 2, w, h);
  } else {
    x.fillStyle = TEXT;
    x.font = `800 ${Math.round(r * 0.55)}px ${SANS}`;
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.fillText(initials(name), cx, cy + 2);
    x.textBaseline = "alphabetic";
  }
  x.restore();
}

function roundRect(x: CanvasRenderingContext2D, left: number, top: number, w: number, h: number, r: number) {
  x.beginPath();
  x.moveTo(left + r, top);
  x.arcTo(left + w, top, left + w, top + h, r);
  x.arcTo(left + w, top + h, left, top + h, r);
  x.arcTo(left, top + h, left, top, r);
  x.arcTo(left, top, left + w, top, r);
  x.closePath();
}

/** Draws the slip on a new canvas. Throws only if the browser can't make a canvas. */
export function drawSlipStory(slip: SlipStory): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const x = canvas.getContext("2d");
  if (!x) throw new Error("This browser can't draw the slip.");

  // Background: dark, with each team's colour glowing from its top corner.
  x.fillStyle = BG;
  x.fillRect(0, 0, W, H);
  const homeColour = crestColour(slip.homeCrest, "#5B1D3A"), awayColour = crestColour(slip.awayCrest, "#1D3F7A");
  for (const [cx, colour] of [[180, homeColour], [900, awayColour]] as const) {
    const glow = x.createRadialGradient(cx, 0, 0, cx, 0, 760);
    glow.addColorStop(0, colour);
    glow.addColorStop(1, "rgba(7,26,36,0)");
    x.globalAlpha = 0.75;
    x.fillStyle = glow;
    x.fillRect(0, 0, W, 900);
    x.globalAlpha = 1;
  }
  x.strokeStyle = LINE;
  x.lineWidth = 4;
  roundRect(x, 18, 18, W - 36, H - 36, 64);
  x.stroke();

  // Brand
  x.fillStyle = CYAN_LIGHT;
  x.textAlign = "left";
  x.font = `800 50px ${SANS}`;
  x.fillText("◎ Asset Oracle", 80, 150);
  x.fillStyle = MUTED;
  x.textAlign = "right";
  x.font = `700 30px ${SANS}`;
  x.fillText("MATCH CARD SLIP", W - 80, 145);

  // Crests and the match
  drawCrest(x, slip.homeCrest, slip.home, 330, 390, 130, homeColour);
  drawCrest(x, slip.awayCrest, slip.away, 750, 390, 130, awayColour);
  x.fillStyle = MUTED;
  x.textAlign = "center";
  x.font = `800 56px ${SANS}`;
  x.fillText("v", 540, 410);
  x.fillStyle = TEXT;
  fitText(x, `${slip.home} v ${slip.away}`, 540, 625, 920, 800, 56, 36);
  x.fillStyle = MUTED;
  const when = slip.kickoff.toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
  fitText(x, [slip.competition, when].filter(Boolean).join(" · "), 540, 685, 920, 500, 34, 26);

  // Picks, numbered. Ten picks still fit: rows shrink to share the space.
  const space = 1540 - 760;
  const rowH = Math.min(128, space / Math.max(1, slip.picks.length));
  const top = 760 + Math.max(0, (space - rowH * slip.picks.length) / 3); // a short slip sits a little lower, not stuck to the top
  const big = Math.max(30, Math.min(46, rowH * 0.38)), small = Math.max(22, Math.min(32, rowH * 0.26));
  slip.picks.forEach((pick, i) => {
    const y = top + i * rowH;
    const mid = y + rowH / 2;
    x.beginPath();
    x.arc(110, mid, Math.min(30, rowH * 0.28), 0, Math.PI * 2);
    x.fillStyle = CYAN;
    x.fill();
    x.fillStyle = "#04222B";
    x.textAlign = "center";
    x.textBaseline = "middle";
    x.font = `800 ${Math.round(Math.min(30, rowH * 0.28))}px ${SANS}`;
    x.fillText(String(i + 1), 110, mid + 1);
    x.textBaseline = "alphabetic";
    x.fillStyle = MUTED;
    fitText(x, pick.market, 170, mid - big * 0.35, 830, 500, small, 20, "left");
    x.fillStyle = TEXT;
    fitText(x, pick.pick, 170, mid + big * 0.75, 830, 700, big, 26, "left");
    x.strokeStyle = "rgba(29,102,117,0.6)";
    x.lineWidth = 2;
    x.beginPath();
    x.moveTo(80, y + rowH);
    x.lineTo(W - 80, y + rowH);
    x.stroke();
  });

  // Stake · share · status
  const won = slip.result === "Won", lost = slip.result === "Lost";
  x.fillStyle = PANEL;
  roundRect(x, 70, 1580, W - 140, 190, 40);
  x.fill();
  x.strokeStyle = won ? GREEN : lost ? RED : LINE;
  x.lineWidth = 4;
  x.stroke();
  const cell = (label: string, value: string, cx: number, align: CanvasTextAlign, colour: string) => {
    x.textAlign = align;
    x.fillStyle = MUTED;
    x.font = `700 28px ${SANS}`;
    x.fillText(label, cx, 1650);
    x.fillStyle = colour;
    fitText(x, value, cx, 1720, 290, 800, 50, 30, align);
  };
  cell("STAKE", `${slip.stake} ${slip.token}`, 120, "left", TEXT);
  cell("SHARE", `×${slip.weight}`, 540, "center", CYAN_LIGHT);
  cell("STATUS", slip.result.toUpperCase(), W - 120, "right", won ? GREEN : lost ? RED : TEXT);

  x.textAlign = "center";
  if (won && slip.payout) {
    x.fillStyle = GREEN;
    fitText(x, `+${slip.payout} ${slip.token} paid`, 540, 1835, 920, 800, 44, 30);
  } else {
    x.fillStyle = MUTED;
    x.font = `500 30px ${SANS}`;
    x.fillText(`Slip #${slip.slipId} · one stake, every pick must win`, 540, 1835);
  }
  return canvas;
}

export function canvasToPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The slip picture couldn't be made."))), "image/png"));
}
