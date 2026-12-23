"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ScoreRing } from "@/components/ScoreRing";
import { TokenMark } from "@/components/TokenMark";
import { canonicalAsset, canonicalNote } from "@/lib/canonical";
import type { NetworkId } from "@/lib/chains";
import {
  deductionsFromScan,
  explorerAddress,
  explorerToken,
  explorerTx,
  formatWhen,
  riskLabel,
  unavailableChecks,
} from "@/lib/report-view";
import type { ScanResult } from "@/lib/scan";

const STAGES = ["Contract", "Deployer", "Early buyers", "Holder distribution"];

function scanError(status: number, message: string): { title: string; detail: string } {
  if (status === 429) return { title: "Rate limit", detail: message || "Too many scans. Wait a minute and try again." };
  if (/No contract bytecode/i.test(message)) {
    return { title: "Token not found", detail: "No contract bytecode was found at this address on the selected Ink network." };
  }
  if (/RPC|Explorer|Blockscout|fetch|timeout|HTTP/i.test(message)) {
    return { title: "RPC or explorer unavailable", detail: message };
  }
  return { title: "Scan failed", detail: message || "The scan could not be completed." };
}

export function TokenReport({ address, network }: { address: string; network: NetworkId }) {
  const [data, setData] = useState<ScanResult | null>(null);
  const [error, setError] = useState<{ title: string; detail: string } | null>(null);
  const [stage, setStage] = useState(0);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(null);
    setStage(0);
    const timer = window.setInterval(() => setStage((value) => Math.min(value + 1, STAGES.length - 1)), 1400);
    fetch("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ address, network }),
    })
      .then(async (res) => {
        const body = await res.json();
        if (!res.ok) throw Object.assign(new Error(body.error || "Scan failed"), { status: res.status });
        if (!cancelled) setData(body);
      })
      .catch((err: Error & { status?: number }) => {
        if (!cancelled) setError(scanError(err.status || 502, err.message));
      })
      .finally(() => window.clearInterval(timer));
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [address, network]);

  if (error) {
    return (
      <div className="state">
        <div className="kicker">Scan stopped</div>
        <h1>{error.title}</h1>
        <p className="lede">{error.detail}</p>
        <p><Link href="/">Return to the scanner</Link></p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="state">
        <div className="kicker">Reading evidence</div>
        <h1>Scan in progress</h1>
        <p className="lede">TrueInk is reading the selected Ink network. No score is shown until the scan returns.</p>
        <div className="checklist">
          {STAGES.map((label, index) => (
            <div key={label} className={index <= stage ? "on" : ""}>
              <span>{label}</span>
              <span className="mono">{index < stage ? "Reading" : index === stage ? "In progress" : "Queued"}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const risk = riskLabel(data.score);
  const deductions = deductionsFromScan(data);
  const missing = unavailableChecks(data);
  const complete = missing.length === 0;
  const canonical = canonicalAsset(data.network, data.address);
  const shareText = `TrueInk report: ${data.symbol} scored ${data.score}/100 — ${risk.label}. https://trueink.xyz/token/${data.address}`;
  const shareHref = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`;

  return (
    <article>
      <div className="kicker">{data.network === "mainnet" ? "Ink Mainnet" : "Ink Sepolia"} · forensic report</div>
      {canonical ? <div className="note-banner">{canonicalNote(canonical)}</div> : null}
      <div className="report-head">
        <ScoreRing score={data.score} size={148} />
        <div>
          <div className="score-xl">{data.score} / 100</div>
          <div className="row">
            <span className={`risk ${risk.tone}`}>{risk.label}</span>
            <span className="tag">{complete ? "Complete checks" : "Partial checks"}</span>
          </div>
          <h1 style={{ marginTop: 12 }}>{data.name}</h1>
          <div className="scan-row">
            <TokenMark network={data.network} address={data.address} symbol={data.symbol} />
            <span className="mono">{data.address}</span>
            <button
              type="button"
              className="secondary"
              onClick={async () => {
                await navigator.clipboard.writeText(data.address);
                setCopied(true);
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <p className="lede">
            {data.verifiedSource ? "Verified source." : "Unverified source."}{" "}
            {data.trueinkLaunched || data.inkproofLaunched ? "Registered TrueInk launch." : "Not a TrueInk launch."}{" "}
            Scanned {formatWhen(data.scannedAt)}. Sources: {data.sources.join(", ")}.
          </p>
          <p>
            <a href={data.explorer || explorerToken(data.network, data.address)} target="_blank" rel="noreferrer">Open token on the explorer</a>
            {" · "}
            <Link href="/methodology">Scoring methodology</Link>
          </p>
          <p>
            <a className="btn secondary" href={shareHref} target="_blank" rel="noreferrer">Share report on X</a>
          </p>
        </div>
      </div>

      <h2>Point deductions</h2>
      {deductions.length === 0 ? <p className="lede">No points were deducted on this scan.</p> : (
        <div className="stack">
          {deductions.map((item) => (
            <div className="deduction" key={item.id}>
              <div className="delta">{item.delta}</div>
              <div>
                <strong>{item.check}</strong>
                <div>{item.explanation}</div>
                <a href={item.href} target="_blank" rel="noreferrer">View evidence on the explorer</a>
              </div>
            </div>
          ))}
        </div>
      )}

      <h2 style={{ marginTop: 28 }}>Unavailable data</h2>
      {missing.length === 0 ? <p className="lede">Every listed check returned data for this scan.</p> : (
        <div className="stack">
          {missing.map((item) => (
            <div className="unavailable" key={item.id}>
              <strong>{item.check}: Data unavailable</strong>
              <div>{item.reason}</div>
            </div>
          ))}
        </div>
      )}

      <h2 style={{ marginTop: 28 }}>Category scores</h2>
      <div className="cats">
        {data.categories.map((cat) => (
          <div className="cat" key={cat.id}>
            <div>
              <strong>{cat.label}</strong>
              <div className="bar"><span style={{ width: `${(cat.score / cat.max) * 100}%` }} /></div>
              {cat.notes.map((item) => <div key={item} style={{ color: "var(--muted)", fontSize: 14 }}>{item}</div>)}
            </div>
            <div className="mono">{cat.score}/{cat.max}</div>
          </div>
        ))}
      </div>

      <h2 style={{ marginTop: 28 }}>Provenance</h2>
      <table>
        <tbody>
          <tr><th>Deployer</th><td className="mono">{data.deployer ? <a href={explorerAddress(data.network, data.deployer)} target="_blank" rel="noreferrer">{data.deployer}</a> : "Data unavailable"}</td></tr>
          <tr><th>Deployer age</th><td>{data.deployerAgeDays == null ? "Data unavailable" : `${data.deployerAgeDays} days`}</td></tr>
          <tr><th>Deployer transactions</th><td>{data.deployerTxCount ?? "Data unavailable"}</td></tr>
          <tr><th>Owner</th><td className="mono">{data.renounced ? "Renounced" : data.owner || "Data unavailable"}</td></tr>
          <tr><th>Proxy</th><td>{data.proxy ? data.implementation || "Yes" : "No"}</td></tr>
          <tr><th>Holders</th><td>{data.holdersCount ?? "Data unavailable"}</td></tr>
        </tbody>
      </table>

      <h2 style={{ marginTop: 28 }}>Top holders</h2>
      {data.topHolders.length === 0 ? <p>Data unavailable. The explorer did not return a holder list.</p> : (
        <table>
          <thead><tr><th>Address</th><th>Share</th><th>Wallet age</th></tr></thead>
          <tbody>
            {data.topHolders.map((holder) => (
              <tr key={holder.address}>
                <td className="mono"><a href={explorerAddress(data.network, holder.address)} target="_blank" rel="noreferrer">{holder.address}</a></td>
                <td className="mono">{(holder.share * 100).toFixed(2)}%</td>
                <td>{holder.contract ? "Contract" : holder.ageDays == null ? "Data unavailable" : `${holder.ageDays} days`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <h2 style={{ marginTop: 28 }}>Early transfers</h2>
      {data.earlyTransfers.length === 0 ? <p>No early transfers were reconstructed.</p> : (
        <table>
          <thead><tr><th>Block</th><th>To</th><th>Amount</th><th>Transaction</th></tr></thead>
          <tbody>
            {data.earlyTransfers.slice(0, 12).map((row, i) => (
              <tr key={`${row.tx}-${i}`}>
                <td className="mono">{row.block}</td>
                <td className="mono">{row.to}</td>
                <td className="mono">{row.amount}</td>
                <td><a href={explorerTx(data.network, row.tx)} target="_blank" rel="noreferrer">Explorer</a></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="lede" style={{ marginTop: 24 }}>This report is not financial advice. TrueInk is not affiliated with Kraken, Payward, or the Ink Foundation.</p>
    </article>
  );
}
