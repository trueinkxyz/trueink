import { TokenReport } from "@/components/TokenReport";
import { normalizeAddress, parseNetwork } from "@/lib/chains";

export default async function TokenPage({
  params,
  searchParams,
}: {
  params: Promise<{ address: string }>;
  searchParams: Promise<{ network?: string }>;
}) {
  const { address: raw } = await params;
  const query = await searchParams;
  const address = normalizeAddress(raw);
  const network = parseNetwork(query.network);
  if (!address) return <p className="error">That address is not valid.</p>;
  return <TokenReport address={address} network={network} />;
}
