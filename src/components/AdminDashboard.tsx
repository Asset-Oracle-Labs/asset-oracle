
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { readMarketInfluence } from "../utils/marketInfluence";
import { useAllPublishedMarkets, useHasWalletSession } from "../data/queries";
import { createPortal } from "react-dom";
import { ShieldCheck, RefreshCw, Check, X, MessageSquareWarning } from "lucide-react";
import ReferralReviewPanel from "./ReferralReviewPanel";
import BotActivity from "./BotActivity";
import OwnerHealthPanel from "./OwnerHealthPanel";
import OwnerSecurityPanel from "./OwnerSecurityPanel";
import ChainAdminPanel from "./ChainAdminPanel";
import OwnerSettingsPanel, { type SettingsGroup } from "./OwnerSettingsPanel";
import ResponsiveSectionTabs from "./ResponsiveSectionTabs";
import OwnerDatabasePanel from "./OwnerDatabasePanel";
import OwnerValidationPanel from "./OwnerValidationPanel";
import OwnerMatchCardsPanel from "./OwnerMatchCardsPanel";
import CompetitionAdmin from "./engagement/CompetitionAdmin";
import SupportInboxPanel, { SupportInboxNotice } from "./support/SupportInboxPanel";
import CommentModeration from "./engagement/CommentModeration";
import PointsAdjustPanel from "./PointsAdjustPanel";
import AmbassadorsPanel from "./AmbassadorsPanel";
import ProviderEvidenceCollectionPanel from "./ProviderEvidenceCollectionPanel";
import ProviderEvidenceReviewPanel from "./ProviderEvidenceReviewPanel";
import { friendlyError } from "../utils/friendlyError";
import { API_BASE_URL } from "../config/env";

// Each section has its own address: /admin/automated, /market-creators/candidates, /admin/fees…
// No "validators" section: on Markets V5 the owner is not one of the five Verify validators, so voting tools are
// shown only to validators on their own page.
// "settings" is only an old address (/admin/settings/fees): it opens the matching Settings section.
const ADMIN_SECTIONS = [
  "proposals", "automated", "candidates", "publication",
  "evidence", "validation", "match-cards",
  "health", "chains", "database",
  "referrals", "points", "competition", "ambassadors", "support", "comments",
  "ownership", "fee-wallets", "fees", "pausing", "security",
  "settings",
] as const;
type AdminSection = Exclude<typeof ADMIN_SECTIONS[number], "settings">;

const SECTION_LABELS: Record<AdminSection, string> = {
  proposals: "Normal proposals",
  automated: "Automated markets",
  candidates: "Generated candidates",
  publication: "Awaiting publication",
  evidence: "Provider evidence",
  validation: "Validation",
  "match-cards": "Match cards",
  health: "Health",
  chains: "EVM chains",
  database: "Database",
  referrals: "Referral review",
  points: "Points",
  competition: "Weekly competition",
  ambassadors: "Ambassadors",
  support: "Support inbox",
  comments: "Comments",
  ownership: "Ownership",
  "fee-wallets": "Fee wallets",
  fees: "Fees",
  pausing: "Pausing",
  security: "Security",
};

// Owner, 23 Dec 2026: the sections are grouped in five categories, each with its own row of sections.
// Settings also holds Security (owner only): the audit findings and the on-chain controls on every chain.
const ADMIN_CATEGORIES: { key: string; label: string; sections: AdminSection[] }[] = [
  { key: "market", label: "Market", sections: ["proposals", "automated", "candidates", "publication"] },
  { key: "verify", label: "Verify", sections: ["evidence", "validation", "match-cards"] },
  { key: "status", label: "Status", sections: ["health", "chains", "database"] },
  { key: "approval", label: "Approval", sections: ["referrals", "points", "competition", "ambassadors", "support", "comments"] },
  { key: "settings", label: "Settings", sections: ["ownership", "fee-wallets", "fees", "pausing", "security"] },
];

const SETTINGS_SECTION_GROUP: Partial<Record<AdminSection, SettingsGroup>> = {
  ownership: "ownership",
  "fee-wallets": "fee-wallets",
  fees: "fees",
  pausing: "control",
};
const OLD_SETTINGS_ADDRESS: Record<string, AdminSection> = { ownership: "ownership", fees: "fees", "fee-wallets": "fee-wallets", control: "pausing" };

/** Who sees each section. Unchanged from the single Section menu: market creators see the Market reviews only, and
 * the Settings sections show to every admin wallet allowed on /admin except market creators. */
function canSeeSection(section: AdminSection, role: WalletRole): boolean {
  if (section === "automated") return true;
  if (section === "proposals" || section === "candidates") return role === "OWNER" || role === "MARKET_CREATOR";
  if (SETTINGS_SECTION_GROUP[section]) return role !== "MARKET_CREATOR";
  return role === "OWNER";
}

function formatProposalTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  const wat = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", dateStyle: "medium", timeStyle: "short", hour12: false }).format(date);
  const utc = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", dateStyle: "medium", timeStyle: "short", hour12: false }).format(date);
  return `${wat} WAT (${utc} UTC)`;
}
import {
  ensureWalletSession,
  getPrivateAutomatedMarkets,
  decideAutomatedMarket,
  decideManualMarketProposal,
  requestProposalChanges,
  saveProposalReviewNote,
  CHANGES_WINDOW_MINUTES,
  type StoredMarketProposal,
  listGeneratedMarketCandidates,
  decideGeneratedMarketCandidate,
  type GeneratedMarketCandidate,
  type WalletRole,
} from "../markets/marketApi";
import { NETWORK } from "../config/network";
import { useRouteTab } from "../hooks/useRouteTab";
import { OverdueHeading, useTimeSlots } from "./TimeSlotBar";
import { formatLagosDeadline } from "../utils/timeSlots";

