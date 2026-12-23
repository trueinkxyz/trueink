export default function MethodologyPage() {
  return (
    <article>
      <div className="kicker">Methodology</div>
      <h1>How the Builder Score is calculated</h1>
      <p className="lede">
        The score is the sum of five existing categories, capped between 0 and 100. This page documents the current scoring code. It does not change how a scan is calculated.
        Scores are evidence summaries, not financial advice.
      </p>

      <h2>Risk labels</h2>
      <p>Risk labels are display bands only. They do not change the score.</p>
      <ul>
        <li>80–100: Lower observed risk</li>
        <li>50–79: Caution</li>
        <li>0–49: High observed risk</li>
      </ul>

      <h2>Contract verification and safety — 30 points</h2>
      <ul>
        <li>Verified source: +12. Unverified source: +0.</li>
        <li>No proxy pattern: +4. Proxy with verified implementation: +3. Proxy with unverified implementation: +0.</li>
        <li>No mint, blacklist, pause, fee-change, or balance-pull selectors: +14. Each detected control subtracts 4, up to 14.</li>
      </ul>

      <h2>Creator provenance — 20 points</h2>
      <ul>
        <li>Deployer identified: +4. Unknown deployer: +0.</li>
        <li>Wallet age about 180 days or more: +8. 30 days or more: +5. 7 days or more: +2. Younger or unknown: +0.</li>
        <li>At least 20 deployer transactions: +4. At least 5: +2. Fewer or unknown: +0.</li>
        <li>3 or fewer other contracts on the sampled explorer page: +4. 12 or fewer: +2. More, or unknown: +0.</li>
      </ul>

      <h2>First-minute sniper and bundle detection — 20 points</h2>
      <ul>
        <li>If the early transfer tape is unavailable, this category is scored as incomplete at 10.</li>
        <li>Otherwise the category starts at 20. Same-block buyer clusters subtract 8. Identical early amount clusters subtract 6. Shared-funder groups subtract 6. The category cannot go below 0.</li>
        <li>A same-block cluster is 3 or more distinct recipients in one early block. An identical-amount cluster is 3 or more recipients of the same amount. A shared-funder group is a parent address that funded at least 2 sampled early buyers.</li>
      </ul>

      <h2>Holder quality and longevity — 20 points</h2>
      <ul>
        <li>Top 10 holders under 30% of supply: +12. Under 50%: +8. Under 70%: +4. 70% or more, or unknown: +0.</li>
        <li>Under 20% of sampled top holders younger than 7 days: +8. Under 50%: +4. 50% or more, or unknown: +0.</li>
      </ul>

      <h2>Liquidity and ownership — 10 points</h2>
      <ul>
        <li>Ownership renounced: +6. A live owner: +2. No owner() response: +3.</li>
        <li>A lock, burn, or locker-like top holder: +4. Otherwise +0.</li>
        <li>The category is capped at 10.</li>
      </ul>

      <h2>Missing data</h2>
      <p>
        If a check cannot be fetched, the scoring code awards no points for that check, except the launch-tape category, which is scored at 10 when the tape is unavailable.
        The report lists those gaps as Data unavailable. A report marked Partial checks means at least one listed check did not return data. The numeric score is still the value produced by the existing scoring code.
      </p>

      <h2 id="audit">Audit and roadmap</h2>
      <p>
        TrueInk contracts are MIT open source. They have not yet undergone an independent third-party audit. Scores are evidence summaries, not financial advice, and TrueInk is not affiliated with Kraken, Payward, or the Ink Foundation.
      </p>
      <h3>Live now</h3>
      <ul>
        <li>Ink Mainnet and Ink Sepolia token scans from explorer and RPC evidence.</li>
        <li>Forensic reports with point deductions, unavailable-data states, and explorer links.</li>
        <li>Launch Studio with wallet deployment and signed registration. Sepolia is the default test network.</li>
        <li>Leaderboard, public MCP, REST JSON, embeddable SVG badges, and token Open Graph images.</li>
        <li>New on Ink radar from the public explorer, with an unavailable state if the explorer cannot be reached.</li>
      </ul>
      <h3>Planned</h3>
      <ul>
        <li>Independent third-party audit of TrueInkToken and TrueInkFactory.</li>
        <li>Optional Telegram scoring after the bot token and webhook secret are configured on the host.</li>
      </ul>
    </article>
  );
}
