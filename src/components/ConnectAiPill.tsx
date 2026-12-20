import { ArrowUpRight } from "lucide-react";
import { AiAppLogo } from "./aiAppLogos";
import { PILL_LOGOS } from "../config/aiApps";

/**
 * "Connect your AI": a slim pill on the right of Home's network row, opposite the chain name. It opens the Agents
 * page, where each AI app has its connector address and setup steps. Keep its wording to "Connect your AI" or "Works with".
 */
export default function ConnectAiPill({ onOpen }: { onOpen: () => void }) {
  return (
    <button type="button" className="connect-ai-pill" onClick={onOpen} aria-label="Connect your AI: set up Asset Oracle in Claude, ChatGPT, VS Code, Grok Build and more">
      <span className="connect-ai-logos" aria-hidden="true">
        {PILL_LOGOS.map((id) => <AiAppLogo key={id} id={id} size={22} />)}
      </span>
      <span className="connect-ai-label">Connect your AI</span>
      <ArrowUpRight size={15} aria-hidden="true" />
    </button>
  );
}