/** Proposals must be approved at least 3 hours before they close, so people have time to stake. */
const APPROVAL_LEAD_MS = 3 * 60 * 60_000;
/** Latest time to act on a proposal; finished ones have no deadline and sort last. */
function approveByMs(proposal: { status: string; closesAt: string }): number {
  if (proposal.status !== "PENDING_APPROVAL" && proposal.status !== "CHANGES_REQUESTED") return Number.NaN;
  return Date.parse(proposal.closesAt) - APPROVAL_LEAD_MS;
}
function candidateApproveByMs(candidate: { proposal: { closesAt: string } }): number {
  return Date.parse(candidate.proposal.closesAt) - APPROVAL_LEAD_MS;
}

const API = API_BASE_URL;

type AdminLists = {
  proposals: StoredMarketProposal[];
  evidence: StoredMarketProposal[];
  automated: StoredMarketProposal[];
  candidates: GeneratedMarketCandidate[];
};

// Lists loaded on this dashboard are kept for the visit (per wallet), so leaving and coming back
// shows them at once instead of an empty page with a "Load" button.
const adminListCache = new Map<string, AdminLists>();
const emptyLists = (): AdminLists => ({ proposals: [], evidence: [], automated: [], candidates: [] });

/** Reviewer reasons must be long enough to be useful and short enough to read. Matches the server's limits. */
const MIN_NOTE_LENGTH = 10;
const MAX_NOTE_LENGTH = 500;

type Decision = "APPROVED" | "REJECTED" | "CHANGES";

type Props = {
  address?: string;
  role: WalletRole;
  signMessage: (message: string) => Promise<string>;
};

