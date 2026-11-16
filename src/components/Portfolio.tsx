import { friendlyError } from "../utils/friendlyError";
import { getWalletAccountData, type WalletAccountData } from "../markets/marketApi";

import { useEffect, useState } from "react";
import {
  createPublicClient,
  formatUnits,
  http,
  isAddress,
  type Address,
} from "viem";
import {
  RefreshCw,
  WalletCards,
  ExternalLink,
} from "lucide-react";
import { NETWORK } from "../config/network";

type PortfolioProps = {
  address?: Address;
  onConnect: () => void;
};

const CHAIN_ID = NETWORK.chainId;
const RPC_URL = NETWORK.rpcUrl;
const EXPLORER = NETWORK.explorerUrl;
const FEE_TOKEN_SYMBOL = NETWORK.feeToken.symbol;
const FEE_TOKEN_ADDRESS: Address = NETWORK.feeToken.address;
// On-chain symbols accepted for the fee token. Testnet keeps the two symbols it always accepted.
const EXPECTED_TOKEN_SYMBOLS = NETWORK.isTestnet
  ? ["usdc", "ausdc.e"]
  : [FEE_TOKEN_SYMBOL.toLowerCase()];

const publicClient = createPublicClient({
  transport: http(RPC_URL, {
    timeout: 12_000,
    retryCount: 0,
  }),
});

const ERC20_ABI = [
  {
    type: "function",
    name: "balanceOf",
    stateMutability: "view",
    inputs: [{ name: "account", type: "address" }],
    outputs: [{ name: "", type: "uint256" }],
  },
  {
    type: "function",
    name: "decimals",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "uint8" }],
  },
  {
    type: "function",
    name: "symbol",
    stateMutability: "view",
    inputs: [],
    outputs: [{ name: "", type: "string" }],
  },
] as const;

type PortfolioData = {
  balance: string;
  loading: boolean;
  error: string;
};

function formatBalance(value: string): string {
  const number = Number(value);

  if (!Number.isFinite(number)) return value;
  if (number === 0) return "0";
  if (number < 0.000001) return "< 0.000001";

  return number.toLocaleString(undefined, {
    maximumFractionDigits: 6,
  });
}

