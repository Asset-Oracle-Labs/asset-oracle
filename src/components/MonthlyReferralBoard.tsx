import { useQuery } from "@tanstack/react-query";
import { Medal } from "lucide-react";
import { getMonthlyReferralBoard } from "../markets/marketApi";
import { shortWallet } from "../utils/ambassadors";

/**
 * This month's referral leaderboard: real users brought this month (Lagos time). The top referrers get the monthly
 * badge, and the best are invited to apply as ambassadors (agreed by the founder on 21 Dec 2026).
 */
export default function MonthlyReferralBoard() {
  const query = useQuery({ queryKey: ["monthly-referral-board"], queryFn: () => getMonthlyReferralBoard(), staleTime: 60_000, retry: 1 });
  const rows = query.data?.leaderboard ?? [];
  return (
    <section className="referral-rules-card">
      <div className="referral-rules-heading"><Medal size={21} /><h2>This month's top referrers</h2></div>
      <p className="leaderboard-search-hint">Real users brought this month. The top referrers get this month's badge, and the best are invited to become ambassadors.</p>
      {query.isLoading && <p role="status">Loading…</p>}
      {!query.isLoading && rows.length === 0 && <p>No real users referred yet this month.</p>}
      {rows.length > 0 && (
        <div className="referral-table-wrap">
          <table className="referral-table">
            <thead><tr><th>#</th><th>Referrer</th><th>Real users</th></tr></thead>
            <tbody>
              {rows.slice(0, 20).map((row) => (
                <tr key={row.wallet}>
                  <td>{row.rank}</td>
                  <td>{row.username ?? shortWallet(row.wallet)}{row.ambassador && <span className="ambassador-tag">Ambassador</span>}</td>
                  <td>{row.realUsers}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
