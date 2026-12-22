/**
 * Odds eye avatars (owner's pick, 22 Dec 2026): an all-seeing eye inside a YES and NO odds ring, made from the wallet
 * address, so every wallet gets its own picture that never changes and nobody has to choose one. Pure.
 */
export type OddsEyeLook = {
  /** Iris colour, as a hue. */
  irisHue: number;
  /** Background colour, as a hue. */
  backHue: number;
  /** The YES share of the ring, from 0.3 to 0.7. */
  yes: number;
  pupil: "round" | "slit" | "chart";
};

const HUES = [190, 168, 255, 320, 38, 145, 215, 8, 280, 55] as const;
const PUPILS = ["round", "slit", "chart"] as const;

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

/** Pure: the odds eye for a wallet. The address is read without regard to letter case. */
export function oddsEyeLook(wallet: string): OddsEyeLook {
  const b = seedBytes(wallet.trim().toLowerCase());
  return {
    irisHue: HUES[b[0] % HUES.length],
    backHue: HUES[b[1] % HUES.length],
    yes: Math.round((0.3 + (b[2] / 255) * 0.4) * 100) / 100,
    pupil: PUPILS[b[3] % PUPILS.length],
  };
}
