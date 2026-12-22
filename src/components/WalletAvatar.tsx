/**
 * A wallet's picture, the same everywhere it shows: beside "Hello" on Portfolio and beside the name on the Leaderboard
 * (owner, 22 Dec 2026). For now it is the name's first letter; an automatic picture per wallet is being designed.
 */
export default function WalletAvatar({ name, className }: { name: string; className: string }) {
  return <span className={className} aria-hidden="true">{name.replace(/^0x/i, "").charAt(0).toUpperCase()}</span>;
}
