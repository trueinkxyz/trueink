import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ganache from "ganache";
import {
  decodeErrorResult,
  decodeFunctionResult,
  encodeDeployData,
  encodeFunctionData,
  keccak256,
  parseEther,
  toBytes,
} from "viem";

const artifacts = JSON.parse(await readFile(new URL("../../src/generated/artifacts.json", import.meta.url), "utf8"));

async function chain() {
  const provider = ganache.provider({
    logging: { quiet: true },
    wallet: { totalAccounts: 3, defaultBalance: 1000 },
    chain: { hardfork: "shanghai" },
  });
  const accounts = Object.keys(provider.getInitialAccounts());
  return { provider, accounts };
}

async function receipt(provider, hash) {
  for (let i = 0; i < 40; i++) {
    const rec = await provider.request({ method: "eth_getTransactionReceipt", params: [hash] });
    if (rec) return rec;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error("missing receipt");
}

async function send(provider, from, data, to) {
  try {
    const hash = await provider.request({
      method: "eth_sendTransaction",
      params: [{ from, to, data, gas: "0x7a1200" }],
    });
    const rec = await receipt(provider, hash);
    if (rec.status !== "0x1") {
      const err = new Error("reverted");
      err.receipt = rec;
      throw err;
    }
    return rec;
  } catch (error) {
    throw error;
  }
}

async function call(provider, to, abi, functionName, args = []) {
  const data = encodeFunctionData({ abi, functionName, args });
  const raw = await provider.request({ method: "eth_call", params: [{ to, data }, "latest"] });
  return decodeFunctionResult({ abi, functionName, data: raw });
}

async function expectRevert(provider, from, to, abi, functionName, args, errorName) {
  const data = encodeFunctionData({ abi, functionName, args });
  try {
    await provider.request({ method: "eth_call", params: [{ from, to, data }, "latest"] });
    assert.fail(`expected ${errorName}`);
  } catch (error) {
    const revertData = error?.data?.result ?? error?.data ?? error?.error?.data;
    const hex = typeof revertData === "string" ? revertData : revertData?.data;
    if (!hex || hex === "0x") throw error;
    const decoded = decodeErrorResult({ abi, data: hex });
    assert.equal(decoded.errorName, errorName);
  }
}

async function deployToken(ctx, overrides = {}) {
  const launcher = ctx.accounts[0];
  const args = [
    overrides.name ?? "Proof Ink",
    overrides.symbol ?? "PINK",
    overrides.supply ?? parseEther("1000000"),
    overrides.recipient ?? launcher,
    overrides.maxWalletBps ?? 200,
    overrides.antiSnipeBlocks ?? 5,
    overrides.lpLockDays ?? 30,
    overrides.manifestHash ?? keccak256(toBytes("manifest")),
    overrides.manifestURI ?? "https://example.com/manifest.json",
    overrides.renounce ?? false,
  ];
  const data = encodeDeployData({ abi: artifacts.token.abi, bytecode: artifacts.token.bytecode, args });
  const rec = await send(ctx.provider, launcher, data);
  return { address: rec.contractAddress, launcher, args };
}

async function mine(provider, n) {
  for (let i = 0; i < n; i++) await provider.request({ method: "evm_mine", params: [] });
}

test("token ABI has no mint, blacklist, pause, fee, or pull", () => {
  const names = artifacts.token.abi.filter((x) => x.type === "function").map((x) => x.name);
  for (const banned of ["mint", "pause", "blacklist", "setFee", "burnFrom", "rescue", "withdraw"]) {
    assert.equal(names.includes(banned), false, banned);
  }
  assert.equal(names.includes("renounceOwnership"), true);
  assert.equal(names.includes("setLiquidityPair"), true);
  assert.match(artifacts.sources.token, /SPDX-License-Identifier: MIT/);
  assert.match(artifacts.sources.factory, /SPDX-License-Identifier: MIT/);
});

test("constructor mints the full supply once to the launcher", async () => {
  const ctx = await chain();
  const { address, launcher, args } = await deployToken(ctx);
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "totalSupply"), args[2]);
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "balanceOf", [launcher]), args[2]);
  assert.equal((await call(ctx.provider, address, artifacts.token.abi, "owner")).toLowerCase(), launcher.toLowerCase());
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "proofTag"), "TrueInkToken/1");
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "decimals"), 18);
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "lpLockDays"), 30);
});