export default function Portfolio({
  address,
  onConnect,
}: PortfolioProps) {
  const [data, setData] = useState<PortfolioData>({
    balance: "",
    loading: false,
    error: "",
  });
  const [balanceRefreshKey, setBalanceRefreshKey] = useState(0);
  const [rwaData, setRwaData] = useState<PortfolioData>({ balance: "", loading: false, error: "" });
  const [positionsRefreshKey, setPositionsRefreshKey] = useState(0);
  const [accountData, setAccountData] = useState<WalletAccountData | null>(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [activePortfolioSection, setActivePortfolioSection] = useState<"balance" | "positions">("balance");

  // Refresh wallet token balances periodically and when users return after claiming faucet tokens.
  useEffect(() => {
    const refreshBalances = () => {
      if (document.visibilityState === "visible") {
        setBalanceRefreshKey((value) => value + 1);
      }
    };
    const interval = window.setInterval(refreshBalances, 15_000);
    window.addEventListener("focus", refreshBalances);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refreshBalances);
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (!address || !isAddress(address)) {
      setAccountData(null);
      setAccountError("");
      setAccountLoading(false);
      return () => { active = false; };
    }
    // Never display the previous wallet's positions while the next wallet loads.
    setAccountData(null);
    setAccountLoading(true);
    setAccountError("");
    void getWalletAccountData(address)
      .then((result) => { if (active) setAccountData(result); })
      .catch((error) => {
        if (active) {
          setAccountData(null);
          setAccountError(friendlyError(error, "Unable to load your market positions."));
        }
      })
      .finally(() => { if (active) setAccountLoading(false); });
    return () => { active = false; };
  }, [address, positionsRefreshKey]);

  useEffect(() => {
    let active = true;

    async function loadBalance() {
      if (!address || !isAddress(address)) {
        setData({ balance: "", loading: false, error: "" });
        return;
      }

      setData({ balance: "", loading: true, error: "" });

      try {
        const chainId = await publicClient.getChainId();

        if (chainId !== CHAIN_ID) {
          throw new Error(
            `RPC returned chain ID ${chainId}; expected ${CHAIN_ID}.`,
          );
        }

        const code = await publicClient.getBytecode({
          address: FEE_TOKEN_ADDRESS,
        });

        if (!code || code === "0x") {
          throw new Error(
            `No contract code found at the configured ${FEE_TOKEN_SYMBOL} address.`,
          );
        }

        const [rawBalance, decimals, symbol] = await Promise.all([
          publicClient.readContract({
            address: FEE_TOKEN_ADDRESS,
            abi: ERC20_ABI,
            functionName: "balanceOf",
            args: [address],
          }),
          publicClient.readContract({
            address: FEE_TOKEN_ADDRESS,
            abi: ERC20_ABI,
            functionName: "decimals",
          }),
          publicClient.readContract({
            address: FEE_TOKEN_ADDRESS,
            abi: ERC20_ABI,
            functionName: "symbol",
          }),
        ]);

        if (active) {
          setData({
            balance: formatUnits(rawBalance, decimals),
            loading: false,
            error: EXPECTED_TOKEN_SYMBOLS.includes(symbol.trim().toLowerCase())
              ? ""
              : "Token check failed.",
          });
        }
      } catch (error) {
        if (active) {
          setData({
            balance: "",
            loading: false,
            error:
              friendlyError(error, "Balance unavailable."),
          });
        }
      }
    }

    void loadBalance();

    return () => {
      active = false;
    };
  }, [address, balanceRefreshKey]);

  useEffect(() => {
    let active = true;

    async function loadRwaBalance() {
      if (!address || !isAddress(address)) {
        setRwaData({ balance: "", loading: false, error: "" });
        return;
      }
      setRwaData({ balance: "", loading: true, error: "" });
      try {
        const chainId = await publicClient.getChainId();
        if (chainId !== CHAIN_ID) {
          throw new Error(`RPC returned chain ID ${chainId}; expected ${CHAIN_ID}.`);
        }
        // RWA is the native Asset Chain testnet gas asset, so read the wallet's
        // native balance rather than querying an ERC-20 contract.
        const rawBalance = await publicClient.getBalance({ address });
        if (active) setRwaData({ balance: formatUnits(rawBalance, 18), loading: false, error: "" });
      } catch (error) {
        if (active) setRwaData({ balance: "", loading: false, error: friendlyError(error, "RWA balance unavailable.") });
      }
    }

    void loadRwaBalance();
    return () => { active = false; };
  }, [address, balanceRefreshKey]);

  return (
    <section className="page-section account-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">YOUR ASSETS</span>
          <h1>Your portfolio</h1>
          <p>
            View your {FEE_TOKEN_SYMBOL} and RWA {NETWORK.isTestnet ? "testnet " : ""}balances on Asset Chain.
          </p>
        </div>
        <div className="account-page-icon">
          <WalletCards size={25} />
        </div>
      </div>

      <div className="portfolio-network-banner">
        <span className="network-dot" />
        <div>
          <strong>{NETWORK.chainName}</strong>
          <p>Chain ID: {CHAIN_ID}</p>
        </div>
        <a
          href={EXPLORER}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Open ${NETWORK.chainName} explorer`}
        >
          <ExternalLink size={17} />
        </a>
      </div>

      {!address ? (
        <div className="account-empty-state">
          <div className="account-empty-icon">
            <WalletCards size={25} />
          </div>
          <h2>Sign in to continue</h2>
          <p>
            Sign in to view your {FEE_TOKEN_SYMBOL} and RWA balances.
          </p>
          <button
            className="primary-button"
            type="button"
            onClick={onConnect}
          >
            Connect wallet
          </button>
        </div>
      ) : (
        <>
          <div className="portfolio-wallet-card">
            <span>Connected wallet</span>
            <strong>
              {address.slice(0, 10)}...{address.slice(-8)}
            </strong>
          </div>

          <nav className="page-section-tabs" aria-label="Portfolio sections">
            <button type="button" className={activePortfolioSection === "balance" ? "active" : ""} aria-pressed={activePortfolioSection === "balance"} onClick={() => setActivePortfolioSection("balance")}>Token balance</button>
            <button type="button" className={activePortfolioSection === "positions" ? "active" : ""} aria-pressed={activePortfolioSection === "positions"} onClick={() => setActivePortfolioSection("positions")}>Market positions</button>
          </nav>
          {activePortfolioSection === "balance" && <>
          <div className="portfolio-token-heading">
            <div>
              <h2>Token balance</h2>
              <p>Read directly from the token contract.</p>
            </div>
            <button
              className="refresh-action-button portfolio-refresh-button"
              type="button"
              onClick={() => setBalanceRefreshKey((value) => value + 1)}
              disabled={data.loading}
            >
              <RefreshCw
                size={16}
                className={data.loading ? "refresh-action-spinning" : ""}
              />
              {data.loading ? "Refreshing..." : "Refresh"}
            </button>
          </div>

          <div className="portfolio-token-list">
            <article className="portfolio-token-card" aria-busy={data.loading}>
              <div className="portfolio-token-identity">
             
{FEE_TOKEN_SYMBOL === "USDC" ? (
<div className="portfolio-token-icon portfolio-token-usdc">
  <svg
    viewBox="0 0 48 48"
    width="42"
    height="42"
    role="img"
    aria-label="USDC logo"
  >
    <circle cx="24" cy="24" r="24" fill="#2775CA" />
    <g
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.6"
      strokeLinecap="round"
    >
      <path d="M17 10.5c-4 3.2-6.2 8-6.2 13.5s2.2 10.3 6.2 13.5" />
      <path d="M31 10.5c4 3.2 6.2 8 6.2 13.5s-2.2 10.3-6.2 13.5" />
    </g>
    <path
      d="M28.5 17.8c-1.1-1-2.7-1.5-4.6-1.5-3.2 0-5.2 1.5-5.2 3.9 0 2.3 1.8 3.3 5.1 4l1.5.3c2.2.5 3.2 1.1 3.2 2.4 0 1.4-1.5 2.3-3.9 2.3-2 0-3.8-.7-5-2"
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
    <path
      d="M24 13.5v21"
      stroke="#FFFFFF"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
  </svg>
</div>
) : (
<div className="portfolio-token-icon" aria-hidden="true">
  <svg viewBox="0 0 48 48" width="42" height="42">
    <circle cx="24" cy="24" r="24" fill="#1F2A37" />
    <text x="24" y="29" textAnchor="middle" fontSize="13" fontWeight="700" fill="#FFFFFF">{FEE_TOKEN_SYMBOL}</text>
  </svg>
</div>
)}

                <div>
                  <strong>{FEE_TOKEN_SYMBOL}</strong>
                  <p>{FEE_TOKEN_SYMBOL === "USDC" ? "Bridged USD Coin" : "Tether USD"}</p>
                </div>
              </div>

              <div className="portfolio-token-balance">
                <span>Balance</span>
                <strong>
                  {data.loading
                    ? "Loading..."
                    : data.error
                      ? "Unavailable"
                      : formatBalance(data.balance)}
                </strong>
                {!data.loading && !data.error && <small>{FEE_TOKEN_SYMBOL}</small>}
              </div>

              {data.error && (
                <p className="portfolio-token-error" role="status">
                  {data.error}
                </p>
              )}

              <a
                className="portfolio-token-link"
                href={`${EXPLORER}/address/${FEE_TOKEN_ADDRESS}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                View contract <ExternalLink size={14} />
              </a>
            </article>

            <article className="portfolio-token-card portfolio-token-card-rwa" aria-busy={rwaData.loading}>
              <div className="portfolio-token-identity">
                <div className="portfolio-token-icon portfolio-token-rwa">
                  <img src="/rwa-logo.png" alt="RWA token logo" width="42" height="42" />
                </div>
                <div>
                  <strong>RWA</strong>
                  <p>Available Gas Fee</p>
                </div>
              </div>
              <div className="portfolio-token-balance">
                <span>Wallet balance</span>
                <strong>
                  {rwaData.loading ? "Loading..." : rwaData.error ? "Unavailable" : formatBalance(rwaData.balance)}
                </strong>
                {!rwaData.loading && !rwaData.error && <small>RWA</small>}
              </div>
              {rwaData.error && (
                <p className="portfolio-token-error" role="status">{rwaData.error}</p>
              )}
              <a className="portfolio-token-link" href={`${EXPLORER}/address/${address}`} target="_blank" rel="noopener noreferrer">View wallet <ExternalLink size={14} /></a>
            </article>
          </div>

          </>}
          {activePortfolioSection === "positions" && <>
          <section className="account-record-section portfolio-positions-section" aria-busy={accountLoading}>
            <div className="section-heading">
              <div><h2>Your market positions</h2><p>Stakes, settlement outcomes, and payout status for this wallet.</p></div>
              <button className="refresh-action-button portfolio-refresh-button" type="button" disabled={accountLoading} onClick={() => setPositionsRefreshKey((value) => value + 1)}><RefreshCw size={15} className={accountLoading ? "refresh-action-spinning" : ""} /> {accountLoading ? "Refreshing..." : "Refresh"}</button>
            </div>
            {accountLoading ? <div className="empty-state" role="status" aria-live="polite"><h3>Loading positions</h3><p>Reading your market records.</p></div>
              : accountError ? <div className="empty-state" role="alert"><h3>Positions unavailable</h3><p>{accountError}</p></div>
              : !accountData || accountData.positions.length === 0 ? <div className="empty-state"><h3>No market positions found</h3><p>Predictions placed by this wallet will appear here once found by the account data service.</p></div>
              : <div className="market-grid">{accountData.positions.slice().sort((a, b) => new Date(b.timestamp ?? 0).getTime() - new Date(a.timestamp ?? 0).getTime() || b.marketId - a.marketId).map((position) => {
                  const stake = Number(position.yesStake || 0) + Number(position.noStake || 0);
                  const payout = Number(position.claimableAmount || 0);
                  const settled = [3, 4, 5].includes(position.status);
                  const profit = payout - stake;
                  const outcome = position.outcome === 1 ? "YES" : position.outcome === 2 ? "NO" : position.outcome === 3 ? "INVALID / REFUND" : "Pending";
                  return <article className="market-card" key={(position.managerAddress ?? "unknown").toLowerCase() + ":" + position.marketId}>
                    {/* Status 0 stays on-chain until the bot records the close, so "Open" would be wrong for a market past its closing time. */}
                    <span className="market-category">Market #{position.marketId} · {settled ? "Settled" : position.status === 0 ? "Awaiting result" : "In progress"}</span>
                    <h3>{position.question}</h3>
                    <div className="market-meta"><span>YES stake</span><span>{position.yesStake}</span></div>
                    <div className="market-meta"><span>NO stake</span><span>{position.noStake}</span></div>
                    <div className="market-meta"><span>Final outcome</span><span>{outcome}</span></div>
                    <div className="market-meta"><span>Total payout available</span><strong>{settled ? position.claimableAmount : "Pending settlement"}</strong></div>
                    {settled && <div className="market-meta"><span>Net profit / loss*</span><strong>{profit.toLocaleString(undefined, {maximumFractionDigits: 6})}</strong></div>}
                    <div className="market-meta"><span>Claim status</span><span>{position.claimed ? "Claimed" : settled && payout > 0 ? "Claim available — open Claims" : settled ? "No payout available" : "Not settled"}</span></div>
                  </article>;
                })}</div>}
            {accountData?.positionsStatus === "PARTIAL_ONCHAIN_POSITIONS" && <p className="portfolio-token-error" role="status">Some manager data could not be read. Refresh before relying on this list.</p>}
            <p className="portfolio-disclaimer">*Profit/loss is shown as available payout minus recorded YES/NO stake. Token amounts follow the original market's settlement token units.{NETWORK.isTestnet ? " Testnet tokens may have no monetary value." : ""}</p>
          </section>

          </>}
          <p className="portfolio-disclaimer">
            Balance is read from {NETWORK.chainName}.{NETWORK.isTestnet ? " Testnet tokens may have no monetary value." : ""}
          </p>
        </>
      )}
    </section>
  );
}
