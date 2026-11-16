import { ArrowLeft, Code, FileSearch, Link2, ShieldAlert } from "lucide-react";
import EmailLink from "../components/EmailLink";
import "./sitePages.css";

type DevelopersPageProps = {
  onBack: () => void;
  onOpenContact: () => void;
};

const features = [
  { icon: Code, title: "Check an outcome", text: "Look up the result of a settled market by its ID." },
  { icon: FileSearch, title: "Read the evidence", text: "See the source, the time and the record behind each result." },
  { icon: Link2, title: "Match it on-chain", text: "Compare every answer with its on-chain record." },
];

const steps = [
  "Request early access by email.",
  "Receive your API key.",
  "Call the API. Usage is billed.",
];

const example = `{
  "marketId": "...",
  "status": "settled",
  "outcome": "YES",
  "source": "...",
  "evidenceHash": "0x...",
  "settledAt": "..."
}`;

export default function DevelopersPage({ onBack, onOpenContact }: DevelopersPageProps) {
  return (
    <section className="page-section terms-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Code size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · DEVELOPERS</span>
        <h1>Verify real-world outcomes with one API.</h1>
        <p>Check market results and the evidence behind them from your own prediction market or DeFi app.</p>
        <div className="terms-meta"><span>Status: In development</span><span>Paid API</span></div>
      </div>

      <div className="terms-notice" role="note">
        <ShieldAlert size={20} aria-hidden="true" />
        <p><strong>Not live yet.</strong> The API is still being built, and details may change. Early access is by request.</p>
      </div>

      <div className="site-section">
        <h2>What it will do</h2>
        <div className="site-grid">
          {features.map(({ icon: Icon, title, text }) => (
            <article className="site-card" key={title}>
              <span className="site-card-icon"><Icon size={20} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
      </div>

      <div className="site-section">
        <h2>How access will work</h2>
        <ol className="site-steps">
          {steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="site-note" style={{ marginTop: 14 }}>The API is paid. Plans and prices will be announced before launch.</p>
      </div>

      <div className="site-section">
        <h2>Example response</h2>
        <pre className="site-code" aria-label="Example API response"><code>{example}</code></pre>
        <p className="site-code-note">Illustrative only. Field names and values will change.</p>
      </div>

      <div className="site-actions">
        <EmailLink className="primary-button" subject="API early access">Request early access</EmailLink>
        <button className="text-action" type="button" onClick={onOpenContact}>Contact us</button>
      </div>

      <div className="terms-bottom-actions">
        <button className="text-action" type="button" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
        <span>Asset Oracle · Real-world truth, on-chain.</span>
      </div>
    </section>
  );
}
