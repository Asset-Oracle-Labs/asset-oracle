import { useEffect, useState } from "react";
import { ArrowLeft, Bot, Check, Copy, MessageSquare, ShieldCheck, Terminal } from "lucide-react";
import { AiAppLogo } from "../components/aiAppLogos";
import { AI_APPS, EXAMPLE_PROMPTS, MCP_CONNECTOR_URL, type AiApp } from "../config/aiApps";
import "./sitePages.css";
import "./agentsPage.css";

type AgentsPageProps = {
  onBack: () => void;
  onOpenDevelopers: () => void;
};

/** A Copy button that says "Copied" for a moment. If the browser blocks the clipboard, the text stays on screen to copy by hand. */
function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard blocked: the text is still shown */ }
  }
  return (
    <button type="button" className="agents-copy" onClick={() => void copy()} aria-label={copied ? `${label} copied` : `Copy ${label}`}>
      {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

function AppTile({ app }: { app: AiApp }) {
  return (
    <article className="agents-tile" id={app.id}>
      <header className="agents-tile-head">
        {app.logo
          ? <AiAppLogo id={app.logo} size={36} />
          : <span className="agents-tile-icon" aria-hidden="true">{app.id === "chatgpt" ? <MessageSquare size={18} /> : <Terminal size={18} />}</span>}
        <span>
          <h3>{app.name}</h3>
          <small>{app.where}</small>
        </span>
      </header>
      <ol className="agents-steps">
        {app.steps.map((step) => <li key={step}>{step}</li>)}
      </ol>
      {app.snippet && (
        <div className="agents-snippet">
          <div className="agents-snippet-head">
            <span>{app.snippet.label}</span>
            <CopyButton text={app.snippet.code} label={`${app.name} ${app.snippet.label}`} />
          </div>
          <pre className="site-code"><code>{app.snippet.code}</code></pre>
        </div>
      )}
    </article>
  );
}

export default function AgentsPage({ onBack, onOpenDevelopers }: AgentsPageProps) {
  // Opened from a logo link such as /agents#claude: bring that app's tile into view.
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({ block: "start" });
  }, []);

  return (
    <section className="page-section terms-page agents-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Bot size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · CONNECT YOUR AI</span>
        <h1>Use Asset Oracle from your AI app.</h1>
        <p>Add the Asset Oracle connector once, then ask your AI about markets, Quick Rounds and your positions, or have it prepare a prediction for you to confirm.</p>
      </div>

      <div className="site-section agents-address">
        <h2>Connector address</h2>
        <p className="site-note">Every app below uses this address. It needs no key or sign-in.</p>
        <div className="agents-address-row">
          <code>{MCP_CONNECTOR_URL}</code>
          <CopyButton text={MCP_CONNECTOR_URL} label="connector address" />
        </div>
      </div>

      <div className="terms-notice agents-wallet-note" role="note">
        <ShieldCheck size={20} aria-hidden="true" />
        <p><strong>Your wallet stays yours.</strong> Your AI never holds your keys and never sends anything. When it prepares a prediction, a claim or a cash-out, it gives you a link that opens here, and you check it and confirm it in your own wallet.</p>
      </div>

      <div className="site-section">
        <h2>Works with</h2>
        <div className="agents-grid">
          {AI_APPS.map((app) => <AppTile key={app.id} app={app} />)}
        </div>
      </div>

      <div className="site-section">
        <h2>Things to ask</h2>
        <ul className="agents-prompts">
          {EXAMPLE_PROMPTS.map((prompt) => (
            <li key={prompt}>
              <span>{prompt}</span>
              <CopyButton text={prompt} label="question" />
            </li>
          ))}
        </ul>
        <p className="site-note">Prediction markets carry risk. Nothing your AI tells you is financial advice.</p>
      </div>

      <p className="site-code-note agents-trademarks">Claude, Claude Code, ChatGPT, Visual Studio Code, GitHub Copilot and Grok Build are trademarks of their owners. Asset Oracle works with these apps through its connector and is not affiliated with or endorsed by them.</p>

      <div className="terms-bottom-actions">
        <button className="text-action" type="button" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
        <button className="text-action" type="button" onClick={onOpenDevelopers}>Building your own agent? See Developers</button>
      </div>
    </section>
  );
}
