/**
 * A wallet's picture, the same everywhere it shows: beside "Hello" on Portfolio and beside the name on the Leaderboard
 * (owner, 22 Dec 2026). For now it is the name's first letter; an automatic picture made from the wallet address is
 * being chosen, and it will go here so both places change together.
 */
export default function WalletAvatar({ name, className }: { wallet: string; name: string; className: string }) {
  return <span className={`${className} wallet-avatar`} aria-hidden="true">{name.replace(/^0x/i, "").charAt(0).toUpperCase()}</span>;
}
