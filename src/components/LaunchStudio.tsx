"use client";

import { useMemo, useState } from "react";
import { createPublicClient, createWalletClient, custom, encodeDeployData, keccak256, parseEther, toBytes } from "viem";
import artifacts from "@/generated/artifacts.json";
import { NETWORKS, type NetworkId } from "@/lib/chains";
import {
  artworkDigest,
  listingFromInput,
  listingPayloadHash,
  registrationMessage,
} from "@/lib/listing";

type EthereumProvider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
};

declare global {
  interface Window {
    ethereum?: EthereumProvider;
  }
}

const CHECKS = [
  "No hidden mint. Supply is fixed in the constructor.",
  "No blacklist, pause, fee, tax, or balance-pull function.",
  "Ownership can only set a liquidity pair once, then renounce.",
  "Anti-snipe only delays transfers by non-launchers. It cannot seize balances.",
  "Declared LP lock days are a public commitment. This contract does not custody LP tokens.",
];

export function LaunchStudio() {
  const [step, setStep] = useState(1);
  const [network, setNetwork] = useState<NetworkId>("sepolia");
  const [name, setName] = useState("");
  const [symbol, setSymbol] = useState("");
  const [supply, setSupply] = useState("1000000");
  const [description, setDescription] = useState("");
  const [githubUrl, setGithubUrl] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [xHandle, setXHandle] = useState("");
  const [artwork, setArtwork] = useState<string>("");
  const [maxWalletPct, setMaxWalletPct] = useState("2");
  const [antiSnipe, setAntiSnipe] = useState("30");
  const [renounce, setRenounce] = useState(false);
  const [lpLockDays, setLpLockDays] = useState("30");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [deployed, setDeployed] = useState<{ address: string; hash: string } | null>(null);
  const [registered, setRegistered] = useState(false);

  const manifest = useMemo(() => {
    return JSON.stringify({
      name,
      symbol,
      supply,
      description,
      githubUrl,
      websiteUrl,
      xHandle,
      maxWalletPct,
      antiSnipeBlocks: antiSnipe,
      lpLockDays,
      renounce,
      license: "MIT",
      contract: "TrueInkToken",
    });
  }, [name, symbol, supply, description, githubUrl, websiteUrl, xHandle, maxWalletPct, antiSnipe, lpLockDays, renounce]);

  const manifestHash = keccak256(toBytes(manifest));
  const maxWalletBps = Math.round(Number(maxWalletPct || "0") * 100);

  function download(filename: string, text: string) {
    const blob = new Blob([text], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function onArt(file: File | undefined) {
    if (!file) return;
    if (file.size > 180_000) {
      setError("Artwork must be under 180 KB. Original drawings compress well as PNG or JPEG.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setArtwork(String(reader.result || ""));
    reader.readAsDataURL(file);
  }

  async function connectWallet() {
    const ethereum = window.ethereum;
    if (!ethereum) throw new Error("No browser wallet found. Install MetaMask or another EIP-1193 wallet.");
    const accounts = (await ethereum.request({ method: "eth_requestAccounts" })) as string[];
    const account = accounts[0] as `0x${string}`;
    const chain = NETWORKS[network];
    const current = (await ethereum.request({ method: "eth_chainId" })) as string;
    if (current.toLowerCase() !== chain.chainIdHex) {
      try {
        await ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: chain.chainIdHex }] });
      } catch {
        await ethereum.request({
          method: "wallet_addEthereumChain",
          params: [{
            chainId: chain.chainIdHex,
            chainName: chain.label,
            nativeCurrency: { name: "Ether", symbol: "ETH", decimals: 18 },
            rpcUrls: [chain.rpcUrl],
            blockExplorerUrls: [chain.explorer],
          }],
        });
      }
    }
    return {
      account,
      wallet: createWalletClient({ account, transport: custom(ethereum) }),
      publicClient: createPublicClient({ transport: custom(ethereum) }),
    };
  }

  async function registerLaunch(address: string) {
    setError("");
    setStatus("Requesting a registration challenge…");
    const { account, wallet } = await connectWallet();
    const challengeRes = await fetch("/api/launches/challenge", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ network, address }),
    });
    const challenge = await challengeRes.json();
    if (!challengeRes.ok) throw new Error(challenge.error || "Could not start registration.");

    const fields = listingFromInput({
      network,
      address,
      name,
      symbol,
      description,
      githubUrl,
      websiteUrl,
      xHandle,
      manifestHash,
      artworkHash: artworkDigest(artwork),
    });
    const message = registrationMessage({
      network,
      address,
      nonce: challenge.nonce,
      issuedAt: Number(challenge.issuedAt),
      payloadHash: listingPayloadHash(fields),
    });
    setStatus("Sign the TrueInk registration message in your wallet. This proves you control the deployer wallet.");
    const signature = await wallet.signMessage({ account, message });
    setStatus("Verifying the signature and on-chain deployer…");
    const registeredRes = await fetch("/api/launches", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        network,
        address,
        name: fields.name,
        symbol: fields.symbol,
        description: fields.description,
        githubUrl: fields.githubUrl,
        websiteUrl: fields.websiteUrl,
        xHandle: fields.xHandle,
        manifestHash: fields.manifestHash,
        artworkBase64: artwork || undefined,
        nonce: challenge.nonce,
        signature,
      }),
    });
    const body = await registeredRes.json();
    if (!registeredRes.ok) throw new Error(body.error || "Launch deployed, but directory registration failed.");
    setRegistered(true);
    setStatus("Launch registered on trueink.xyz.");
  }

  async function deploy() {
    setError("");
    setRegistered(false);
    setStatus("Connecting wallet…");
    try {
      const { account, wallet, publicClient } = await connectWallet();
      setStatus("Confirm the deployment in your wallet. TrueInk never sees your key.");
      const hash = await wallet.sendTransaction({
        account,
        chain: null,
        data: encodeDeployData({
          abi: artifacts.token.abi,
          bytecode: artifacts.token.bytecode as `0x${string}`,
          args: [
            name.trim(),
            symbol.trim(),
            parseEther(supply || "0"),
            account,
            maxWalletBps,
            Number(antiSnipe || "0"),
            Number(lpLockDays || "0"),
            manifestHash,
            "",
            renounce,
          ],
        }),
      });
      setStatus("Waiting for the receipt…");
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      if (!receipt.contractAddress) throw new Error("Deployment did not return a contract address.");
      setDeployed({ address: receipt.contractAddress, hash });
      await registerLaunch(receipt.contractAddress);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deployment failed");
      setStatus("");
    }
  }

  async function retryRegister() {
    if (!deployed) return;
    try {
      await registerLaunch(deployed.address);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
      setStatus("");
    }
  }

  const explorer = deployed ? `${NETWORKS[network].explorer}/address/${deployed.address}` : "";

  return (
    <section style={{ padding: "36px 0" }}>
      <div className="kicker">No-code studio</div>
      <h1>Fair-launch a token without writing Solidity.</h1>
      <p className="lede">Four steps. The bytecode is compiled from the MIT source below and deployed by your wallet. After deployment you sign one registration message so trueink.xyz can list the token. Sepolia is the default so you can rehearse safely.</p>
      <div className="steps">
        {["Project", "Guardrails", "Source", "Deploy"].map((label, i) => (
          <span key={label} className={step === i + 1 ? "on" : ""}>{i + 1}. {label}</span>
        ))}
      </div>

      {step === 1 ? (
        <div className="panel formgrid">
          <label>Token name<input value={name} onChange={(e) => setName(e.target.value)} maxLength={64} /></label>
          <label>Symbol<input value={symbol} onChange={(e) => setSymbol(e.target.value)} maxLength={16} /></label>
          <label>Total supply<input value={supply} onChange={(e) => setSupply(e.target.value)} /></label>
          <label>X handle<input value={xHandle} onChange={(e) => setXHandle(e.target.value)} placeholder="builder" /></label>
          <label style={{ gridColumn: "1 / -1" }}>Description<textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={600} /></label>
          <label>GitHub repo<input value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/…" /></label>
          <label>Website<input value={websiteUrl} onChange={(e) => setWebsiteUrl(e.target.value)} placeholder="https://…" /></label>
          <label style={{ gridColumn: "1 / -1" }}>Original artwork, optional<input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => onArt(e.target.files?.[0])} /></label>
          {artwork ? <img src={artwork} alt="Artwork preview" style={{ maxWidth: 160, border: "1px solid var(--rule)" }} /> : null}
        </div>
      ) : null}

      {step === 2 ? (
        <div className="panel formgrid">
          <label>Max wallet, percent of supply<input value={maxWalletPct} onChange={(e) => setMaxWalletPct(e.target.value)} /></label>
          <label>Anti-snipe cooldown, blocks<input value={antiSnipe} onChange={(e) => setAntiSnipe(e.target.value)} /></label>
          <label>Planned LP lock, days<input value={lpLockDays} onChange={(e) => setLpLockDays(e.target.value)} /></label>
          <label className="row"><input type="checkbox" checked={renounce} onChange={(e) => setRenounce(e.target.checked)} /> Renounce ownership at launch</label>
          <p style={{ gridColumn: "1 / -1" }}>Creator metadata is hashed into the constructor as a manifest commitment: <span className="mono">{manifestHash}</span></p>
        </div>
      ) : null}

      {step === 3 ? (
        <div>
          <div className="panel">
            <h2>Security checklist</h2>
            {CHECKS.map((item) => <p key={item}>{item}</p>)}
            <p>Constructor recipient is your connected wallet. Compiler: {artifacts.compiler}. Optimizer runs: {artifacts.optimizer.runs}. viaIR: {String(artifacts.viaIR)}.</p>
          </div>
          <h2 style={{ marginTop: 18 }}>TrueInkToken.sol</h2>
          <pre>{artifacts.sources.token}</pre>
          <h2>TrueInkFactory.sol</h2>
          <pre>{artifacts.sources.factory}</pre>
        </div>
      ) : null}

      {step === 4 ? (
        <div className="panel">
          <label>Network
            <select value={network} onChange={(e) => setNetwork(e.target.value as NetworkId)}>
              <option value="sepolia">Ink Sepolia (763373) — default for testing</option>
              <option value="mainnet">Ink Mainnet (57073)</option>
            </select>
          </label>
          <p>The studio deploys the compiled TrueInkToken bytecode from your wallet. No server key is used. After the receipt, sign one verification message to register the token in the TrueInk directory.</p>
          <button type="button" onClick={deploy} disabled={!name || !symbol}>Connect wallet and deploy</button>
          {status ? <p className="ok">{status}</p> : null}
          {deployed ? (
            <div>
              <p>Contract <span className="mono">{deployed.address}</span></p>
              <p><a href={explorer} target="_blank" rel="noreferrer">View on the explorer</a></p>
              <p><a href={`/token/${deployed.address}?network=${network}`}>Open the Proof of Builder page</a></p>
              {!registered ? (
                <p><button type="button" onClick={retryRegister}>Sign and register this launch</button></p>
              ) : null}
              <div className="row">
                <button type="button" className="secondary" onClick={() => download("TrueInkToken.sol.json", JSON.stringify({ source: artifacts.sources.token }, null, 2))}>Download source</button>
                <button type="button" className="secondary" onClick={() => download("standard-json-input.json", JSON.stringify(artifacts.standardJson.token, null, 2))}>Download Standard JSON</button>
                <button type="button" className="secondary" onClick={() => navigator.clipboard.writeText(artifacts.sources.token)}>Copy source</button>
              </div>
              <p>Verify on Blockscout with the Solidity standard JSON input, compiler {artifacts.compiler}, and the constructor arguments shown in the source step.</p>
            </div>
          ) : null}
        </div>
      ) : null}

      {error ? <p className="error">{error}</p> : null}
      <div className="row" style={{ marginTop: 16 }}>
        <button type="button" className="secondary" disabled={step === 1} onClick={() => setStep(step - 1)}>Back</button>
        <button type="button" disabled={step === 4 || (step === 1 && (!name || !symbol))} onClick={() => setStep(step + 1)}>Continue</button>
      </div>
    </section>
  );
}
