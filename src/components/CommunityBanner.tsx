import { useRef, useState } from "react";
import { Users } from "lucide-react";
import "./CommunityBanner.css";
import { proposerPicture, isCommunityMarket, type CommunityMarket } from "../utils/communityMarket";
import { usePauseOffscreen } from "../hooks/usePauseOffscreen";

export { proposerPicture, isCommunityMarket };

/** A steady hue per market, so a card without a picture still gets its own colour. */
function hueOf(text: string): number {
  let hash = 0;
  for (const character of text) hash = (hash * 31 + character.charCodeAt(0)) % 360;
  return hash;
}

function closingLine(closesAt?: string): string | null {
  const ms = closesAt ? Date.parse(closesAt) : NaN;
  if (!Number.isFinite(ms)) return null;
  const date = new Date(ms);
  return `Closes ${date.toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`;
}

/** The banner on a community market's card: the proposer's picture as the hero, with its own glow behind it. */
export default function CommunityBanner({ market }: { market: CommunityMarket }) {
  const picture = proposerPicture(market);
  const [failed, setFailed] = useState(false);
  const showPicture = Boolean(picture) && !failed;
  const hue = hueOf(market.question);
  const closes = closingLine(market.closesAt);
  const banner = useRef<HTMLDivElement>(null);
  usePauseOffscreen(banner);
  return (
    <div
      ref={banner}
      className={`community-banner${showPicture ? " has-picture" : ""}`}
      role="group"
      aria-label="Community market"
      style={{ ["--community-hue" as string]: String(hue) }}
    >
      {showPicture && <img className="community-banner-backdrop" src={picture!} alt="" aria-hidden="true" decoding="async" />}
      <span className="community-banner-aurora" aria-hidden="true" />
      <span className="community-banner-sheen" aria-hidden="true" />
      <div className="community-banner-head">
        <span className="community-banner-tag"><Users size={11} aria-hidden="true" /> Community</span>
        {closes && <span className="community-banner-closes">{closes}</span>}
      </div>
      <div className="community-banner-body">
        <span className="community-banner-disc">
          {/* The ring and its glow are drawn once; only the outer span turns (see CommunityBanner.css). */}
          <span className="community-banner-ring-turn" aria-hidden="true"><span className="community-banner-ring" /></span>
          <span className="community-banner-face">
            {showPicture
              ? <img src={picture!} alt="Market picture" decoding="async" onError={() => setFailed(true)} />
              : <Users size={30} aria-hidden="true" />}
          </span>
        </span>
        <span className="community-banner-text">
          <strong>Proposed by the community</strong>
          <span>Reviewed by the team · settled on-chain</span>
        </span>
      </div>
    </div>
  );
}
