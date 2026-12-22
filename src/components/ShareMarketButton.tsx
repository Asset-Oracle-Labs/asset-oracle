import { useState } from "react";
import { Check, Share2 } from "lucide-react";

/** Share this market's page: the phone's share sheet where there is one, otherwise the link is copied. */
export default function ShareMarketButton({ question }: { question: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = window.location.href.split("#")[0];
    try {
      if (navigator.share) {
        await navigator.share({ title: question, text: `${question} · Asset Oracle`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // The share sheet was closed, or copying isn't allowed here: nothing to do.
    }
  }
  return (
    <button type="button" className="secondary-button share-market-button" onClick={() => void share()} aria-label={copied ? "Link copied" : "Share this market"}>
      {copied ? <Check size={16} aria-hidden="true" /> : <Share2 size={16} aria-hidden="true" />} {copied ? "Link copied" : "Share"}
    </button>
  );
}
