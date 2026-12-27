/**
 * Wallet pictures in the Real metal look (owner's pick, 27 Dec 2026): the colourful shapes picture that wallets such as
 * MetaMask show, made from the wallet address, so every wallet gets its own picture that never changes and nobody has
 * to choose one. Pure.
 */
export type WalletShape = { colour: string; x: number; y: number; turn: number };
export type WalletIconLook = { background: string; shapes: WalletShape[] };

/** The shapes picture's usual colours. */
export const WALLET_ICON_COLOURS = ["#01888C", "#FC7500", "#034F5D", "#F73F01", "#FC1960", "#C7144C", "#F3C100", "#1598F2", "#2465E1", "#F19E02"] as const;

/** Pure: a few steady bytes from text (FNV-1a, run four times). */
export function seedBytes(text: string): number[] {
  let h = 2166136261 >>> 0;
  const out: number[] = [];
  for (let round = 0; round < 4; round++) {
    for (const ch of text + round) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }
    out.push(h & 255, (h >>> 8) & 255, (h >>> 16) & 255, (h >>> 24) & 255);
  }
  return out;
}

/** Pure: the picture for a wallet: a background colour and three turned squares, in a 64 by 64 box. Letter case is ignored. */
export function walletIconLook(wallet: string): WalletIconLook {
  const b = seedBytes(wallet.trim().toLowerCase());
  const colours = WALLET_ICON_COLOURS;
  const first = b[0] % colours.length;
  const offsets = [1 + (b[1] % 9), 3 + (b[2] % 7), 6 + (b[3] % 3)];
  // Each shape is pushed out further than the one before it (by a third of the picture's width, plus some), so later
  // shapes show as bands across the earlier ones instead of covering them, as in the usual wallet picture.
  const shapes = offsets.map((offset, i) => {
    const angle = (b[4 + i] / 255) * 2 * Math.PI;
    const reach = (64 / 3) * (b[7 + i] / 255) + (i * 64) / 3;
    return {
      colour: colours[(first + offset) % colours.length],
      x: Math.round(Math.cos(angle) * reach * 10) / 10,
      y: Math.round(Math.sin(angle) * reach * 10) / 10,
      turn: Math.round((b[10 + i] / 255) * 360),
    };
  });
  return { background: colours[first], shapes };
}
