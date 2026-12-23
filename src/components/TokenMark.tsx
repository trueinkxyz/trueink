"use client";

import { useEffect, useState } from "react";
import type { NetworkId } from "@/lib/chains";

export function TokenMark({ network, address, symbol }: { network: NetworkId | string; address: string; symbol?: string | null }) {
  const [src, setSrc] = useState<string | null>(null);
  const letters = (symbol || address.slice(2, 4)).replace(/[^A-Za-z0-9]/g, "").slice(0, 3).toUpperCase() || "TK";

  useEffect(() => {
    let cancelled = false;
    fetch(`/api/token-meta?network=${network}&address=${address}`)
      .then((res) => res.json())
      .then((body) => {
        if (!cancelled && typeof body.iconUrl === "string" && body.iconUrl.startsWith("https://")) setSrc(body.iconUrl);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [network, address]);

  return (
    <span className="mark" aria-hidden="true">
      {src ? <img src={src} alt="" onError={() => setSrc(null)} /> : letters}
    </span>
  );
}
