/**
 * App logos for the "Connect your AI" pill and the Agents page, used only to show which apps Asset Oracle works with.
 * The files in public/logos/ai are each brand's own mark, unaltered apart from its fill colour:
 * Claude, Claude Code, ChatGPT (OpenAI) and Grok from LobeHub Icons 1.107.0 (MIT), Visual Studio Code from Devicon
 * 2.18.0 (MIT, vscode-original). Grok Build, formerly Cursor, is xAI's coding app, so it shows the Grok mark.
 * These apps have not endorsed Asset Oracle, so the site writes "Works with" or "Connect your AI" next to them.
 */
export type AiAppLogoId = "claude" | "claude-code" | "chatgpt" | "vscode" | "grok";

const LOGOS: Record<AiAppLogoId, { file: string; background: string; scale: number }> = {
  claude: { file: "claude.svg", background: "#FAF9F5", scale: 0.62 },
  "claude-code": { file: "claude-code.svg", background: "#1F1E1D", scale: 0.66 },
  chatgpt: { file: "chatgpt.svg", background: "#000000", scale: 0.62 },
  vscode: { file: "vscode.svg", background: "#FFFFFF", scale: 0.62 },
  grok: { file: "grok.svg", background: "#000000", scale: 0.6 },
};

/** One app logo in a round badge. Decorative by default: the app's name is always written next to it. */
export function AiAppLogo({ id, size = 22, label }: { id: AiAppLogoId; size?: number; label?: string }) {
  const logo = LOGOS[id];
  const inner = Math.round(size * logo.scale);
  return (
    <span
      className="ai-app-logo"
      style={{ width: size, height: size, background: logo.background }}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <img src={`/logos/ai/${logo.file}`} alt="" width={inner} height={inner} draggable={false} />
    </span>
  );
}
