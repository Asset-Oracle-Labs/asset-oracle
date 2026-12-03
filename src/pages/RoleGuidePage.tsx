import { BookOpen } from "lucide-react";
import type { ReactNode } from "react";
import { NETWORK } from "../config/network";
import { SITE } from "../config/site";

/** Which guide a wallet sees: team wallets their own role's; everyone else, on testnet only, how to get test tokens. */
export type GuideKind = "owner" | "validator" | "regional-creator" | "tester";

const SUPPORT = SITE.contactEmail;

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="account-summary-card role-guide-section">
      <h2>{title}</h2>
      {children}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: ReactNode[][] }) {
  return (
    <div className="role-guide-table-wrap">
      <table className="role-guide-table">
        <thead><tr>{head.map((cell) => <th key={cell}>{cell}</th>)}</tr></thead>
        <tbody>{rows.map((row, index) => <tr key={index}>{row.map((cell, i) => <td key={i}>{cell}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Address({ value }: { value: string | null | undefined }) {
  if (!value) return <span>Not set on this site</span>;
  return <a href={`${NETWORK.explorerUrl}/address/${value}`} target="_blank" rel="noreferrer"><code>{value}</code></a>;
}

const Help = () => <p>Need help? Email <a href={`mailto:${SUPPORT}`}>{SUPPORT}</a>.</p>;

function RegionalCreatorGuide() {
  return (
    <>
      <Section title="Your role in one minute">
        <p>You bring African markets to Asset Oracle: you propose them for free, and the owner decides which go live.</p>
        <p>This wallet opens only the <strong>Regional Creator</strong> page and this guide. To stake or bet, use a personal wallet.</p>
        <ol>
          <li><strong>Propose Regional markets</strong> for free.</li>
          <li><strong>Track your proposals</strong>: the bot's check, the owner's decision, and when a market goes live.</li>
          <li><strong>Submit official release dates</strong>, so the bot opens the right market before each data release.</li>
        </ol>
      </Section>
      <Section title="1. Propose a Regional market">
        <ol>
          <li>Open <strong>Regional Creator</strong> and tap <strong>New Regional proposal</strong>. The category is already Regional.</li>
          <li>Write the <strong>question</strong> as a clear yes/no.</li>
          <li>Set the <strong>closing time</strong> at least <strong>2 hours</strong> after you submit.</li>
          <li>Set the <strong>resolution date</strong>: when the answer becomes known.</li>
          <li>Write <strong>resolution criteria</strong> a validator can check without guessing: the official source by name and link (CBN, NBS, GSS, KNBS or Stats SA), the exact figure that decides YES, and the publication date.</li>
          <li>Tap <strong>Submit</strong> and sign the message. It's free and costs no gas.</li>
        </ol>
        <p>Vague criteria such as "if rates go up" get rejected.</p>
      </Section>
      <Section title="2. Track your proposals">
        <Table
          head={["Status", "What it means", "What you do"]}
          rows={[
            ["BOT CHECKING", "The bot is checking it against the market rules (a few minutes).", "Wait."],
            ["WAITING FOR OWNER", "It passed the bot's check. Only the owner can approve it.", "Wait."],
            ["APPROVED · PUBLISHING", "The bot is putting it on the chain.", "Wait a few minutes."],
            ["LIVE", "People can stake until it closes; then validators vote on the result.", "Share it."],
            ["REJECTED", "The bot or the owner turned it down. The card shows why.", "Fix it and submit a new proposal."],
          ]}
        />
        <p>The bot rejects a proposal that breaks the market rules, closes less than 2 hours ahead, repeats a question already waiting or live, or comes from a wallet that's no longer a Regional creator.</p>
      </Section>
      <Section title="3. Submit official release dates">
        <ol>
          <li>Scroll to <strong>Submit release dates</strong> and tap <strong>Load release dates</strong>.</li>
          <li>Pick the <strong>event</strong>, then enter the <strong>release date and time in Lagos time</strong>. If only the day is announced, use <strong>08:00</strong> that day.</li>
          <li>Enter <strong>what it covers</strong>, for example "November 2026".</li>
          <li>Paste the <strong>official link</strong> from the publisher's own website. News sites aren't accepted.</li>
          <li>Tap <strong>Submit date for approval</strong>. Once the owner approves it, the bot opens the market up to 10 days before the release.</li>
        </ol>
      </Section>
      <Section title="Safety">
        <ul>
          <li>Never share your private key or seed phrase with anyone, including the team.</li>
          <li>Don't stake from this wallet.</li>
          <li>Use only official sources.</li>
        </ul>
        <Help />
      </Section>
    </>
  );
}

function ValidatorGuide() {
  return (
    <>
      <Section title="Your role">
        <p>Validators decide every market's result, YES, NO or INVALID, on Asset Oracle Verify.</p>
        <ul>
          <li><strong>5 seats; 3 matching votes</strong> decide a result.</li>
          <li>Votes match only with the <strong>same outcome and the same source</strong>. Use the prepared source unless you have a strong reason not to.</li>
          <li>This wallet can't stake or bet, and Verify blocks votes on any market you hold a position in.</li>
          <li>Votes are public and permanent.</li>
        </ul>
      </Section>
      <Section title="How a result is decided">
        <ol>
          <li>The market closes and voting opens.</li>
          <li>3 matching votes propose a result. A split, or no majority within <strong>48 hours</strong>, ends the market as INVALID, and stakes are refunded.</li>
          <li>The proposed result waits out a <strong>challenge window</strong>.</li>
          <li>No dispute: the result is final and winners are paid. A staker can dispute once; then you vote again, and an undecided dispute ends as INVALID after <strong>7 days</strong>.</li>
        </ol>
      </Section>
      <Section title="How to vote">
        <ol>
          <li>Open <strong>Validators</strong> and stay on <strong>Review &amp; vote</strong>. "Nothing to vote on" means you're up to date.</li>
          <li>Read the question and its resolution criteria.</li>
          <li>Check the <strong>API result</strong> the bot prepared, then open the source link and confirm it yourself.</li>
          <li>Pick <strong>YES</strong>, <strong>NO</strong> or <strong>INVALID</strong>. INVALID is for when the source never published, the event was cancelled, or the criteria were broken.</li>
          <li>Keep the prepared <strong>Source URL</strong> if it's what you checked, so your vote can match the others.</li>
          <li>Tap <strong>Vote</strong> and confirm in your wallet. Then sign the message that saves your source link (no gas).</li>
        </ol>
        <p>If your choice differs from the prepared evidence, the page warns you. Vote again only if you're sure.</p>
      </Section>
      <Section title="Disputes and partner questions">
        <p>Disputed markets appear in the <strong>Disputed</strong> tab. Check the source from scratch and vote again. When the Verify pilot is on, other apps' questions appear in <strong>Partner questions</strong>; vote on them the same way.</p>
      </Section>
      <Section title="Alerts, gas and safety">
        <ul>
          <li>Join the validators' Telegram group. Alerts start with <strong>TESTNET</strong> or <strong>MAINNET</strong>, and only mainnet settles real money.</li>
          <li>Each vote is a transaction. Keep about <strong>0.3 RWA</strong> in your validator wallet on mainnet.</li>
          <li>Part of each settled market's fee goes to the validators. The bot sends it to your wallet automatically.</li>
          <li>Never share your private key or seed phrase. Nobody from Asset Oracle will ever ask for it.</li>
          <li>Vote only on what the source shows, never on what you expect or what others voted.</li>
        </ul>
        <Help />
      </Section>
    </>
  );
}

function OwnerGuide() {
  return (
    <>
      <Section title="Your role">
        <p>The owner approves what goes live and holds the keys to the contracts. On mainnet that's the MPCVault wallet, and every owner action needs 2 of its 3 signers. The owner sees every page but can't stake or bet.</p>
      </Section>
      <Section title="Daily routine (about 10 minutes)">
        <ol>
          <li>Read the admin Telegram group. It only alerts when someone needs to act.</li>
          <li><strong>Admin → Health</strong>: bot jobs green, bot gas not low, data providers working.</li>
          <li><strong>Normal proposals</strong>: approve or reject paid and Regional proposals.</li>
          <li><strong>Release dates</strong>: approve or reject the Regional creator's dates.</li>
          <li><strong>Awaiting publication</strong>: nothing stuck for more than an hour.</li>
          <li>Validators' group: no markets close to their 48-hour deadline.</li>
          <li>Top up gas when an alert says a wallet is low.</li>
          <li><strong>Headline markets</strong>: keep 3 to 5 of the day's best markets pinned (see below).</li>
        </ol>
      </Section>
      <Section title="Headline markets">
        <p>Headline markets sit at the top of the Markets page, above everything else. Pick the ones people talk about: a central-bank decision, the naira, Bitcoin against gold, a big match.</p>
        <ol>
          <li>Open the market's page.</li>
          <li>Tap <strong>Pin as headline</strong> under the stakes. Tap <strong>Remove from headlines</strong> to take it off.</li>
        </ol>
        <p>Up to 5 at a time: pinning a sixth removes the oldest. A market leaves the headlines by itself when it closes.</p>
      </Section>
      <Section title="The Admin page, tab by tab">
        <Table
          head={["Tab", "What you do"]}
          rows={[
            ["Normal proposals", "Approve (releases the 10 USDT fee to the treasury), reject with a reason (refunds it), or request changes."],
            ["Automated markets", "Review generated markets that need a decision."],
            ["Generated candidates", "Generated markets that failed a check: check the source, metric and threshold, then promote or dismiss."],
            ["Awaiting publication", "Normally empty within a minute. Tap Publish only if one is stuck."],
            ["Provider evidence", "The data each result is checked against. Use it when a validator questions a source."],
            ["Referral review", "Approve or reject referral rewards."],
            ["Release dates", "Approve if the link is on the publisher's own site."],
            ["Health", "Bot jobs, gas, data providers, what's waiting, Developer API. Check daily."],
          ]}
        />
      </Section>
      <Section title={`Contracts on ${NETWORK.label}`}>
        <Table
          head={["Contract or wallet", "Address"]}
          rows={[
            ["Markets", <Address value={NETWORK.marketManagerAddress} />],
            ["Proposal fee escrow", <Address value={NETWORK.proposalEscrowAddress} />],
            ["Quick Rounds", <Address value={NETWORK.quickRoundsAddress} />],
            ["Markets bot", <Address value={NETWORK.automationWalletAddress} />],
          ]}
        />
        <p>Fees: 1% added to each stake, and 10% of the winners' profit at settlement. The bot sends credited fees to the treasury, the validator pool and the validators.</p>
      </Section>
      <Section title="Switches (Render → Environment)">
        <Table
          head={["Setting", "What it does"]}
          rows={[
            [<code>BOT_ENABLED</code>, "true runs the bot (markets, Quick Rounds, alerts); false stops it. The site keeps working."],
            [<code>ASSET_ORACLE_PAID_SUBMISSIONS_MAINNET_ENABLED</code>, "true lets users pay 10 USDT to propose markets."],
            [<code>DB_RETENTION_DAYS</code>, "Deletes old working records after this many days."],
            [<code>DATA_FEEDS_ENABLED</code>, "Turns Asset Oracle Data feeds on."],
            [<code>REGIONAL_CREATOR_WALLET_ADDRESSES</code>, "Which wallets are Regional creators. Remove one to revoke access."],
          ]}
        />
        <p>Private keys go only into Render's Environment, never into chat or GitHub.</p>
      </Section>
      <Section title="When something goes wrong">
        <Table
          head={["What you see", "What to do"]}
          rows={[
            ["Gas low alert", "Send RWA to the wallet named in the alert."],
            ["A market couldn't be published", "Check Awaiting publication, then the Render logs. Tap Publish if it's still stuck after an hour."],
            ["Too few votes near the 48-hour deadline", "Remind the validators. Without 3 matching votes, the market ends as INVALID and everyone is refunded."],
            ["Something wrong with a contract", "Pause it from the Admin page with MPCVault, then investigate."],
            ["Site or API down", "Check Render (is the service Live?), then Cloudflare (DNS, SSL on Full strict)."],
            ["A validator leaves", "Announce a seat replacement with MPCVault. It applies after 48 hours."],
          ]}
        />
        <Help />
      </Section>
    </>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: ReactNode }) {
  return (
    <Section title={`Step ${number}: ${title}`}>
      {children}
    </Section>
  );
}

const Ext = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>
);

function TesterGuide({ onOpenMarkets, onOpenQuickRounds }: { onOpenMarkets?: () => void; onOpenQuickRounds?: () => void }) {
  return (
    <>
      <div className="account-summary-card role-guide-section">
        <p>Follow these steps in order to get the free test tokens you need on Asset Oracle testnet.</p>
        <p><strong>Important:</strong> use the same wallet address for every step.</p>
      </div>
      <Step number={1} title="Copy your wallet address">
        <ul>
          <li>Open the wallet you'll use for testnet.</li>
          <li>Copy your wallet address and keep it handy.</li>
        </ul>
      </Step>
      <Step number={2} title="Claim Asset Chain testnet RWA (at least 0.2 RWA)">
        <ul>
          <li>Visit <Ext href="https://faucet.assetchain.org">faucet.assetchain.org</Ext>.</li>
          <li>Paste your wallet address and tap <strong>Mine RWA</strong>.</li>
          <li>Wait until your balance reaches at least 0.2 RWA, then tap <strong>Claim</strong>.</li>
        </ul>
      </Step>
      <Step number={3} title="Claim Base Sepolia ETH">
        <ul>
          <li>Open <Ext href="https://t.me/faucet_trade_bot">t.me/faucet_trade_bot</Ext> in Telegram and tap <strong>Start</strong>.</li>
          <li>Select <strong>Base Sepolia ETH</strong> and complete the CAPTCHA.</li>
          <li>Go to <strong>Faucet</strong>, tap <strong>Confirm Solution</strong>, paste the same wallet address and send it.</li>
          <li>Complete the claim.</li>
        </ul>
      </Step>
      <Step number={4} title="Claim 20 USDC">
        <ul>
          <li>Visit <Ext href="https://faucet.circle.com">faucet.circle.com</Ext> and select <strong>USDC</strong>.</li>
          <li>Change the network from Arc Testnet to <strong>Base Sepolia</strong>.</li>
          <li>Paste the same wallet address and tap <strong>Claim 20 USDC</strong>.</li>
        </ul>
      </Step>
      <Step number={5} title="Bridge your USDC to Asset Chain">
        <ul>
          <li>Visit <Ext href="https://assetclaw.xyz/testnet">assetclaw.xyz/testnet</Ext> and find the bridge.</li>
          <li>FROM (top): <strong>Base Sepolia</strong>. TO (bottom): <strong>Asset Chain</strong>. Switch them if they're the other way round.</li>
          <li>If asked, switch your wallet to the network shown.</li>
          <li>Enter <strong>20 USDC</strong>, tap <strong>Get Quote</strong>, check it, then tap <strong>Bridge</strong> and follow the steps.</li>
        </ul>
      </Step>
      <Section title="You're ready">
        <p>Your wallet now has what it needs to play on Asset Oracle testnet. Make your first prediction:</p>
        <div className="proposal-actions">
          {onOpenMarkets && <button type="button" className="primary-button" onClick={onOpenMarkets}>Browse markets</button>}
          {onOpenQuickRounds && <button type="button" className="secondary-button" onClick={onOpenQuickRounds}>Play Quick Rounds</button>}
        </div>
        <Help />
      </Section>
    </>
  );
}

const TITLES: Record<GuideKind, string> = {
  owner: "Owner guide",
  validator: "Validator guide",
  "regional-creator": "Regional creator guide",
  tester: "Testnet guide: get your test tokens",
};

/** A guide for the connected wallet's own role. Other wallets get a short note instead. */
export default function RoleGuidePage({ kind, onOpenMarkets, onOpenQuickRounds }: { kind: GuideKind | null; onOpenMarkets?: () => void; onOpenQuickRounds?: () => void }) {
  if (!kind) {
    return <div className="empty-state"><h3>No guide here</h3><p>There's nothing to read on this page for this wallet.</p></div>;
  }
  return (
    <section className="page-section role-guide-page">
      <header className="section-heading">
        <div>
          <span className="eyebrow"><BookOpen size={14} /> GUIDE</span>
          <h1>{TITLES[kind]}</h1>
        </div>
      </header>
      {kind === "owner" ? <OwnerGuide />
        : kind === "validator" ? <ValidatorGuide />
        : kind === "regional-creator" ? <RegionalCreatorGuide />
        : <TesterGuide onOpenMarkets={onOpenMarkets} onOpenQuickRounds={onOpenQuickRounds} />}
    </section>
  );
}
