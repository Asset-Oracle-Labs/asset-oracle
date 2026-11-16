import { ArrowLeft, Code, LifeBuoy, Mail, ShieldAlert, Users } from "lucide-react";
import EmailLink from "../components/EmailLink";
import { SITE } from "../config/site";
import "./sitePages.css";

type ContactPageProps = {
  onBack: () => void;
};

const topics = [
  { icon: LifeBuoy, title: "Support", text: "Help with markets, your wallet or your account.", subject: "Support" },
  { icon: Code, title: "API access", text: "Early access to the paid Asset Oracle API.", subject: "API early access" },
  { icon: Users, title: "Partnerships", text: "Prediction markets, DeFi platforms and data providers.", subject: "Partnership" },
  { icon: ShieldAlert, title: "Security", text: "Report a vulnerability or a wrong result. Please do not post it publicly first.", subject: "Security report" },
];

export default function ContactPage({ onBack }: ContactPageProps) {
  return (
    <section className="page-section terms-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Mail size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · CONTACT</span>
        <h1>Get in touch.</h1>
        <p>Choose a topic and send us an email. We reply within {SITE.replyTime}.</p>
      </div>

      <div className="site-section">
        <div className="site-grid">
          {topics.map(({ icon: Icon, title, text, subject }) => (
            <article className="site-card" key={title}>
              <span className="site-card-icon"><Icon size={20} aria-hidden="true" /></span>
              <h3>{title}</h3>
              <p>{text}</p>
              <EmailLink className="site-card-action" subject={subject}>Email us</EmailLink>
            </article>
          ))}
        </div>
      </div>

      <div className="site-section">
        <h2>Community</h2>
        <p>For quick questions and updates, join us here.</p>
        <div className="site-social">
          <a href={SITE.social.x} target="_blank" rel="noopener noreferrer">X</a>
          <a href={SITE.social.telegram} target="_blank" rel="noopener noreferrer">Telegram</a>
          <a href={SITE.social.discord} target="_blank" rel="noopener noreferrer">Discord</a>
        </div>
      </div>

      <div className="terms-bottom-actions">
        <button className="text-action" type="button" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
        <span>{SITE.legalName} · Real-world truth, on-chain.</span>
      </div>
    </section>
  );
}
