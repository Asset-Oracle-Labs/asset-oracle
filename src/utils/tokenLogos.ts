/** Logos for Asset Chain tokens, shipped with the app (the chain itself carries no logo). Keyed by contract address, lower case. */
const TOKEN_LOGOS: Record<string, { name: string; logoUrl: string }> = {
  "0x02afe9989d86a0357fbb238579fe035dc17bcab0": { name: "Xend RWA", logoUrl: "/tokens/xrwa.svg" },
  "0xf20f989caf263c513f9183b4fed88f14fc04c8db": { name: "Shalom", logoUrl: "/tokens/shalom.svg" },
  "0xec6943bb984aed25ec96986898721a7f8ab6212e": { name: "WNT", logoUrl: "/tokens/wnt.svg" },
};

/** The bundled logo for a market's token, or null when the token is not one we ship a logo for. */
export function bundledTokenLogo(query: object | null | undefined): { name: string; logoUrl: string } | null {
  const raw = (query as { tokenAddress?: unknown } | null | undefined)?.tokenAddress;
  const address = typeof raw === "string" ? raw.trim().toLowerCase() : "";
  return TOKEN_LOGOS[address] ?? null;
}
