import { ArrowLeft, Lock, ShieldAlert } from "lucide-react";
import { NETWORK } from "../config/network";
import { SITE } from "../config/site";

type PrivacyPageProps = {
  onBack: () => void;
};

type PrivacySection = {
  title: string;
  body: string[];
};

const sections: PrivacySection[] = [
  {
    title: "1. What we collect",
    body: [
      NETWORK.isTestnet
        ? "Wallet address and on-chain activity on the Asset Chain testnet. Blockchain data is public. Anyone can see your wallet address and the transactions you make, and we cannot remove it."
        : "Wallet address and on-chain activity on Asset Chain, BNB Smart Chain and Base. Blockchain data is public. Anyone can see your wallet address and the transactions you make, and we cannot remove it.",
      "Wallet sign-in. When you sign a message with your wallet to sign in, we keep a session linked to your wallet address.",
      "Technical data. When you use the platform we may receive your browser and device type, IP address, and usage logs. Where some regions are restricted, we use the country our hosting provider reports for your connection.",
      "Telegram alerts, if you connect them. We keep your Telegram chat ID linked to your wallet address so we can send you alerts.",
      "Settings you choose, such as play limits you set for your wallet, and API keys you create for developer access.",
      "What you send us. This includes market proposals, public comments, support requests, messages and emails, and requests made through the AI assistant connector.",
    ],
  },
  {
    title: "2. How we use it",
    body: [
      "To run the platform, show your portfolio and history, review proposals, and settle markets.",
      "To keep the platform secure and to prevent abuse, fraud and duplicate or self-referral activity.",
      "To fix problems and improve the platform, and to reply when you contact us.",
      "We do not sell your personal information.",
    ],
  },
  {
    title: "3. Who we share it with",
    body: [
      "Service providers that help us run the platform, such as hosting, database, messaging (Telegram), data and wallet providers. They may only use the information to provide their service to us.",
      "Other users, for what you choose to make public, such as comments and your place on leaderboards.",
      "The public blockchain, where your transactions are visible to everyone.",
      "Authorities, when the law requires it, or when needed to protect users and the platform.",
    ],
  },
  {
    title: "4. Cookies and local storage",
    body: [
      "We use your browser's local storage to remember settings such as your wallet connection and display choices. We do not use it to track you across other websites.",
    ],
  },
  {
    title: "5. How long we keep it",
    body: [
      "We keep technical and account information only as long as needed to run and secure the platform, or as the law requires. Blockchain records stay on the blockchain permanently.",
    ],
  },
  {
    title: "6. Your choices",
    body: [
      "You can ask us what we hold about you, ask us to correct it, or ask us to delete the information we control. We cannot delete data that is on a public blockchain.",
      `To make a request, contact us (see the Contact page). We reply within ${SITE.replyTime}.`,
    ],
  },
  {
    title: "7. Security",
    body: [
      "We take reasonable steps to protect the information we hold. No system is completely secure, so please keep your wallet keys and recovery phrase private. We will never ask for them.",
    ],
  },
  {
    title: "8. Children",
    body: [
      "The platform is not for anyone under 18. If you believe a child has used it, please contact us so we can act.",
    ],
  },
  {
    title: "9. Other countries",
    body: [
      "We and our service providers may handle information in countries other than your own. Where we do, we take steps to protect it.",
    ],
  },
  {
    title: "10. Changes and contact",
    body: [
      "We may update this notice as the platform develops. The latest version on this page applies from its effective date. For questions, use the Contact page.",
    ],
  },
];

export default function PrivacyPage({ onBack }: PrivacyPageProps) {
  return (
    <section className="page-section terms-page">
      <div className="terms-hero">
        <div className="terms-hero-icon"><Lock size={25} aria-hidden="true" /></div>
        <span className="eyebrow">ASSET ORACLE · PLATFORM POLICIES</span>
        <h1>Privacy Notice</h1>
        <p>What we collect, why we collect it, and the choices you have.</p>
        <div className="terms-meta"><span>Effective date: 12 December 2026</span><span>Version 0.2 · Draft</span></div>
      </div>

      <div className="terms-notice" role="note">
        <ShieldAlert size={20} aria-hidden="true" />
        <p><strong>Draft.</strong> This notice has not yet been reviewed by a lawyer. It still needs to be checked against the operating company and the laws that apply to our users, including Nigerian data protection law.</p>
      </div>

      <div className="terms-content">
        {sections.map((section) => (
          <article className="terms-section" key={section.title}>
            <h2>{section.title}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </article>
        ))}
      </div>

      <div className="terms-bottom-actions">
        <button className="text-action" type="button" onClick={onBack}><ArrowLeft size={16} /> Back to home</button>
        <span>{SITE.legalName} · Real-world truth, on-chain.</span>
      </div>
    </section>
  );
}
