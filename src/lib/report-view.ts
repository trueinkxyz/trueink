import { NETWORKS, type NetworkId } from "./chains";
import type { ScanResult } from "./scan";

export type RiskTone = "good" | "warn" | "bad";

export type Deduction = {
  id: string;
  check: string;
  delta: number;
  explanation: string;
  href: string;
  unavailable?: boolean;
};

export type UnavailableCheck = {
  id: string;
  check: string;
  reason: string;
};

export function riskLabel(score: number): { label: string; tone: RiskTone } {
  if (score >= 80) return { label: "Lower observed risk", tone: "good" };
  if (score >= 50) return { label: "Caution", tone: "warn" };
  return { label: "High observed risk", tone: "bad" };
}

export function explorerToken(network: NetworkId, address: string): string {
  return `${NETWORKS[network].explorer}/token/${address}`;
}

export function explorerAddress(network: NetworkId, address: string): string {
  return `${NETWORKS[network].explorer}/address/${address}`;
}

export function explorerTx(network: NetworkId, hash: string): string {
  return `${NETWORKS[network].explorer}/tx/${hash}`;
}

function note(scan: ScanResult, categoryId: string, pattern: RegExp): string | undefined {
  return scan.categories.find((category) => category.id === categoryId)?.notes.find((item) => pattern.test(item));
}

function priorContracts(scan: ScanResult): number | null {
  const text = note(scan, "provenance", /Prior deployments are unknown|other contracts|created \d+ contracts/);
  if (!text || /unknown/i.test(text)) return null;
  const match = text.match(/(\d+)/);
  return match ? Number(match[1]) : null;
}

function dangerousCount(scan: ScanResult): number {
  const text = note(scan, "safety", /^Dangerous controls:/);
  if (!text) return 0;
  return text.replace(/^Dangerous controls:\s*/, "").replace(/\.$/, "").split(",").map((part) => part.trim()).filter(Boolean).length;
}

function top10Share(scan: ScanResult): number | null {
  if (!scan.topHolders.length) return null;
  return scan.topHolders.reduce((sum, holder) => sum + holder.share, 0);
}

function youngShare(scan: ScanResult): number | null {
  const aged = scan.topHolders.filter((holder) => !holder.contract);
  if (!aged.length) return null;
  if (aged.every((holder) => holder.ageDays == null)) return null;
  return aged.filter((holder) => holder.ageDays != null && holder.ageDays < 7).length / aged.length;
}

function tapeAvailable(scan: ScanResult): boolean {
  return !scan.flags.some((flag) => flag.id === "tape-missing");
}

export function unavailableChecks(scan: ScanResult): UnavailableCheck[] {
  const items: UnavailableCheck[] = [];
  if (scan.notes.some((item) => /Blockscout did not return JSON/i.test(item))) {
    items.push({ id: "explorer", check: "Explorer record", reason: "Blockscout did not return JSON for this scan. On-chain RPC data was used." });
  }
  if (scan.notes.some((item) => /Implementation bytecode could not be read/i.test(item))) {
    items.push({ id: "impl-code", check: "Contract", reason: "Implementation bytecode could not be read." });
  }
  if (!scan.deployer) {
    items.push({ id: "deployer", check: "Deployer", reason: "Creation data was unavailable, so the deployer could not be identified." });
  }
  if (scan.deployerAgeDays == null) {
    items.push({ id: "deployer-age", check: "Deployer", reason: "Deployer wallet age is unknown." });
  }
  if (scan.deployerTxCount == null) {
    items.push({ id: "deployer-tx", check: "Deployer", reason: "Deployer transaction count is unknown." });
  }
  if (priorContracts(scan) == null) {
    items.push({ id: "prior", check: "Deployer", reason: "Prior deployments are unknown." });
  }
  if (!tapeAvailable(scan)) {
    const reason = scan.notes.find((item) => /tape|Creation block|log window/i.test(item))
      || "Early transfers could not be fully reconstructed.";
    items.push({ id: "tape", check: "Early buyers", reason });
  } else if (scan.notes.some((item) => /log window failed/i.test(item))) {
    items.push({ id: "tape-partial", check: "Early buyers", reason: "A log window failed while reading the launch tape." });
  }
  if (scan.holdersCount == null) {
    items.push({ id: "holder-count", check: "Holder distribution", reason: "Holder count was not returned by the explorer." });
  }
  if (top10Share(scan) == null) {
    items.push({ id: "top10", check: "Holder distribution", reason: "Top-10 concentration is unknown." });
  }
  if (youngShare(scan) == null) {
    items.push({ id: "holder-age", check: "Holder distribution", reason: "Top-holder wallet ages are unknown." });
  }
  if (!scan.renounced && !scan.owner) {
    items.push({ id: "owner", check: "Contract", reason: "No owner() function responded." });
  }
  return items;
}

