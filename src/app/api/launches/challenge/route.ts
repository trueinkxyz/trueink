import { NextResponse } from "next/server";
import { normalizeAddress, parseNetwork } from "@/lib/chains";
import { allow, clientKey } from "@/lib/limit";
import { issueChallenge } from "@/lib/launch-auth";
import { openChallengeCount, pruneLaunchChallenges, tooManyOpenChallenges } from "@/lib/challenges";
import { decodeString, rpc } from "@/lib/rpc";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  if (!allow(`challenge:${clientKey(request)}`, 12, 60_000)) {
    return NextResponse.json({ error: "Too many registration challenges." }, { status: 429 });
  }
  let body: { address?: string; network?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const address = normalizeAddress(body.address);
  const network = parseNetwork(body.network);
  if (!address) return NextResponse.json({ error: "Enter a token address." }, { status: 400 });

  const code = await rpc<string>(network, "eth_getCode", [address, "latest"]);
  if (!code || code === "0x") return NextResponse.json({ error: "No contract at that address yet." }, { status: 400 });

  let tag: string | null = null;
  try {
    const raw = await rpc<string>(network, "eth_call", [{ to: address, data: "0x305ae75d" }, "latest"]);
    tag = decodeString(raw);
  } catch {
    tag = null;
  }
  if (tag !== "TrueInkToken/1") {
    return NextResponse.json({ error: "That contract does not report the TrueInkToken tag." }, { status: 400 });
  }

  await pruneLaunchChallenges();
  if (tooManyOpenChallenges(await openChallengeCount(network, address))) {
    return NextResponse.json({ error: "Too many unused registration challenges for this token." }, { status: 429 });
  }

  const challenge = await issueChallenge(network, address);
  return NextResponse.json(challenge);
}
