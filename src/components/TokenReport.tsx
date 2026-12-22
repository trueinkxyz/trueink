"use client";

import { useEffect, useState } from "react";
import { ScoreGauge } from "@/components/Emblem";
import type { ScanResult } from "@/lib/scan";
import type { NetworkId } from "@/lib/chains";

export function TokenReport({ address, network }: { address: string; network: NetworkId }) {
  const [data, setData] = useState<ScanResult | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError("");
    fetch("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address, network }),
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || "Scan failed");
        if (!cancelled) setData(body);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [address, network]);

  if (error) return <p className="error">{error}</p>;
  if (!data) return <p className="lede">Reading Blockscout and Ink RPC…</p>;

  return (
    <article>
      <div className="kicker">{data.network === "mainnet" ? "Ink Mainnet" : "Ink Sepolia"} · {data.symbol}</div>
      <h1>{data.name}</h1>
      <p className="mono">{data.address}</p>
      <div className="scorehead">
        <ScoreGauge score={data.score} />
        <div>
          <p className="lede">
            {data.verifiedSource ? "Verified source." : "Unverified source."}{" "}
            {data.trueinkLaunched || data.inkproofLaunched ? "Registered TrueInk launch." : "Not a TrueInk launch."}{" "}
            Sources: {data.sources.join(", ")}.
          </p>
          <p><a href={data.explorer} target="_blank" rel="noreferrer">Open explorer</a></p>
          {data.notes.map((note) => <p key={note}>{note}</p>)}
        </div>
      </div>

      <div className="cats">
        {data.categories.map((cat) => (
          <div className="cat" key={cat.id}>
            <div>
              <strong>{cat.label}</strong>
              <div className="bar"><span style={{ width: `${(cat.score / cat.max) * 100}%` }} /></div>
              {cat.notes.map((note) => <div key={note} style={{ color: "var(--parchment-dim)", fontSize: 14 }}>{note}</div>)}
            </div>
            <div>{cat.score}/{cat.max}</div>
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 28 }}>Flags</h2>
      <div className="flags">
        {data.flags.map((flag) => (
          <div className={`flag ${flag.severity}`} key={flag.id}>
            <strong>{flag.title}</strong>
            <div>{flag.detail}</div>
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 28 }}>Provenance</h2>
      <table>
        <tbody>
          <tr><th>Deployer</th><td className="mono">{data.deployer || "Unknown"}</td></tr>
          <tr><th>Deployer age</th><td>{data.deployerAgeDays == null ? "Unknown" : `${data.deployerAgeDays} days`}</td></tr>
          <tr><th>Deployer transactions</th><td>{data.deployerTxCount ?? "Unknown"}</td></tr>
          <tr><th>Owner</th><td className="mono">{data.renounced ? "Renounced" : data.owner || "No owner() response"}</td></tr>
          <tr><th>Proxy</th><td>{data.proxy ? data.implementation || "Yes" : "No"}</td></tr>
          <tr><th>Holders</th><td>{data.holdersCount ?? "Unknown"}</td></tr>
        </tbody>
      </table>

      <h2 style={{ marginTop: 28 }}>Top holders</h2>
      <table>
        <thead><tr><th>Address</th><th>Share</th><th>Wallet age</th></tr></thead>
        <tbody>
          {data.topHolders.map((holder) => (
            <tr key={holder.address}>
              <td className="mono">{holder.address}</td>
              <td>{(holder.share * 100).toFixed(2)}%</td>
              <td>{holder.contract ? "Contract" : holder.ageDays == null ? "Unknown" : `${holder.ageDays} days`}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 style={{ marginTop: 28 }}>Early transfers</h2>
      {data.earlyTransfers.length === 0 ? <p>No early transfers were reconstructed.</p> : (
        <table>
          <thead><tr><th>Block</th><th>To</th><th>Amount</th></tr></thead>
          <tbody>
            {data.earlyTransfers.slice(0, 12).map((row, i) => (
              <tr key={`${row.tx}-${i}`}>
                <td>{row.block}</td>
                <td className="mono">{row.to}</td>
                <td className="mono">{row.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </article>
  );
}
