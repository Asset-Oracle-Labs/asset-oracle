import { useId } from "react";
import { oddsEyeLook } from "../utils/oddsEyeAvatar";

const RING = 25.5;
const CIRCUMFERENCE = 2 * Math.PI * RING;

/**
 * A wallet's picture, the same everywhere it shows: beside "Hello" on Portfolio and beside the name on the Leaderboard
 * (owner, 22 Dec 2026). It is the Odds eye, the owner's pick: an all-seeing eye inside a YES (green) and NO (coral) ring,
 * made from the wallet address.
 */
export default function WalletAvatar({ wallet, className }: { wallet: string; name?: string; className: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const look = oddsEyeLook(wallet);
  const iris = `${uid}-iris`;
  return (
    <span className={`${className} wallet-avatar`} aria-hidden="true">
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <defs>
          <radialGradient id={iris} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor={`hsl(${look.irisHue} 95% 70%)`} />
            <stop offset="0.7" stopColor={`hsl(${look.irisHue} 85% 48%)`} />
            <stop offset="1" stopColor={`hsl(${look.irisHue} 75% 28%)`} />
          </radialGradient>
        </defs>
        <circle cx="32" cy="32" r="32" fill={`hsl(${look.backHue} 50% 15%)`} />
        <circle cx="32" cy="32" r={RING} fill="none" stroke="#FF7A8E" strokeWidth="4.6" />
        <circle cx="32" cy="32" r={RING} fill="none" stroke="#2FD98A" strokeWidth="4.6"
          strokeDasharray={`${(CIRCUMFERENCE * look.yes).toFixed(1)} ${CIRCUMFERENCE.toFixed(1)}`} transform="rotate(-90 32 32)" />
        <path d="M14 32 Q32 16 50 32 Q32 48 14 32 Z" fill="#F2FCFF" />
        <circle cx="32" cy="32" r="8.4" fill={`url(#${iris})`} />
        {look.pupil === "round" && <circle cx="32" cy="32" r="3.4" fill="#071A24" />}
        {look.pupil === "slit" && <rect x="30.4" y="27" width="3.2" height="10" rx="1.6" fill="#071A24" />}
        {look.pupil === "chart" && <path d="M27.5 34.5 L30.5 31.5 L33 33.5 L36.5 29" fill="none" stroke="#071A24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
        <circle cx="29.2" cy="29" r="1.5" fill="#FFFFFF" />
      </svg>
    </span>
  );
}
