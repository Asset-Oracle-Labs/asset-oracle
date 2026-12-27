import { walletIconLook } from "../utils/walletIcon";

/**
 * A wallet's picture, the same everywhere it shows: beside "Hello" on Portfolio and beside the name on the Leaderboard.
 * Real metal look (owner, 27 Dec 2026): the colourful shapes picture wallets show, made from the wallet address, with a
 * thin ring in the card colour and a soft shadow so it sits on the page like a coin.
 */
export default function WalletAvatar({ wallet, className }: { wallet: string; name?: string; className: string }) {
  const look = walletIconLook(wallet);
  return (
    <span className={`${className} wallet-avatar`} aria-hidden="true"
      style={{ boxShadow: "0 0 0 2.5px var(--secondary, #FFFFFF), 0 2px 6px rgba(11, 31, 42, 0.18)" }}>
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <rect width="64" height="64" fill={look.background} />
        {look.shapes.map((shape, i) => (
          <rect key={i} width="64" height="64" fill={shape.colour} transform={`translate(${shape.x} ${shape.y}) rotate(${shape.turn} 32 32)`} />
        ))}
      </svg>
    </span>
  );
}