test("anti-snipe blocks non-launcher transfers until the cooldown ends", async () => {
  const ctx = await chain();
  const { address, launcher } = await deployToken(ctx, { antiSnipeBlocks: 8, maxWalletBps: 0 });
  const buyer = ctx.accounts[1];
  await send(
    ctx.provider,
    launcher,
    encodeFunctionData({ abi: artifacts.token.abi, functionName: "transfer", args: [buyer, parseEther("10")] }),
    address,
  );
  await expectRevert(ctx.provider, buyer, address, artifacts.token.abi, "transfer", [ctx.accounts[2], parseEther("1")], "AntiSnipeActive");
  await mine(ctx.provider, 8);
  await send(
    ctx.provider,
    buyer,
    encodeFunctionData({ abi: artifacts.token.abi, functionName: "transfer", args: [ctx.accounts[2], parseEther("1")] }),
    address,
  );
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "balanceOf", [ctx.accounts[2]]), parseEther("1"));
});

test("max wallet rejects an oversized receipt before a pair is set", async () => {
  const ctx = await chain();
  const { address, launcher } = await deployToken(ctx, { antiSnipeBlocks: 0, maxWalletBps: 100 });
  const cap = await call(ctx.provider, address, artifacts.token.abi, "maxWalletAmount");
  await expectRevert(ctx.provider, launcher, address, artifacts.token.abi, "transfer", [ctx.accounts[1], cap + 1n], "MaxWalletExceeded");
  await send(
    ctx.provider,
    launcher,
    encodeFunctionData({ abi: artifacts.token.abi, functionName: "transfer", args: [ctx.accounts[1], cap] }),
    address,
  );
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "balanceOf", [ctx.accounts[1]]), cap);
});

test("owner can set a pair once and then renounce", async () => {
  const ctx = await chain();
  const { address, launcher } = await deployToken(ctx, { antiSnipeBlocks: 0, maxWalletBps: 500 });
  const other = await deployToken(ctx, { name: "Pair", symbol: "PAIR", antiSnipeBlocks: 0, maxWalletBps: 0 });
  await send(
    ctx.provider,
    launcher,
    encodeFunctionData({ abi: artifacts.token.abi, functionName: "setLiquidityPair", args: [other.address] }),
    address,
  );
  assert.equal((await call(ctx.provider, address, artifacts.token.abi, "liquidityPair")).toLowerCase(), other.address.toLowerCase());
  await expectRevert(ctx.provider, launcher, address, artifacts.token.abi, "setLiquidityPair", [other.address], "PairAlreadySet");
  await send(
    ctx.provider,
    launcher,
    encodeFunctionData({ abi: artifacts.token.abi, functionName: "renounceOwnership", args: [] }),
    address,
  );
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "owner"), "0x0000000000000000000000000000000000000000");
  await expectRevert(ctx.provider, launcher, address, artifacts.token.abi, "renounceOwnership", [], "NotOwner");
});

test("renounce at launch leaves ownership empty and still mints to the launcher", async () => {
  const ctx = await chain();
  const { address, launcher, args } = await deployToken(ctx, { renounce: true, antiSnipeBlocks: 0 });
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "owner"), "0x0000000000000000000000000000000000000000");
  assert.equal(await call(ctx.provider, address, artifacts.token.abi, "balanceOf", [launcher]), args[2]);
});

test("factory deploys a token owned by the caller and records the launch", async () => {
  const ctx = await chain();
  const creator = ctx.accounts[0];
  const deployed = await send(
    ctx.provider,
    creator,
    encodeDeployData({ abi: artifacts.factory.abi, bytecode: artifacts.factory.bytecode, args: [] }),
  );
  const factory = deployed.contractAddress;
  const manifest = keccak256(toBytes("factory-manifest"));
  await send(
    ctx.provider,
    creator,
    encodeFunctionData({
      abi: artifacts.factory.abi,
      functionName: "createToken",
      args: ["Factory Ink", "FINK", parseEther("5000"), 250, 3, 14, manifest, "", false],
    }),
    factory,
  );
  assert.equal(await call(ctx.provider, factory, artifacts.factory.abi, "launchCount"), 1n);
  const token = await call(ctx.provider, factory, artifacts.factory.abi, "allTokens", [0n]);
  const owner = await call(ctx.provider, token, artifacts.token.abi, "owner");
  assert.equal(owner.toLowerCase(), creator.toLowerCase());
  const recorded = await call(ctx.provider, factory, artifacts.factory.abi, "creatorOf", [token]);
  assert.equal(recorded.toLowerCase(), creator.toLowerCase());
});
