export type Flag = {
  id: string;
  severity: "good" | "warn" | "bad" | "info";
  title: string;
  detail: string;
};

export type CategoryScore = {
  id: string;
  label: string;
  score: number;
  max: number;
  notes: string[];
};

export type ScoreInput = {
  verified: boolean;
  isProxy: boolean;
  implementationVerified: boolean | null;
  dangerous: string[];
  deployerKnown: boolean;
  deployerAgeDays: number | null;
  deployerTxCount: number | null;
  priorContracts: number | null;
  tapeAvailable: boolean;
  sameBlockClusters: number;
  identicalAmountClusters: number;
  sharedFunderGroups: number;
  top10Share: number | null;
  youngTopHolderShare: number | null;
  owner: string | null;
  renounced: boolean;
  lockDetected: boolean;
};

export function scoreToken(input: ScoreInput): { score: number; categories: CategoryScore[]; flags: Flag[] } {
  const flags: Flag[] = [];
  const categories: CategoryScore[] = [];

  let safety = 0;
  const safetyNotes: string[] = [];
  if (input.verified) {
    safety += 12;
    safetyNotes.push("Source is verified on the explorer.");
    flags.push({ id: "verified", severity: "good", title: "Verified source", detail: "The explorer lists verified source for this contract." });
  } else {
    safetyNotes.push("Source is not verified.");
    flags.push({ id: "unverified", severity: "bad", title: "Unverified source", detail: "No verified source was found. Bytecode selectors were checked instead." });
  }
  if (!input.isProxy) {
    safety += 4;
    safetyNotes.push("No proxy pattern detected.");
  } else if (input.implementationVerified) {
    safety += 3;
    safetyNotes.push("Proxy detected; implementation source is verified.");
    flags.push({ id: "proxy", severity: "warn", title: "Proxy contract", detail: "Logic can change if the proxy admin stays privileged." });
  } else {
    safetyNotes.push("Proxy detected and the implementation is not verified.");
    flags.push({ id: "proxy-unverified", severity: "bad", title: "Unverified proxy", detail: "This contract forwards calls to an implementation that is not verified." });
  }
  if (input.dangerous.length === 0) {
    safety += 14;
    safetyNotes.push("No mint, blacklist, pause, fee-change, or balance-pull selectors found.");
    flags.push({ id: "clean-abi", severity: "good", title: "No dangerous controls found", detail: "The checked ABI or bytecode does not expose mint, blacklist, pause, fee change, or balance pull." });
  } else {
    const penalty = Math.min(14, input.dangerous.length * 4);
    safety += Math.max(0, 14 - penalty);
    safetyNotes.push(`Dangerous controls: ${input.dangerous.join(", ")}.`);
    flags.push({
      id: "dangerous",
      severity: "bad",
      title: "Dangerous controls present",
      detail: input.dangerous.join(", "),
    });
  }
  categories.push({ id: "safety", label: "Contract verification and safety", score: safety, max: 30, notes: safetyNotes });

  let provenance = 0;
  const provenanceNotes: string[] = [];
  if (input.deployerKnown) {
    provenance += 4;
    provenanceNotes.push("Deployer address is known.");
  } else {
    provenanceNotes.push("Deployer could not be identified.");
    flags.push({ id: "no-deployer", severity: "warn", title: "Deployer unknown", detail: "Creation data was unavailable, which is common for predeploys." });
  }
  if (input.deployerAgeDays == null) {
    provenanceNotes.push("Deployer wallet age is unknown.");
  } else if (input.deployerAgeDays >= 180) {
    provenance += 8;
    provenanceNotes.push(`Deployer wallet is about ${input.deployerAgeDays} days old.`);
  } else if (input.deployerAgeDays >= 30) {
    provenance += 5;
    provenanceNotes.push(`Deployer wallet is about ${input.deployerAgeDays} days old.`);
  } else if (input.deployerAgeDays >= 7) {
    provenance += 2;
    provenanceNotes.push(`Deployer wallet is only about ${input.deployerAgeDays} days old.`);
    flags.push({ id: "young-deployer", severity: "warn", title: "Young deployer wallet", detail: `First activity is about ${input.deployerAgeDays} days ago.` });
  } else {
    provenanceNotes.push(`Deployer wallet is about ${input.deployerAgeDays} days old.`);
    flags.push({ id: "fresh-deployer", severity: "bad", title: "Fresh deployer wallet", detail: "The deployer wallet is less than 7 days old." });
  }
  if ((input.deployerTxCount ?? 0) >= 20) provenance += 4;
  else if ((input.deployerTxCount ?? 0) >= 5) provenance += 2;
  provenanceNotes.push(input.deployerTxCount == null ? "Deployer transaction count is unknown." : `Deployer has ${input.deployerTxCount} transactions.`);
  if (input.priorContracts == null) {
    provenanceNotes.push("Prior deployments are unknown.");
  } else if (input.priorContracts <= 3) {
    provenance += 4;
    provenanceNotes.push(`Deployer has ${input.priorContracts} other contracts on this explorer page.`);
  } else if (input.priorContracts <= 12) {
    provenance += 2;
    provenanceNotes.push(`Deployer has created ${input.priorContracts} contracts.`);
    flags.push({ id: "many-deploys", severity: "warn", title: "Repeat deployer", detail: `${input.priorContracts} contracts were created by this wallet.` });
  } else {
    provenanceNotes.push(`Deployer has created ${input.priorContracts} contracts.`);
    flags.push({ id: "serial-deployer", severity: "bad", title: "Serial deployer", detail: `${input.priorContracts} contracts point to a factory or spray pattern.` });
  }
  categories.push({ id: "provenance", label: "Creator provenance", score: provenance, max: 20, notes: provenanceNotes });

  let tape = 20;
  const tapeNotes: string[] = [];
  if (!input.tapeAvailable) {
    tape = 10;
    tapeNotes.push("Early transfer tape was unavailable, so this category is scored as incomplete.");
    flags.push({ id: "tape-missing", severity: "info", title: "Launch tape incomplete", detail: "Early transfers could not be fully reconstructed." });
  } else {
    if (input.sameBlockClusters > 0) {
      tape -= 8;
      tapeNotes.push(`${input.sameBlockClusters} same-block buyer cluster(s).`);
      flags.push({ id: "same-block", severity: "bad", title: "Same-block buyers", detail: "Multiple wallets received tokens in the same early block." });
    } else tapeNotes.push("No same-block buyer cluster in the early tape.");
    if (input.identicalAmountClusters > 0) {
      tape -= 6;
      tapeNotes.push(`${input.identicalAmountClusters} identical early amount cluster(s).`);
      flags.push({ id: "identical-amounts", severity: "warn", title: "Identical early amounts", detail: "Several early recipients received the same token amount." });
    } else tapeNotes.push("Early amounts are not clustered.");
    if (input.sharedFunderGroups > 0) {
      tape -= 6;
      tapeNotes.push(`${input.sharedFunderGroups} shared-funder group(s).`);
      flags.push({ id: "shared-funder", severity: "bad", title: "Shared funder", detail: "Early holders appear to have been funded by the same parent address." });
    } else tapeNotes.push("No shared funder was confirmed among sampled early holders.");
  }
  tape = Math.max(0, tape);
  if (input.tapeAvailable && input.sameBlockClusters === 0 && input.identicalAmountClusters === 0 && input.sharedFunderGroups === 0) {
    flags.push({ id: "clean-tape", severity: "good", title: "No bundle flags", detail: "The early tape did not show same-block clusters, identical amounts, or a shared funder." });
  }
  categories.push({ id: "tape", label: "First-minute sniper and bundle detection", score: tape, max: 20, notes: tapeNotes });

  let holders = 0;
  const holderNotes: string[] = [];
  if (input.top10Share == null) {
    holderNotes.push("Top-10 concentration is unknown.");
  } else if (input.top10Share < 0.3) {
    holders += 12;
    holderNotes.push(`Top 10 holders own ${(input.top10Share * 100).toFixed(1)}%.`);
  } else if (input.top10Share < 0.5) {
    holders += 8;
    holderNotes.push(`Top 10 holders own ${(input.top10Share * 100).toFixed(1)}%.`);
  } else if (input.top10Share < 0.7) {
    holders += 4;
    holderNotes.push(`Top 10 holders own ${(input.top10Share * 100).toFixed(1)}%.`);
    flags.push({ id: "concentrated", severity: "warn", title: "Concentrated holders", detail: `Top 10 wallets hold ${(input.top10Share * 100).toFixed(1)}% of supply.` });
  } else {
    holderNotes.push(`Top 10 holders own ${(input.top10Share * 100).toFixed(1)}%.`);
    flags.push({ id: "highly-concentrated", severity: "bad", title: "Highly concentrated", detail: `Top 10 wallets hold ${(input.top10Share * 100).toFixed(1)}% of supply.` });
  }
  if (input.youngTopHolderShare == null) {
    holderNotes.push("Top-holder wallet ages are unknown.");
  } else if (input.youngTopHolderShare < 0.2) {
    holders += 8;
    holderNotes.push(`${(input.youngTopHolderShare * 100).toFixed(0)}% of sampled top holders are under 7 days old.`);
  } else if (input.youngTopHolderShare < 0.5) {
    holders += 4;
    holderNotes.push(`${(input.youngTopHolderShare * 100).toFixed(0)}% of sampled top holders are under 7 days old.`);
    flags.push({ id: "some-young-holders", severity: "warn", title: "Young top holders", detail: "A noticeable share of top holders have wallets younger than 7 days." });
  } else {
    holderNotes.push(`${(input.youngTopHolderShare * 100).toFixed(0)}% of sampled top holders are under 7 days old.`);
    flags.push({ id: "young-holders", severity: "bad", title: "Fresh top holders", detail: "Most sampled top holders have wallets younger than 7 days." });
  }
  categories.push({ id: "holders", label: "Holder quality and longevity", score: holders, max: 20, notes: holderNotes });

  let ownership = 0;
  const ownershipNotes: string[] = [];
  if (input.renounced) {
    ownership += 6;
    ownershipNotes.push("Owner is the zero address.");
    flags.push({ id: "renounced", severity: "good", title: "Ownership renounced", detail: "owner() returns the zero address." });
  } else if (input.owner) {
    ownership += 2;
    ownershipNotes.push(`Owner is ${input.owner}.`);
    flags.push({ id: "owned", severity: "warn", title: "Ownership retained", detail: `Privileged owner: ${input.owner}.` });
  } else {
    ownership += 3;
    ownershipNotes.push("No owner() function responded.");
  }
  if (input.lockDetected) {
    ownership += 4;
    ownershipNotes.push("A lock or locker-like holder was detected.");
    flags.push({ id: "lock", severity: "good", title: "Lock indicator", detail: "A top holder looks like a lock or burn address." });
  } else {
    ownershipNotes.push("No liquidity lock was detectable from holder labels.");
  }
  categories.push({ id: "ownership", label: "Liquidity and ownership", score: Math.min(10, ownership), max: 10, notes: ownershipNotes });

  const score = Math.max(0, Math.min(100, categories.reduce((sum, c) => sum + c.score, 0)));
  return { score, categories, flags };
}
