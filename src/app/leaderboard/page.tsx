"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ScoreRing } from "@/components/ScoreRing";
import { TokenMark } from "@/components/TokenMark";
import { formatWhen, riskLabel } from "@/lib/report-view";
import type { NetworkId } from "@/lib/chains";

type Row = {
  network: string;
  address: string;
  name: string | null;
  symbol: string | null;
  score: number;
  trueink_launched?: boolean;
  verified_source: boolean;
  zero_bundle_flags: boolean;
  wallet_age_days: number | null;
  scanned_at: string;
};

export default function LeaderboardPage() {
  const [network, setNetwork] = useState("");
  const [launched, setLaunched] = useState(false);
  const [verified, setVerified] = useState(false);
  const [clean, setClean] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams();
    if (network) params.set("network", network);
    if (launched) params.set("launched", "1");
    if (verified) params.set("verified", "1");
    if (clean) params.set("clean", "1");
    setLoaded(false);
    fetch(`/api/leaderboard?${params.toString()}`)
      .then((res) => res.json())
      .then((body) => setRows(body.items || []))
      .catch(() => setRows([]))
      .finally(() => setLoaded(true));
  }, [network, launched, verified, clean]);

  return (
    <section>
      <div className="kicker">Directory</div>
      <h1>Builder leaderboard</h1>
      <p className="lede">Ranked by Builder Score, then deployer wallet age. Scan a token to add it here. Scores are not financial advice.</p>
      <div className="row" style={{ margin: "18px 0" }}>
        <select value={network} onChange={(e) => setNetwork(e.target.value)} aria-label="Filter network" style={{ width: 180 }}>
          <option value="">All networks</option>
          <option value="mainnet">Mainnet</option>
          <option value="sepolia">Sepolia</option>
        </select>
        <label className="row"><input type="checkbox" checked={launched} onChange={(e) => setLaunched(e.target.checked)} /> TrueInk launched</label>
        <label className="row"><input type="checkbox" checked={verified} onChange={(e) => setVerified(e.target.checked)} /> Verified source</label>
        <label className="row"><input type="checkbox" checked={clean} onChange={(e) => setClean(e.target.checked)} /> Zero bundle flags</label>
      </div>
      {!loaded ? <p className="lede">Reading stored scans…</p> : null}
      {loaded && rows.length === 0 ? <div className="state"><p>No scans match these filters yet.</p></div> : null}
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
                <span className="mono">{row.scanned_at ? formatWhen(row.scanned_at) : "Scan time unavailable"}</span>
              </div>
            </Link>
          );
        })}
      </div>
      <div className="desktop-table">
        <table>
          <thead>
            <tr><th>Score</th><th>Token</th><th>Risk</th><th>Network</th><th>Wallet age</th><th>Scanned</th></tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const risk = riskLabel(row.score);
              return (
                <tr key={`${row.network}-${row.address}`}>
                  <td><ScoreRing score={row.score} size={56} /></td>
                  <td>
                    <Link className="scan-row" href={`/token/${row.address}?network=${row.network}`}>
                      <TokenMark network={row.network as NetworkId} address={row.address} symbol={row.symbol} />
                      <span>{row.symbol || row.name || row.address}</span>
                    </Link>
                  </td>
                  <td><span className={`risk ${risk.tone}`}>{risk.label}</span></td>
                  <td><span className="tag">{row.network}</span></td>
                  <td>{row.wallet_age_days == null ? "Data unavailable" : `${row.wallet_age_days}d`}</td>
                  <td className="mono">{row.scanned_at ? formatWhen(row.scanned_at) : "Data unavailable"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
