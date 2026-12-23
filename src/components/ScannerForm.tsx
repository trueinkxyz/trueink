"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { QUICK_PICKS, type NetworkId } from "@/lib/chains";

export function ScannerForm({ initialNetwork = "mainnet" }: { initialNetwork?: NetworkId }) {
  const router = useRouter();
  const [network, setNetwork] = useState<NetworkId>(initialNetwork);
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");

  function go(nextAddress = address, nextNetwork = network) {
    const trimmed = nextAddress.trim();
    if (!/^0x[a-fA-F0-9]{40}$/.test(trimmed)) {
      setError("Invalid address format. Paste a 20-byte Ink token address that starts with 0x.");
      return;
    }
    setError("");
    router.push(`/token/${trimmed}?network=${nextNetwork}`);
  }

  return (
    <div className="scan-wrap">
      <div className="scanbar">
        <select value={network} onChange={(e) => setNetwork(e.target.value as NetworkId)} aria-label="Network">
          <option value="mainnet">Ink Mainnet</option>
          <option value="sepolia">Ink Sepolia</option>
        </select>
        <input
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          placeholder="0x token contract address"
          spellCheck={false}
          aria-label="Token address"
        />
        <button type="button" onClick={() => go()}>Scan</button>
      </div>
      {error ? <p className="error">{error}</p> : null}
      <div className="picks">
        {QUICK_PICKS.map((pick) => (
          <button
            key={pick.address}
            type="button"
            onClick={() => {
              setNetwork(pick.network);
              setAddress(pick.address);
              go(pick.address, pick.network);
            }}
          >
            {pick.symbol}
          </button>
        ))}
      </div>
    </div>
  );
}
