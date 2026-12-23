import Link from "next/link";
import { shortAddress } from "@/lib/report-view";
import type { RadarResult } from "@/lib/radar";

export function NewOnInk({ radar }: { radar: RadarResult }) {
  return (
    <section className="radar">
      <div className="kicker">Live radar</div>
      <h2>New on Ink</h2>
      <p className="lede">
        Recently verified or recently active ERC-20 tokens from the Ink Mainnet explorer. Each card opens a TrueInk scan. This list is not a score.
      </p>
      {!radar.ok ? (
        <div className="state">
          <strong>Explorer unavailable</strong>
          <p className="lede">New on Ink could not be loaded from the public Ink explorer. No placeholder tokens are shown.</p>
        </div>
      ) : radar.items.length === 0 ? (
        <div className="state">
          <strong>No tokens returned</strong>
          <p className="lede">The explorer responded, but it did not list recently verified or active ERC-20 tokens.</p>
        </div>
      ) : (
        <div className="radar-grid">
          {radar.items.map((item) => (
            <Link className="scan-card" key={item.address} href={`/token/${item.address}?network=mainnet`}>
              <div className="row">
                <strong>{item.symbol}</strong>
                <span className="tag">{item.source === "recently-verified" ? "Recently verified" : "Recently active"}</span>
              </div>
              <p>{item.name}</p>
              <p className="mono">{shortAddress(item.address)}</p>
              <p className="mono">{item.holdersCount == null ? "Holders unavailable" : `${item.holdersCount} holders`}</p>
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