export function deductionsFromScan(scan: ScanResult): Deduction[] {
  const tokenHref = explorerToken(scan.network, scan.address);
  const deployerHref = scan.deployer ? explorerAddress(scan.network, scan.deployer) : tokenHref;
  const items: Deduction[] = [];

  if (!scan.verifiedSource) {
    items.push({
      id: "unverified",
      check: "Contract",
      delta: -12,
      explanation: "Source is not verified. The verified-source award is 12 of 30 contract points.",
      href: tokenHref,
    });
  }
  if (scan.proxy) {
    const verifiedImpl = Boolean(note(scan, "safety", /implementation source is verified/));
    items.push({
      id: "proxy",
      check: "Contract",
      delta: verifiedImpl ? -1 : -4,
      explanation: verifiedImpl
        ? "A proxy was detected. The implementation source is verified, so 3 of 4 proxy points were awarded."
        : "A proxy was detected and the implementation is not verified, so none of the 4 proxy points were awarded.",
      href: scan.implementation ? explorerAddress(scan.network, scan.implementation) : tokenHref,
    });
  }
  const dangerous = dangerousCount(scan);
  if (dangerous > 0) {
    const lost = Math.min(14, dangerous * 4);
    items.push({
      id: "dangerous",
      check: "Contract",
      delta: -lost,
      explanation: note(scan, "safety", /^Dangerous controls:/) || "Dangerous controls were found in the ABI or bytecode.",
      href: tokenHref,
    });
  }

  if (!scan.deployer) {
    items.push({
      id: "no-deployer",
      check: "Deployer",
      delta: -4,
      explanation: "Deployer could not be identified, so the 4-point known-deployer award was not given.",
      href: tokenHref,
      unavailable: true,
    });
  }
  if (scan.deployerAgeDays == null) {
    items.push({
      id: "age-unknown",
      check: "Deployer",
      delta: -8,
      explanation: "Deployer wallet age is unknown, so none of the 8 wallet-age points were awarded.",
      href: deployerHref,
      unavailable: true,
    });
  } else if (scan.deployerAgeDays < 180) {
    const awarded = scan.deployerAgeDays >= 30 ? 5 : scan.deployerAgeDays >= 7 ? 2 : 0;
    items.push({
      id: "age",
      check: "Deployer",
      delta: awarded - 8,
      explanation: `Deployer wallet is about ${scan.deployerAgeDays} days old. Full wallet-age points require about 180 days.`,
      href: deployerHref,
    });
  }
  const tx = scan.deployerTxCount;
  if (tx == null || tx < 20) {
    const awarded = (tx ?? 0) >= 5 ? 2 : 0;
    items.push({
      id: "tx",
      check: "Deployer",
      delta: awarded - 4,
      explanation: tx == null
        ? "Deployer transaction count is unknown, so none of the 4 transaction-history points were awarded."
        : `Deployer has ${tx} transactions. Full transaction-history points require at least 20.`,
      href: deployerHref,
      unavailable: tx == null,
    });
  }
  const prior = priorContracts(scan);
  if (prior == null || prior > 3) {
    const awarded = prior == null ? 0 : prior <= 12 ? 2 : 0;
    items.push({
      id: "prior",
      check: "Deployer",
      delta: awarded - 4,
      explanation: prior == null
        ? "Prior deployments are unknown, so none of the 4 prior-deployment points were awarded."
        : `Deployer has created ${prior} contracts on the sampled explorer page. Full points require 3 or fewer.`,
      href: deployerHref,
      unavailable: prior == null,
    });
  }

  if (!tapeAvailable(scan)) {
    items.push({
      id: "tape-missing",
      check: "Early buyers",
      delta: -10,
      explanation: "Early transfer tape was unavailable, so this category is scored as incomplete at 10 of 20.",
      href: tokenHref,
      unavailable: true,
    });
  } else {
    if (scan.flags.some((flag) => flag.id === "same-block")) {
      items.push({
        id: "same-block",
        check: "Early buyers",
        delta: -8,
        explanation: note(scan, "tape", /same-block/) || "Same-block buyer clusters were found in the early tape.",
        href: scan.earlyTransfers[0] ? explorerTx(scan.network, scan.earlyTransfers[0].tx) : tokenHref,
      });
    }
    if (scan.flags.some((flag) => flag.id === "identical-amounts")) {
      items.push({
        id: "identical",
        check: "Early buyers",
        delta: -6,
        explanation: note(scan, "tape", /identical/) || "Identical early amount clusters were found.",
        href: tokenHref,
      });
    }
    if (scan.flags.some((flag) => flag.id === "shared-funder")) {
      items.push({
        id: "funder",
        check: "Early buyers",
        delta: -6,
        explanation: note(scan, "tape", /shared-funder/) || "A shared funder was confirmed among sampled early holders.",
        href: tokenHref,
      });
    }
  }

  const share = top10Share(scan);
  if (share == null || share >= 0.3) {
    const awarded = share == null ? 0 : share < 0.5 ? 8 : share < 0.7 ? 4 : 0;
    items.push({
      id: "top10",
      check: "Holder distribution",
      delta: awarded - 12,
      explanation: share == null
        ? "Top-10 concentration is unknown, so none of the 12 concentration points were awarded."
        : `Top 10 holders own ${(share * 100).toFixed(1)}% of sampled supply. Full concentration points require under 30%.`,
      href: tokenHref,
      unavailable: share == null,
    });
  }
  const young = youngShare(scan);
  if (young == null || young >= 0.2) {
    const awarded = young == null ? 0 : young < 0.5 ? 4 : 0;
    items.push({
      id: "young",
      check: "Holder distribution",
      delta: awarded - 8,
      explanation: young == null
        ? "Top-holder wallet ages are unknown, so none of the 8 holder-age points were awarded."
        : `${(young * 100).toFixed(0)}% of sampled top holders are under 7 days old. Full holder-age points require under 20%.`,
      href: tokenHref,
      unavailable: young == null,
    });
  }

  if (!scan.renounced) {
    items.push({
      id: "owned",
      check: "Contract",
      delta: scan.owner ? -4 : -3,
      explanation: scan.owner
        ? `Ownership is retained by ${scan.owner}. Renounced ownership awards 6 points; a live owner awards 2.`
        : "No owner() function responded. That awards 3 points, versus 6 when ownership is renounced.",
      href: scan.owner ? explorerAddress(scan.network, scan.owner) : tokenHref,
      unavailable: !scan.owner,
    });
  }
  if (!scan.flags.some((flag) => flag.id === "lock")) {
    items.push({
      id: "lock",
      check: "Holder distribution",
      delta: -4,
      explanation: "No liquidity lock was detectable from holder labels.",
      href: tokenHref,
    });
  }

  const lost = 100 - scan.score;
  const explained = items.reduce((sum, item) => sum + Math.abs(item.delta), 0);
  if (explained !== lost) {
    return scan.categories
      .filter((category) => category.score < category.max)
      .map((category) => ({
        id: category.id,
        check: category.label,
        delta: category.score - category.max,
        explanation: category.notes.join(" "),
        href: tokenHref,
      }));
  }
  return items.filter((item) => item.delta < 0);
}

export function formatWhen(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "UTC",
  }).format(date) + " UTC";
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}
