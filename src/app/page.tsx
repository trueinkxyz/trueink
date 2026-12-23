import Link from "next/link";
import { FileSearch, Landmark, Shield, Users, Waypoints } from "lucide-react";
import { NewOnInk } from "@/components/NewOnInk";
import { RecentScans, type RecentScan } from "@/components/RecentScans";
import { ScannerForm } from "@/components/ScannerForm";
import { loadNewOnInk } from "@/lib/radar";
import { ScoreRing } from "@/components/ScoreRing";
import { sql } from "@/lib/db";
import { formatWhen, riskLabel } from "@/lib/report-view";
import type { ScanResult } from "@/lib/scan";

export const dynamic = "force-dynamic";

const USDC = "0x2d270e6886d130d724215a266106e6832161eaed";

async function loadSample(): Promise<{ scan: ScanResult; scannedAt: string } | null> {
  try {
    const preferred = await sql<{ payload: ScanResult; scanned_at: string }>(
      "select payload, scanned_at from scans where network = 'mainnet' and address = $1",
      [USDC],
    );
    if (preferred[0]?.payload?.score != null) return { scan: preferred[0].payload, scannedAt: preferred[0].scanned_at };
    const latest = await sql<{ payload: ScanResult; scanned_at: string }>(
      "select payload, scanned_at from scans where network = 'mainnet' order by scanned_at desc limit 1",
    );
    if (latest[0]?.payload?.score != null) return { scan: latest[0].payload, scannedAt: latest[0].scanned_at };
  } catch {
    return null;
  }
  return null;
}

export default async function HomePage() {
  let recent: RecentScan[] = [];
  try {
    recent = await sql<RecentScan>("select address, network, name, symbol, score, scanned_at from scans order by scanned_at desc limit 8");
  } catch {
    recent = [];
  }
  const sample = await loadSample();
  const risk = sample ? riskLabel(sample.scan.score) : null;
  const radar = await loadNewOnInk();

  return (
    <>
      <section className="hero">
        <div className="kicker">Forensic scan</div>
        <h1>Read the launch before you trust the chart.</h1>
        <p className="lede">
          TrueInk scores Ink tokens from live explorer and RPC evidence. Canonical site: trueink.xyz. No platform token. No presale.
        </p>
        <div className="hero-grid">
          <div className="panel">
            <ScannerForm />
            <div className="hero-actions">
              <Link className="btn secondary" href="/launch">Launch a token</Link>
            </div>
          </div>
          <aside className="sample-card">
            <div className="kicker">Live sample report</div>
            {sample && risk ? (
              <>
                <div className="scan-row">
                  <ScoreRing score={sample.scan.score} />
                  <div>
                    <h2 style={{ marginBottom: 4 }}>{sample.scan.symbol}</h2>
                    <p className="mono">{sample.scan.address}</p>
                    <div className="row" style={{ marginTop: 8 }}>
                      <span className={`risk ${risk.tone}`}>{risk.label}</span>
                      <span className="tag">{sample.scan.network}</span>
                    </div>
                  </div>
                </div>
                <p className="lede" style={{ marginTop: 12 }}>{sample.scan.name}. Scanned {formatWhen(sample.scannedAt)}.</p>
                <p><Link href={`/token/${sample.scan.address}?network=${sample.scan.network}`}>Open the full report</Link></p>
              </>
            ) : (
              <p className="lede">Live sample unavailable — paste any Ink address to run a scan.</p>
            )}
          </aside>
        </div>
      </section>

      <section className="workflow">
        <div className="step-card"><span className="kicker">01</span><b>Paste address</b><p>Enter an Ink Mainnet or Sepolia token contract.</p></div>
        <div className="step-card"><span className="kicker">02</span><b>Read evidence</b><p>TrueInk reads explorer records, bytecode, holders, and the early transfer tape.</p></div>
        <div className="step-card"><span className="kicker">03</span><b>Decide</b><p>Review the score, every deduction, and the explorer links before you act.</p></div>
      </section>

      <section className="checks">
        <div className="check-card"><Shield size={22} /><b>Contract</b><p>Verified source, proxy status, and dangerous controls.</p></div>
        <div className="check-card"><Landmark size={22} /><b>Deployer</b><p>Wallet age, transaction count, and prior deploys.</p></div>
        <div className="check-card"><Waypoints size={22} /><b>Early buyers</b><p>Same-block clusters, identical amounts, and shared funders.</p></div>
        <div className="check-card"><Users size={22} /><b>Holder distribution</b><p>Top-holder concentration and wallets younger than seven days.</p></div>
      </section>

      <p className="lede"><FileSearch size={16} /> Scores are evidence summaries, not financial advice. <Link href="/methodology">See how points are awarded.</Link></p>
      <NewOnInk radar={radar} />
      <RecentScans rows={recent} />
    </>
  );
}
