import Link from "next/link";
import { ScannerForm } from "@/components/ScannerForm";
import { sql } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  let recent: { address: string; network: string; symbol: string | null; score: number }[] = [];
  try {
    recent = await sql("select address, network, symbol, score from scans order by scanned_at desc limit 6");
  } catch {
    recent = [];
  }

  return (
    <>
      <section className="hero">
        <div>
          <div className="kicker">Proof of Builder</div>
          <h1>Read the launch before you trust the chart.</h1>
          <p className="lede">
            TrueInk scores Ink tokens from live explorer and RPC evidence: verified source, deployer history,
            early buyer clusters, holder age, and ownership. Canonical site: trueink.xyz. No platform token. No presale.
          </p>
          <ScannerForm />
        </div>
        <aside className="panel">
          <div className="kicker">What the score uses</div>
          <p>Contract verification and dangerous controls.</p>
          <p>Creator wallet age, transaction count, and prior deploys.</p>
          <p>Same-block buyers, identical early amounts, shared funders.</p>
          <p>Top-holder concentration and wallets younger than seven days.</p>
          <p><Link href="/launch">Open the no-code launch studio</Link></p>
        </aside>
      </section>
      <section className="grid-3">
        <div className="stat"><b>0</b> platform tokens</div>
        <div className="stat"><b>MIT</b> open source contracts</div>
        <div className="stat"><b>57073</b> Ink Mainnet chain id</div>
      </section>
      {recent.length > 0 ? (
        <section>
          <h2>Recent scans</h2>
          <table>
            <thead><tr><th>Token</th><th>Network</th><th>Score</th></tr></thead>
            <tbody>
              {recent.map((row) => (
                <tr key={`${row.network}-${row.address}`}>
                  <td><Link href={`/token/${row.address}?network=${row.network}`}>{row.symbol || row.address}</Link></td>
                  <td>{row.network}</td>
                  <td>{row.score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : null}
    </>
  );
}
