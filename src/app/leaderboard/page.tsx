"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type Row = {
  network: string;
  address: string;
  name: string | null;
  symbol: string | null;
  score: number;
  inkproof_launched: boolean;
  trueink_launched?: boolean;
  verified_source: boolean;
  zero_bundle_flags: boolean;
  wallet_age_days: number | null;
};

export default function LeaderboardPage() {
  const [network, setNetwork] = useState("");
  const [launched, setLaunched] = useState(false);
  const [verified, setVerified] = useState(false);
  const [clean, setClean] = useState(false);
  const [rows, setRows] = useState<Row[]>([]);

  useEffect(() => {
    const params = new URLSearchParams();
    if (network) params.set("network", network);
    if (launched) params.set("launched", "1");
    if (verified) params.set("verified", "1");
    if (clean) params.set("clean", "1");
    fetch(`/api/leaderboard?${params.toString()}`)
      .then((res) => res.json())
      .then((body) => setRows(body.items || []))
      .catch(() => setRows([]));
  }, [network, launched, verified, clean]);

  return (
    <section style={{ padding: "36px 0" }}>
      <div className="kicker">Directory</div>
      <h1>Builder leaderboard</h1>
      <p className="lede">Ranked by Builder Score, then deployer wallet age. Scan a token to add it here.</p>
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
      <table>
        <thead>
          <tr><th>Score</th><th>Token</th><th>Network</th><th>Wallet age</th><th>Marks</th></tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.network}-${row.address}`}>
              <td>{row.score}</td>
              <td><Link href={`/token/${row.address}?network=${row.network}`}>{row.symbol || row.name || row.address}</Link></td>
              <td>{row.network}</td>
              <td>{row.wallet_age_days == null ? "—" : `${row.wallet_age_days}d`}</td>
              <td>
                {row.trueink_launched || row.inkproof_launched ? "Launch " : ""}
                {row.verified_source ? "Verified " : ""}
                {row.zero_bundle_flags ? "Clean tape" : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length === 0 ? <p>No scans match these filters yet.</p> : null}
    </section>
  );
}