export default function AdminDashboard({
  address,
  role,
  signMessage,
}: Props) {
  const cacheKey = (address ?? "").toLowerCase();
  const cached = adminListCache.get(cacheKey) ?? emptyLists();
  const [proposals, setProposals] = useState<StoredMarketProposal[]>(cached.proposals);
  const [evidenceProposals, setEvidenceProposals] = useState<StoredMarketProposal[]>(cached.evidence);
  // Refundable or cancelled markets need no evidence any more (the bot and validators could not settle them),
  // so they leave the provider evidence page.
  // The whole list, so older refunded markets stay off the evidence page too.
  const publishedMarkets = useAllPublishedMarkets();
  const evidenceShown = useMemo(() => {
    const ended = new Set((publishedMarkets.data ?? [])
      .filter((market) => market.onchainLifecycleStatus === "REFUNDABLE" || market.onchainLifecycleStatus === "CANCELLED")
      .map((market) => market.id));
    return ended.size ? evidenceProposals.filter((proposal) => !ended.has(proposal.id)) : evidenceProposals;
  }, [evidenceProposals, publishedMarkets.data]);
  const [automatedProposals, setAutomatedProposals] = useState<StoredMarketProposal[]>(cached.automated);
  const [generatedCandidates, setGeneratedCandidates] = useState<GeneratedMarketCandidate[]>(cached.candidates);
  useEffect(() => {
    if (!cacheKey) return;
    adminListCache.set(cacheKey, { proposals, evidence: evidenceProposals, automated: automatedProposals, candidates: generatedCandidates });
  }, [cacheKey, proposals, evidenceProposals, automatedProposals, generatedCandidates]);
  const hasSession = useHasWalletSession(address);
  // Which list is loading. Every action waits while one loads, but only the button that was pressed shows the progress text.
  const [loadingKey, setLoadingKey] = useState<"" | "proposals" | "evidence" | "candidates" | "automated">("");
  const loading = loadingKey !== "";
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState<{ id: string; status: Decision } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [noteError, setNoteError] = useState("");
  const [routeSection, setActiveSection] = useRouteTab(`admin-section:${role}`, ADMIN_SECTIONS, "proposals");
  // Only the owner can press "Publish". The lifecycle bot publishes approved markets automatically;
  // the owner is the backup when the bot has not done it.

  useEffect(() => {
    if (role === "MARKET_CREATOR") setActiveSection("proposals");
  }, [role]);

  // An old /admin/settings/<group> address opens the matching Settings section.
  useEffect(() => {
    if (routeSection !== "settings") return;
    const group = decodeURIComponent(window.location.pathname.split("/").filter(Boolean)[2] ?? "");
    setActiveSection(OLD_SETTINGS_ADDRESS[group] ?? "ownership");
  }, [routeSection]);

  const categories = useMemo(() => ADMIN_CATEGORIES
    .map((category) => ({ ...category, sections: category.sections.filter((section) => canSeeSection(section, role)) }))
    .filter((category) => category.sections.length > 0), [role]);
  const visibleSections = categories.flatMap((category) => category.sections);
  // A section this wallet cannot see (or the old "settings" address, until it is redirected) opens the first one it can.
  const activeSection: AdminSection = (visibleSections as readonly string[]).includes(routeSection)
    ? routeSection as AdminSection
    : (visibleSections[0] ?? "automated");
  const activeCategory = categories.find((category) => category.sections.includes(activeSection)) ?? categories[0];
  // The section last opened in each category, so going back to a category returns to it.
  const lastInCategory = useRef(new Map<string, AdminSection>());
  if (activeCategory) lastInCategory.current.set(activeCategory.key, activeSection);

  const authenticate = useCallback(async () => {
    if (!address) throw new Error("Connect your admin wallet first.");

    const session = await ensureWalletSession(address, signMessage);
    return { address, token: session.token };
  }, [address, signMessage]);
  // The Settings sections (Ownership, Fee wallets, Fees, Pausing) hold the owner's setup items.
  const settingsGroup = SETTINGS_SECTION_GROUP[activeSection];

  const loadProposals = useCallback(async () => {
    if (!address) {
      setError("Connect the configured admin wallet to continue.");
      return;
    }

    setLoadingKey("proposals");
    setError("");

    try {
      const session = await authenticate();
      const response = await fetch(`${API}/api/markets/admin/proposals/list/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Unable to load proposals.");
      }

      const allProposals = ((data.proposals ?? []) as StoredMarketProposal[]).map((proposal) => ({ ...proposal, influence: readMarketInfluence(proposal.influence) }));
      setProposals(allProposals.filter((proposal) => proposal.origin !== "AUTOMATED").slice().sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()));
    } catch (err) {
      setError(friendlyError(err, "Request failed."));
    } finally {
      setLoadingKey("");
    }
  }, [address, authenticate]);

  const loadEvidenceProposals = useCallback(async () => {
    if (!address) {
      setError("Connect the configured owner wallet to continue.");
      return;
    }

    setLoadingKey("evidence");
    setError("");
    try {
      const session = await authenticate();
      const response = await fetch(`${API}/api/markets/admin/evidence/proposals/session`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
        body: JSON.stringify({ address }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Unable to load approved evidence proposals.");
      setEvidenceProposals((data.proposals ?? []) as StoredMarketProposal[]);
    } catch (err) {
      setError(friendlyError(err, "Unable to load approved evidence proposals."));
    } finally {
      setLoadingKey("");
    }
  }, [address, authenticate]);

  const loadGeneratedCandidates = useCallback(async () => {
    if (!address) {
      setError("Connect an authorized reviewer wallet to continue.");
      return;
    }
    setLoadingKey("candidates");
    setError("");
    setNotice("");
    try {
      await authenticate();
      const data = await listGeneratedMarketCandidates(address);
      setGeneratedCandidates(data.candidates ?? []);
    } catch (err) {
      setError(friendlyError(err, "Unable to load generated candidates."));
    } finally {
      setLoadingKey("");
    }
  }, [address, authenticate]);

  async function reviewGeneratedCandidate(candidateId: string, decision: "DISMISSED" | "PROMOTED") {
    if (!address) return;
    setBusyId(candidateId);
    setError("");
    setNotice("");
    try {
      await authenticate();
      await decideGeneratedMarketCandidate(candidateId, address, decision);
      setGeneratedCandidates((current) => current.filter((candidate) => candidate.id !== candidateId));
      if (decision === "PROMOTED") {
        setNotice("Candidate promoted into the normal proposal queue. It still requires the usual approval.");
      } else {
        setNotice("Generated candidate dismissed.");
      }
    } catch (err) {
      setError(friendlyError(err, "Unable to review generated candidate."));
    } finally {
      setBusyId("");
    }
  }

  const loadAutomatedProposals = useCallback(async () => {
    if (!address) {
      setError("Connect an authorized market-maker wallet to continue.");
      return;
    }
    setLoadingKey("automated");
    setError("");
    try {
      await authenticate();
      const data = await getPrivateAutomatedMarkets(address);
      setAutomatedProposals((data.proposals ?? []).slice().sort((a: StoredMarketProposal, b: StoredMarketProposal) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()));
    } catch (err) {
      setError(friendlyError(err, "Unable to load private automated markets."));
    } finally {
      setLoadingKey("");
    }
  }, [address, authenticate]);

  // A different wallet never sees the previous wallet's lists.
  const previousAddress = useRef(address);
  useEffect(() => {
    if (previousAddress.current === address) return;
    previousAddress.current = address;
    const next = adminListCache.get((address ?? "").toLowerCase()) ?? emptyLists();
    setProposals(next.proposals);
    setEvidenceProposals(next.evidence);
    setAutomatedProposals(next.automated);
    setGeneratedCandidates(next.candidates);
    setNotice("");
    setError("");
  }, [address]);

  // With a session already in this browser no signature is needed, so the open section loads
  // (or quietly refreshes) by itself.
  const autoLoadedSection = useRef<string>("");
  useEffect(() => {
    if (!address || !hasSession) return;
    const key = `${cacheKey}:${activeSection}`;
    if (autoLoadedSection.current === key) return;
    autoLoadedSection.current = key;
    if (activeSection === "proposals") void loadProposals();
    else if (activeSection === "automated") void loadAutomatedProposals();
    else if (activeSection === "candidates") void loadGeneratedCandidates();
    else if (activeSection === "publication") { void loadProposals(); void loadAutomatedProposals(); }
    // Provider evidence loads from its own tab button.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, hasSession, activeSection]);

  function decide(id: string, status: Decision) {
    setReviewNote("");
    setNoteError("");
    setConfirmation({ id, status });
  }

  function closeConfirmation() {
    setConfirmation(null);
    setReviewNote("");
    setNoteError("");
  }

  async function confirmDecision() {
    if (!confirmation) return;
    const { id, status } = confirmation;
    const selected = proposals.find((proposal) => proposal.id === id) ?? automatedProposals.find((proposal) => proposal.id === id);
    const isAutomated = selected?.origin === "AUTOMATED";
    const note = reviewNote.trim();

    // A reason is required when sending a proposal back, and when rejecting someone's proposal.
    const needsNote = status === "CHANGES" || (status === "REJECTED" && !isAutomated);
    if (needsNote && (note.length < MIN_NOTE_LENGTH || note.length > MAX_NOTE_LENGTH)) {
      setNoteError(`Write a reason of ${MIN_NOTE_LENGTH} to ${MAX_NOTE_LENGTH} characters so the proposer knows what to fix.`);
      return;
    }

    closeConfirmation();
    setBusyId(id);
    setError("");
    setNotice("");

    try {
      await authenticate();
      if (status === "CHANGES") {
        const result = await requestProposalChanges(id, address!, note, signMessage);
        setProposals((current) => current.map((proposal) => proposal.id === id ? result.proposal : proposal));
        setNotice(result.message);
      } else if (isAutomated) {
        const result = await decideAutomatedMarket(id, address!, status);
        setAutomatedProposals((current) => current.map((proposal) => proposal.id === id ? result.proposal : proposal));
        setNotice(`Automated market ${status.toLowerCase()} successfully.`);
      } else {
        const result = await decideManualMarketProposal(id, address!, status, signMessage);
        let decided = result.proposal;
        let noteSaved = true;
        if (status === "REJECTED" && note) {
          try {
            const saved = await saveProposalReviewNote(id, address!, note, signMessage);
            decided = saved.proposal;
          } catch {
            noteSaved = false;
          }
        }
        setProposals((current) => current.map((proposal) => proposal.id === id ? decided : proposal)
          .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()));
        if (status === "APPROVED") {
          setNotice(`Proposal approved. Any escrowed 10 ${NETWORK.feeToken.symbol} fee has been released to Treasury.`);
        } else {
          setNotice(
            `Proposal rejected. Any escrowed 10 ${NETWORK.feeToken.symbol} fee has been refunded to its original wallet.` +
            (noteSaved ? " The reason was saved for the proposer." : " The reason could not be saved, so the proposer will not see it. Try saving it again."),
          );
        }
      }
    } catch (err) {
      setError(friendlyError(err, "Decision failed."));
    } finally {
      setBusyId("");
    }
  }

  const pending = proposals.filter(
    (proposal) => proposal.status === "PENDING_APPROVAL",
  );
  const waitingForChanges = proposals.filter(
    (proposal) => proposal.status === "CHANGES_REQUESTED",
  );
  const pendingAutomated = automatedProposals.filter(
    (proposal) => proposal.status === "PENDING_APPROVAL",
  );
  // Market creators only see what still needs their decision: once they approve, reject or send a proposal back,
  // it leaves their list. The owner sees everything, and approved markets wait under "Awaiting publication".
  const isOwner = role === "OWNER";
  const visibleProposals = isOwner ? proposals : pending;
  // A market that was never published before its closing time can no longer go live: it leaves the list,
  // but still counts in the totals above it.
  const missedAutomated = automatedProposals.filter((proposal) => !proposal.onchainMarketId && Date.parse(proposal.closesAt) <= Date.now());
  const visibleAutomated = (isOwner ? automatedProposals : pendingAutomated).filter((proposal) => !missedAutomated.includes(proposal));
  const awaitingPublication = [...proposals, ...automatedProposals]
    .filter((proposal) => proposal.status === "APPROVED" && !proposal.onchainMarketId)
    .sort((a, b) => new Date(a.closesAt).getTime() - new Date(b.closesAt).getTime());
  // Work lists sorted by deadline and split into 4-hour windows (Lagos time).
  const proposalSlots = useTimeSlots(visibleProposals, approveByMs);
  const automatedSlots = useTimeSlots(visibleAutomated, approveByMs);
  const candidateSlots = useTimeSlots(generatedCandidates, candidateApproveByMs);

  function publishArea(proposal: StoredMarketProposal) {
    if (proposal.status !== "APPROVED") return null;
    if (isOwner) {
      // The bot publishes approved markets; the owner sees its progress and the market ID once it is live.
      return (
        <div className="resolution-preview" style={{ marginTop: 16 }}>
          <h4>On-chain publication</h4>
          <BotActivity proposal={proposal} address={address} />
          {proposal.onchainMarketId && <p role="status">Market ID: <strong>{proposal.onchainMarketId}</strong></p>}
        </div>
      );
    }
    if (proposal.onchainMarketId) return null;
    return (
      <p className="disabled-note" role="status">
        Approved. The automation bot publishes approved markets on {NETWORK.label}.
      </p>
    );
  }

  const chooseSection = (section: AdminSection) => {
    setActiveSection(section);
    if (section === "evidence") void loadEvidenceProposals();
  };

  return (
    <section className="page-section admin-dashboard">
      <div className="section-heading">
        <div>
          <span className="eyebrow">RESTRICTED ACCESS</span>
          <h1>{role === "OWNER" ? "Market Operations" : "Market Creator Review"}</h1>
          <p>{role === "OWNER" ? "Review manual proposals and manage API-generated markets." : "Review and decide normal proposals and automated market proposals."}</p>
        </div>
        <ShieldCheck size={30} />
      </div>

      {isOwner && activeSection !== "support" && <SupportInboxNotice address={address} onOpen={() => chooseSection("support")} />}

      {categories.length > 1 && (
        <ResponsiveSectionTabs as="nav" className="page-section-tabs admin-category-tabs" ariaLabel="Admin category">
          {categories.map((category) => (
            <button
              key={category.key}
              type="button"
              aria-pressed={category.key === activeCategory?.key}
              onClick={() => chooseSection(lastInCategory.current.get(category.key) ?? category.sections[0])}
            >
              {category.label}
            </button>
          ))}
        </ResponsiveSectionTabs>
      )}
      {activeCategory && (
        <ResponsiveSectionTabs as="div" className="page-section-tabs admin-subsection-tabs" ariaLabel={`${activeCategory.label} sections`}>
          {activeCategory.sections.map((section) => (
            <button key={section} type="button" aria-pressed={section === activeSection} onClick={() => chooseSection(section)}>
              {SECTION_LABELS[section]}
            </button>
          ))}
        </ResponsiveSectionTabs>
      )}

      {/* Not gated on the backend's OWNER role:
          a new owner wallet must reach the ownership tools before the backend's ADMIN_WALLET_ADDRESS is switched to it.
          The /admin page itself is limited to VITE_ADMIN_WALLET_ADDRESSES. */}
      {settingsGroup && (
        <OwnerSettingsPanel group={settingsGroup} address={address} isOwner={isOwner} authenticate={authenticate} />
      )}

      {(role === "OWNER" || role === "MARKET_CREATOR") && activeSection === "proposals" && <>
      <div className="account-summary-grid admin-summary-grid">
        <article className="account-summary-card">
          <span>Total proposals loaded</span>
          <strong>{proposals.length}</strong>
        </article>
        <article className="account-summary-card">
          <span>Pending review</span>
          <strong>{pending.length}</strong>
        </article>
        <article className="account-summary-card">
          <span>Waiting for changes</span>
          <strong>{waitingForChanges.length}</strong>
        </article>
        <article className="account-summary-card">
          <span>Approved</span>
          <strong>
            {proposals.filter((p) => p.status === "APPROVED").length}
          </strong>
        </article>
      </div>

      <button
        className="primary-button"
        type="button"
        onClick={loadProposals}
        disabled={loading || !!busyId || !address}
      >
        <RefreshCw size={16} />
        {loadingKey === "proposals" ? "Authenticating and loading..." : "Load proposals"}
      </button>

      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}

      {!address && (
        <div className="empty-state">
          <h3>Connect your admin wallet</h3>
          <p>Only the wallet authorized by the backend can review proposals.</p>
        </div>
      )}

      {address && !loading && proposals.length === 0 && !error && (
        <div className="empty-state">
          <h3>No proposals loaded</h3>
          <p>Select “Load proposals” to authenticate and retrieve submissions.</p>
        </div>
      )}

      {visibleProposals.length > 0 && proposalSlots.bar}
      <OverdueHeading count={proposalSlots.overdue.length} />
      <div className="market-grid admin-proposal-grid">
        {[...proposalSlots.overdue, ...proposalSlots.shown].map((proposal) => (
          <article className={`market-card${proposalSlots.overdue.includes(proposal) ? " time-slot-overdue-item" : ""}`} key={proposal.id}>
            <div className="market-card-top">
              <span className="market-category">{proposal.category}</span>
              <span className="market-status">
                {proposal.status.replaceAll("_", " ")}
              </span>
            </div>

            {proposal.reviewPath === "BOT" && (
              <p className="disabled-note" role="status">
                Regional creator proposal · {proposal.botCheckedAt ? "passed the bot's check" : "bot check pending"} · only the owner wallet can approve or reject it.
              </p>
            )}

            {proposal.supportCheck && proposal.status === "PENDING_APPROVAL" && (
              <p className="proposal-support-check" role="note">
                <span className="support-badge">Support: {proposal.supportCheck.verdict === "LOOKS_GOOD" ? "looks good" : "needs work"}</span> {proposal.supportCheck.note}
              </p>
            )}

            {proposal.influence && (
              <p className="market-influence-label" role="note">
                <strong>Can be influenced.</strong> {proposal.influence.note} {isOwner ? "Only you can approve it, as the owner." : "Only the owner wallet can approve it; you can still request changes or reject it."}
              </p>
            )}

            {proposal.status === "PENDING_APPROVAL" && (proposal.reviewPath !== "BOT" || isOwner) && (
              <div className="hero-actions admin-proposal-actions">
                <button
                  className="primary-button"
                  type="button"
                  disabled={!!busyId || loading || Boolean(proposal.influence && !isOwner)}
                  title={proposal.influence && !isOwner ? "Only the owner wallet can approve a market a player could move." : undefined}
                  onClick={() => decide(proposal.id, "APPROVED")}
                >
                  <Check size={16} />
                  {busyId === proposal.id ? "Processing..." : "Approve"}
                </button>
                {proposal.reviewPath !== "BOT" && <button
                  className="text-action"
                  type="button"
                  disabled={!!busyId || loading}
                  onClick={() => decide(proposal.id, "CHANGES")}
                >
                  <MessageSquareWarning size={16} /> Request changes
                </button>}
                <button
                  className="text-action"
                  type="button"
                  disabled={!!busyId || loading}
                  onClick={() => decide(proposal.id, "REJECTED")}
                >
                  <X size={16} /> Reject
                </button>
              </div>
            )}

            {proposal.status === "CHANGES_REQUESTED" && (
              <div className="hero-actions admin-proposal-actions">
                <p className="disabled-note" role="status">
                  Sent back to the proposer. They have {CHANGES_WINDOW_MINUTES} minutes to resubmit. If they do not, it closes and any fee is refunded automatically.
                </p>
                <button
                  className="text-action"
                  type="button"
                  disabled={!!busyId || loading}
                  onClick={() => decide(proposal.id, "REJECTED")}
                >
                  <X size={16} /> Reject now
                </button>
              </div>
            )}

            <h3>{proposal.question}</h3>
            <p className="market-description">{proposal.description}</p>
            <div className="market-meta"><span>Resolution rule</span><span>{proposal.resolutionRule?.description || "Not provided"}</span></div>
            <div className="market-meta"><span>Evidence source ID</span><span>{proposal.resolutionRule?.sourceId || "Not provided"}</span></div>
            {proposal.reviewNote && (proposal.status === "CHANGES_REQUESTED" || proposal.status === "REJECTED") && (
              <div className="proposal-review-note">
                <strong>{proposal.status === "REJECTED" ? "Reason for rejection" : "Changes requested"}</strong>
                <p>{proposal.reviewNote}</p>
              </div>
            )}

            {publishArea(proposal)}

            {Number.isFinite(approveByMs(proposal)) && <div className="market-meta"><span>Act before</span><span>{formatLagosDeadline(approveByMs(proposal))}</span></div>}
            <div className="market-meta">
              <span>Submitted</span>
              <span>{new Date(proposal.submittedAt).toLocaleDateString()}</span>
            </div>
            <div className="market-meta">
              <span>Closes</span>
              <span>{formatProposalTime(proposal.closesAt)}</span>
            </div>
            <div className="market-meta">
              <span>Resolves</span>
              <span>{formatProposalTime(proposal.resolvesAt)}</span>
            </div>

          </article>
        ))}
      </div>
      </>}
      {activeSection === "automated" && <>
        <div className="account-summary-grid admin-summary-grid">
          <article className="account-summary-card"><span>Private automated markets</span><strong>{automatedProposals.length}</strong></article>
          <article className="account-summary-card"><span>Awaiting approval</span><strong>{pendingAutomated.filter((p) => !missedAutomated.includes(p)).length}</strong></article>
          <article className="account-summary-card"><span>Approved, awaiting publication</span><strong>{automatedProposals.filter((p) => p.status === "APPROVED" && !p.onchainMarketId && !missedAutomated.includes(p)).length}</strong></article>
          <article className="account-summary-card"><span>Not published before closing (hidden)</span><strong>{missedAutomated.length}</strong></article>
        </div>
        <button className="primary-button" type="button" onClick={loadAutomatedProposals} disabled={loading || !!busyId || !address}>
          <RefreshCw size={16} /> {loadingKey === "automated" ? "Loading private markets..." : "Load automated markets"}
        </button>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {address && !loading && automatedProposals.length === 0 && !error && <div className="empty-state"><h3>No private automated markets loaded</h3><p>Select “Load automated markets” to retrieve API-generated markets.</p></div>}
        {visibleAutomated.length > 0 && automatedSlots.bar}
        <OverdueHeading count={automatedSlots.overdue.length} />
        <div className="market-grid admin-proposal-grid">
          {[...automatedSlots.overdue, ...automatedSlots.shown].map((proposal) => <article className={`market-card${automatedSlots.overdue.includes(proposal) ? " time-slot-overdue-item" : ""}`} key={proposal.id}>
            <div className="market-card-top"><span className="market-category">{proposal.category}</span><span className="market-status">{proposal.status.replaceAll("_", " ")}</span></div>
            {proposal.status === "PENDING_APPROVAL" && <div className="hero-actions admin-proposal-actions">
              <button className="primary-button" type="button" disabled={!!busyId || loading} onClick={() => decide(proposal.id, "APPROVED")}><Check size={16} /> {busyId === proposal.id ? "Processing..." : "Approve"}</button>
              <button className="text-action" type="button" disabled={!!busyId || loading} onClick={() => decide(proposal.id, "REJECTED")}><X size={16} /> Reject</button>
            </div>}
            <h3>{proposal.question}</h3><p className="market-description">{proposal.description}</p>
            <div className="market-meta"><span>Source ID</span><span>{proposal.resolutionRule?.sourceId || "Not provided"}</span></div>
            <div className="market-meta"><span>Visibility</span><span>{proposal.visibility}</span></div>
            {Number.isFinite(approveByMs(proposal)) && <div className="market-meta"><span>Act before</span><span>{formatLagosDeadline(approveByMs(proposal))}</span></div>}
            {publishArea(proposal)}
            <div className="market-meta"><span>Submitted</span><span>{new Date(proposal.submittedAt).toLocaleDateString()}</span></div>
            <div className="market-meta"><span>Closes</span><span>{formatProposalTime(proposal.closesAt)}</span></div>
            <div className="market-meta"><span>Resolves</span><span>{formatProposalTime(proposal.resolvesAt)}</span></div>
          </article>)}
        </div>
      </>}
      {isOwner && activeSection === "publication" && <>
        <div className="account-summary-grid admin-summary-grid">
          <article className="account-summary-card"><span>Approved, awaiting publication</span><strong>{awaitingPublication.length}</strong></article>
        </div>
        <p className="market-description">Every approved market waits here until it is on-chain. The automation bot publishes them by itself within about a minute; use Publish only if one is stuck.</p>
        <button className="primary-button" type="button" onClick={() => { void loadProposals(); void loadAutomatedProposals(); }} disabled={loading || !!busyId || !address}>
          <RefreshCw size={16} /> {loadingKey === "proposals" || loadingKey === "automated" ? "Loading..." : "Refresh list"}
        </button>
        {error && <p role="alert">{error}</p>}
        {address && !loading && awaitingPublication.length === 0 && !error && <div className="empty-state"><h3>Nothing waiting</h3><p>Every approved market has been published.</p></div>}
        <div className="market-grid admin-proposal-grid">
          {awaitingPublication.map((proposal) => <article className="market-card" key={proposal.id}>
            <div className="market-card-top"><span className="market-category">{proposal.category}</span><span className="market-status">{proposal.origin === "AUTOMATED" ? "AUTOMATED" : "MANUAL"}</span></div>
            <h3>{proposal.question}</h3>
            <div className="market-meta"><span>Closes</span><span>{formatProposalTime(proposal.closesAt)}</span></div>
            {publishArea(proposal)}
          </article>)}
        </div>
      </>}
      {(role === "OWNER" || role === "MARKET_CREATOR") && activeSection === "candidates" && <>
        <div className="account-summary-grid admin-summary-grid">
          <article className="account-summary-card"><span>Pending generated candidates</span><strong>{generatedCandidates.length}</strong></article>
          <article className="account-summary-card"><span>Who acts</span><strong>Only what the bot could not approve</strong></article>
        </div>
        <p className="market-description">The bot approves generated markets by itself. A candidate waits here only when one of its checks failed (you also get a Telegram alert). Check the source, metric and threshold, then promote it or dismiss it. Promoting creates a normal pending proposal; it does not publish a market.</p>
        <button className="primary-button" type="button" onClick={loadGeneratedCandidates} disabled={loading || !!busyId || !address}>
          <RefreshCw size={16} /> {loadingKey === "candidates" ? "Loading candidates..." : "Load generated candidates"}
        </button>
        {error && <p role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        {address && !loading && generatedCandidates.length === 0 && !error && <div className="empty-state"><h3>No pending candidates loaded</h3><p>Load the candidate queue to check for generated market drafts.</p></div>}
        {generatedCandidates.length > 0 && candidateSlots.bar}
        <OverdueHeading count={candidateSlots.overdue.length} />
        <div className="market-grid admin-proposal-grid">
          {[...candidateSlots.overdue, ...candidateSlots.shown].map((candidate) => <article className={`market-card${candidateSlots.overdue.includes(candidate) ? " time-slot-overdue-item" : ""}`} key={candidate.id}>
            <div className="market-card-top"><span className="market-category">{candidate.category}</span><span className="market-status">PENDING REVIEW</span></div>
            <h3>{candidate.proposal.question}</h3>
            <p className="market-description">{candidate.proposal.description}</p>
            <div className="market-meta"><span>Act before</span><span>{formatLagosDeadline(candidateApproveByMs(candidate))}</span></div>
            <div className="market-meta"><span>Template</span><span>{candidate.templateId}</span></div>
            <div className="market-meta"><span>Data source</span><span>{candidate.proposal.resolutionRule.sourceId}</span></div>
            <div className="market-meta"><span>Metric</span><span>{candidate.proposal.resolutionRule.metric}</span></div>
            <div className="market-meta"><span>Comparison</span><span>{candidate.proposal.resolutionRule.comparison} {candidate.proposal.resolutionRule.targetValue}{candidate.proposal.resolutionRule.currency ? ` ${candidate.proposal.resolutionRule.currency}` : ""}</span></div>
            <div className="market-meta"><span>Observation time</span><span>{formatProposalTime(candidate.proposal.resolutionRule.observationTime)}</span></div>
            <div className="market-meta"><span>Closes</span><span>{formatProposalTime(candidate.proposal.closesAt)}</span></div>
            <div className="market-meta"><span>Resolves</span><span>{formatProposalTime(candidate.proposal.resolvesAt)}</span></div>
            <div className="market-meta"><span>Generated</span><span>{formatProposalTime(candidate.createdAt)}</span></div>
            <div className="hero-actions admin-proposal-actions">
              <button className="primary-button" type="button" disabled={!!busyId || loading} onClick={() => void reviewGeneratedCandidate(candidate.id, "PROMOTED")}>
                <Check size={16} /> {busyId === candidate.id ? "Processing..." : "Promote to proposals"}
              </button>
              <button className="text-action" type="button" disabled={!!busyId || loading} onClick={() => void reviewGeneratedCandidate(candidate.id, "DISMISSED")}>
                <X size={16} /> Dismiss
              </button>
            </div>
          </article>)}
        </div>
      </>}
      {role === "OWNER" && activeSection === "evidence" && <>
        <ProviderEvidenceCollectionPanel address={address} signMessage={signMessage} proposals={evidenceShown} />
        <ProviderEvidenceReviewPanel canReview={false} address={address} signMessage={signMessage} proposals={evidenceShown} />
      </>}
      {role === "OWNER" && activeSection === "referrals" && <ReferralReviewPanel address={address} signMessage={signMessage} />}
      {role === "OWNER" && activeSection === "health" && <OwnerHealthPanel address={address} authenticate={authenticate} />}
      {role === "OWNER" && activeSection === "security" && <OwnerSecurityPanel address={address} authenticate={authenticate} />}
      {role === "OWNER" && activeSection === "chains" && <ChainAdminPanel address={address} authenticate={authenticate} />}
      {role === "OWNER" && activeSection === "competition" && <CompetitionAdmin />}
      {role === "OWNER" && activeSection === "comments" && <CommentModeration />}
      {role === "OWNER" && activeSection === "support" && <SupportInboxPanel />}
      {role === "OWNER" && activeSection === "points" && address && <PointsAdjustPanel address={address} signMessage={signMessage} />}
      {role === "OWNER" && activeSection === "ambassadors" && address && <AmbassadorsPanel address={address} signMessage={signMessage} />}
      {role === "OWNER" && activeSection === "validation" && <OwnerValidationPanel address={address} authenticate={authenticate} />}
      {role === "OWNER" && activeSection === "match-cards" && <OwnerMatchCardsPanel />}
      {role === "OWNER" && activeSection === "database" && <OwnerDatabasePanel address={address} authenticate={authenticate} />}

      {confirmation && createPortal((() => {
        const selectedProposal = proposals.find((proposal) => proposal.id === confirmation.id) ?? automatedProposals.find((proposal) => proposal.id === confirmation.id);
        const approving = confirmation.status === "APPROVED";
        const requestingChanges = confirmation.status === "CHANGES";
        const automated = selectedProposal?.origin === "AUTOMATED";
        const needsNote = requestingChanges || (!approving && !automated);
        return (
          <div
            className="approval-modal-backdrop"
            onClick={closeConfirmation}
          >
            <section
              className="approval-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="approval-modal-title"
              aria-describedby="approval-modal-description"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="approval-modal-icon" aria-hidden="true">
                {approving ? <ShieldCheck size={25} /> : requestingChanges ? <MessageSquareWarning size={25} /> : <X size={25} />}
              </div>
              <span className="approval-modal-eyebrow">ADMIN REVIEW · ASSET ORACLE</span>
              <h2 id="approval-modal-title">
                {automated
                  ? (approving ? "Approve automated market?" : "Reject automated market?")
                  : approving
                    ? "Approve market proposal?"
                    : requestingChanges
                      ? "Request changes?"
                      : "Reject market proposal?"}
              </h2>
              <p id="approval-modal-description">
                {approving
                  ? (automated
                    ? "One authorized market maker or the owner can approve this API-generated market. It stays private until the on-chain publication is confirmed."
                    : "This proposal will move to the approved stage and can then proceed to on-chain publication.")
                  : requestingChanges
                    ? `The proposer gets your reason and ${CHANGES_WINDOW_MINUTES} minutes to edit and resubmit. If they do not, the proposal closes and any fee they paid is refunded automatically.`
                    : automated
                      ? "This market will be rejected and will remain private."
                      : "This proposal will be rejected and any fee will be refunded. The proposer will see your reason."}
              </p>
              {selectedProposal && (
                <div className="approval-modal-proposal">
                  <span>PROPOSAL</span>
                  <strong>{selectedProposal.question}</strong>
                  <small>{selectedProposal.category}</small>
                </div>
              )}
              {needsNote && (
                <div className="approval-modal-reason">
                  <label htmlFor="review-note">{requestingChanges ? "What should the proposer change?" : "Why is it being rejected?"}</label>
                  <textarea
                    id="review-note"
                    rows={4}
                    maxLength={MAX_NOTE_LENGTH}
                    value={reviewNote}
                    onChange={(event) => { setReviewNote(event.target.value); setNoteError(""); }}
                    placeholder={requestingChanges ? "For example: Name the exact data source and say what happens if the match is postponed." : "For example: The question cannot be verified from a public source."}
                  />
                  <small>{reviewNote.trim().length}/{MAX_NOTE_LENGTH} characters (at least {MIN_NOTE_LENGTH})</small>
                  {noteError && <p role="alert">{noteError}</p>}
                </div>
              )}
              <div className="approval-modal-actions">
                <button
                  className="approval-modal-cancel"
                  type="button"
                  onClick={closeConfirmation}
                >
                  Cancel
                </button>
                <button
                  className={approving ? "approval-modal-confirm" : "approval-modal-confirm approval-modal-confirm-danger"}
                  type="button"
                  onClick={() => void confirmDecision()}
                >
                  {approving ? <Check size={16} /> : requestingChanges ? <MessageSquareWarning size={16} /> : <X size={16} />}
                  {approving ? "Confirm approval" : requestingChanges ? "Send back to proposer" : "Confirm rejection"}
                </button>
              </div>
            </section>
          </div>
        );
      })(), document.body)}
    </section>
  );
}
