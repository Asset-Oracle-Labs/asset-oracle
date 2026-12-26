import { BookOpen } from "lucide-react";
import { TestUsdcClaim, testUsdcClaimable } from "../components/TestUsdcClaim";
import type { ReactNode } from "react";
import { NETWORK } from "../config/network";
import { SITE } from "../config/site";

/** Which guide a wallet sees: team wallets their own role's; everyone else, on testnet only, how to get test tokens. */
export type GuideKind = "owner" | "validator" | "tester";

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
      <Section title="Official-figure markets">
        <p>Some markets have no API: you read the figure on the publisher's own page. The question and criteria say which figure and which comparison.</p>
        <Table
          head={["Market", "Where to check", "YES when"]}
          rows={[
            ["Central-bank decisions (CBN, SARB, CBK, BoG)", "The bank's statement or communique", "The rate moved the way the question asks (cut, hike or hold)."],
            ["Inflation releases (NBS, GSS, KNBS, Stats SA)", "The statistics office's CPI release", "This month's rate is higher than last month's, as the release states."],
            ["Nigeria's external reserves (weekly)", "cbn.gov.ng, external reserves", "The latest figure that week is higher than the figure 7 days earlier."],
            ["NGX All-Share Index (weekly)", "ngxgroup.com, market data", "The week's closing index is higher than the previous week's close."],
            ["Kenya and South Africa fuel prices (monthly)", "epra.go.ke; energy.gov.za", "The new price is higher than the previous one."],
            ["Nigeria GDP (quarterly)", "nigerianstat.gov.ng, GDP report", "Year-on-year growth is higher than the previous quarter's."],
          ]}
        />
        <p>A figure that's the same counts as NO. If the publisher hasn't released it by the end of your voting window, vote <strong>NO</strong> as the criteria say, not INVALID. Paste the exact official page you used as your source.</p>
        <p><strong>Enter the official figure.</strong> These markets show a box, <strong>Official figure you read</strong>. Type the number exactly as the publisher shows it: reserves in billions of dollars (for example 45.21), rates and inflation in percent (for example 23 or 14.06), the index or the price as printed. Use a dot for decimals and no currency signs. When three validators enter the same number, it's published in Verified African Indicators, Asset Oracle's own dataset, so take care to copy it exactly. It's optional and never changes your vote.</p>
      </Section>
      <Section title="Disputes and partner questions">
        <p>Disputed markets appear in the <strong>Disputed</strong> tab. Check the source from scratch and vote again. When the Verify pilot is on, other apps' questions appear in <strong>Partner questions</strong>; vote on them the same way.</p>
      </Section>
      <Section title="Alerts, gas and safety">
        <ul>
          <li>Join the validators' Telegram group. Alerts start with <strong>TESTNET</strong> or <strong>MAINNET</strong>, and only mainnet settles real money.</li>
          <li>Each vote is a transaction, so it needs a little RWA for gas. You receive gas automatically every day from Asset Oracle's gas reserve: <strong>0.2 RWA a day on testnet</strong> (so you don't need the faucet again) and <strong>0.02 RWA a day on mainnet</strong>. On mainnet, also keep about <strong>0.3 RWA</strong> in your validator wallet as a buffer.</li>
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
          <li>Read the admin Telegram group. It only alerts when someone needs to act, plus a short daily summary at 21:00 (predictions, volume, new wallets, markets, gas).</li>
          <li><strong>Admin → Health</strong>: bot jobs green, every wallet with more than 7 days of gas, data providers working.</li>
          <li><strong>Normal proposals</strong>: approve or reject paid proposals. The Support admin's pre-check shows on each one.</li>
          <li><strong>Support inbox</strong>: flagged markets and escalated cases from the Support admin; tap Mark done when handled.</li>
          <li><strong>Awaiting publication</strong>: nothing stuck for more than an hour.</li>
          <li>Validators' group: no markets close to their 48-hour deadline.</li>
          <li>Top up gas when an alert says a wallet is low.</li>
          <li><strong>Headline markets</strong>: keep 3 to 5 of the day's best markets pinned (see below).</li>
        </ol>
      </Section>
      <Section title="Alerts and gas">
        <ul>
          <li><strong>🛑 a job has stopped</strong> or <strong>crashed and is restarting</strong>: restart the service on Render if it doesn't recover in a few minutes.</li>
          <li><strong>🔄 bot started</strong> (mainnet): normal after a deploy; if you didn't deploy, check Render's logs.</li>
          <li><strong>⏰ markets not settled</strong>: check the validators' votes in Verify and the bot's logs.</li>
          <li><strong>⛽ low gas</strong>: send RWA to the wallet named. Admin → Health shows every wallet and roughly how many days it lasts.</li>
          <li><strong>Automatic top-ups</strong> (optional): create a separate wallet, fill it from the Treasury, and put its key in Render as GAS_TOPUP_PRIVATE_KEY. Never use the Treasury's key. It tops up low wallets within a daily cap (5 RWA by default) and tells you each time.</li>
          <li><strong>Validators' daily gas</strong>: from the same gas reserve, each validator receives a daily share once per Lagos day, with a "⛽ Daily validator gas" message listing who got it. Testnet and mainnet are separate: <strong>0.2 RWA a day on testnet</strong> (keep at least 1 RWA a day for 5 validators) and <strong>0.02 RWA a day on mainnet</strong> (0.1 RWA a day for 5). This is on top of the 5 RWA cap. GAS_VALIDATOR_DAILY_RWA on each network's service changes it; 0 turns it off.</li>
        </ul>
      </Section>
      <Section title="To set up on Render (do all at once)">
        <p>Open dashboard.render.com → the right service → Environment → Add Environment Variable, add each one, then Save Changes once. <strong>Testnet has two services:</strong> the gas key below goes on the <strong>bot</strong> service (the bot sends gas), not the backend. <strong>Mainnet is one service</strong> (backend and bot together), so everything goes there. Never paste a key anywhere else.</p>
        <ol>
          <li><strong>GAS_TOPUP_PRIVATE_KEY</strong>: the private key of the top-up wallet 0xb94185491c78e7331c5d53e9b0df74970b3c9b8a. Use the <strong>same key on both the testnet and mainnet services</strong>, so both pull from this one wallet. Its testnet RWA and mainnet RWA are separate balances, so send RWA to it on each network. It tops up low operating wallets (to 2 RWA, at most 5 RWA a day) and sends each validator its daily gas (0.2 RWA on testnet, 0.02 RWA on mainnet).</li>
          <li>VERIFY_VALIDATOR_ADDRESSES (the five validators): on testnet put it on <strong>both</strong> the backend (validator pages and roles) and the bot (gas).</li>
          <li>Do this on the testnet bot service now; repeat on the single mainnet service at launch (same top-up key).</li>
        </ol>
      </Section>
      <Section title="Countries and backups">
        <ul>
          <li><strong>Blocking a country</strong>: when your lawyer names countries, add their two-letter codes to BLOCKED_COUNTRIES in Render (for example US,FR); visitors there see "Not available in your country". For a hard block, also add a Cloudflare rule: Security → WAF → Custom rules → Country is in the list → Block.</li>
          <li><strong>Backups</strong>: GitHub → Actions → Database backup runs every Sunday. Check it's green. To restore, follow the recovery plan in the backend repository (docs/RECOVERY_PLAN.md).</li>
        </ul>
      </Section>
      <Section title="Headline markets">
        <p>Headline markets get their own row on Discover, with the market of the day first. Pick the ones people talk about: a central-bank decision, the naira, Bitcoin against gold, a big match.</p>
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
            ["Health", "Bot jobs, every wallet's gas and days left, automatic top-ups, data providers, what's waiting, Developer API. Check daily."],
            ["EVM chains", "Each chain's contracts and whether they check out on-chain. Settings themselves stay on the server."],
            ["Weekly competition", "Set this week's or next week's prizes, then check and approve last week's winners before paying them by hand."],
            ["Comments", "Reported comments first; hide or show any comment."],
            ["Support inbox", "What the Support admin prepared: flagged markets and escalated cases. Mark each one done. Nothing here changes a market or moves money."],
            ["Points", "Add or remove a wallet's points to correct abuse, with a reason that is kept."],
            ["Database", "Look at the database tables. Read only."],
            ["Settings", "Four groups: Ownership (hand-overs), Fees (every fee per chain and fees credited to you), Where fees go (each contract's fee wallet), and Control (pausing new markets and stakes)."],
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
        <p>{NETWORK.isTestnet
          ? "Fees: 1% added to each stake, and 10% of the winners' profit at settlement. The bot sends credited fees to the treasury, the validator pool and the validators."
          : "Fees on Asset Chain (Markets V7): 2% added to each stake (20% of it to the market's fee creator and 40% to the rewards pot), 5% of the winners' profit at settlement, and 1% of a sale on the Position Exchange. The bot sends credited fees to the treasury, the validator pool and the validators. These are the Asset Chain addresses; BNB Smart Chain and Base (Markets V6, 1% and 10%, not open yet) have their own (Admin → EVM chains)."}</p>
      </Section>
      <Section title="Switches (Render → Environment)">
        <Table
          head={["Setting", "What it does"]}
          rows={[
            [<code>BOT_ENABLED</code>, "true runs the bot (markets, Quick Rounds, alerts); false stops it. The site keeps working."],
            [<code>ASSET_ORACLE_PAID_SUBMISSIONS_MAINNET_ENABLED</code>, "true lets users pay 10 USDT to propose markets."],
            [<code>DB_RETENTION_DAYS</code>, "Deletes old working records after this many days."],
            [<code>DATA_FEEDS_ENABLED</code>, "Turns Asset Oracle Data feeds on."],
            [<code>REGIONAL_CREATOR_WALLET_ADDRESSES</code>, "Which wallets open the Support admin page. Remove one to revoke access."],
            [<code>GAS_VALIDATOR_DAILY_RWA</code>, "RWA each validator receives every day from the gas reserve. Testnet: 0.2; mainnet: 0.02 (set separately on each service); 0 turns it off."],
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
          <li>Paste your wallet address and tap <strong>Start Mining RWA</strong>.</li>
          <li>Wait until your balance reaches at least 0.2 RWA, then tap <strong>Claim</strong>.</li>
        </ul>
      </Step>
      {testUsdcClaimable() ? (
        <Step number={3} title="Claim 100 free test USDC">
          <ul>
            <li>Connect the same wallet and tap <strong>Get 100 test USDC</strong>. You can claim again every 24 hours.</li>
            <li>Tap <strong>Add tUSDC to wallet</strong> to see the balance in your wallet app.</li>
          </ul>
          <TestUsdcClaim />
        </Step>
      ) : <>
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
      </>}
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
        : <TesterGuide onOpenMarkets={onOpenMarkets} onOpenQuickRounds={onOpenQuickRounds} />}
    </section>
  );
}
