import Link from "next/link";
import { ScoreRing } from "@/components/ScoreRing";
import { TokenMark } from "@/components/TokenMark";
import { formatWhen, riskLabel } from "@/lib/report-view";
import type { NetworkId } from "@/lib/chains";

export type RecentScan = {
  address: string;
  network: string;
  name: string | null;
  symbol: string | null;
  score: number;
  scanned_at: string;
};

export function RecentScans({ rows }: { rows: RecentScan[] }) {
  if (rows.length === 0) {
    return (
      <div className="state">
        <h2>Recent scans</h2>
        <p className="lede">No scans are stored yet. Paste an Ink token address to open the first report.</p>
      </div>
    );
  }

  return (
    <section>
      <h2>Recent scans</h2>
      <div className="recent-cards">
        {rows.map((row) => {
          const risk = riskLabel(row.score);
          return (
            <Link className="scan-card" key={`${row.network}-${row.address}`} href={`/token/${row.address}?network=${row.network}`}>
              <div className="scan-row">
                <TokenMark network={row.network as NetworkId} address={row.address} symbol={row.symbol} />
                <div>
                  <strong>{row.symbol || row.name || row.address}</strong>
                  <p className="mono">{row.address}</p>
                </div>
                <ScoreRing score={row.score} size={64} />
              </div>
              <div className="row" style={{ marginTop: 10 }}>
                <span className={`risk ${risk.tone}`}>{risk.label}</span>
                <span className="tag">{row.network}</span>
                <span className="mono">{formatWhen(row.scanned_at)}</span>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="desktop-table">
        <table>
          <thead>
            <tr><th>Token</th><th>Score</th><th>Risk</th><th>Network</th><th>Scanned</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const risk = riskLabel(row.score);
              return (
                <tr key={`${row.network}-${row.address}`}>
                  <td>
                    <Link className="scan-row" href={`/token/${row.address}?network=${row.network}`}>
                      <TokenMark network={row.network as NetworkId} address={row.address} symbol={row.symbol} />
                      <span>
                        <strong>{row.symbol || row.name || "Token"}</strong>
                        <div className="mono">{row.address}</div>
                      </span>
                    </Link>
                  </td>
                  <td><ScoreRing score={row.score} size={56} /></td>
                  <td><span className={`risk ${risk.tone}`}>{risk.label}</span></td>
                  <td><span className="tag">{row.network}</span></td>
                  <td className="mono">{formatWhen(row.scanned_at)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
