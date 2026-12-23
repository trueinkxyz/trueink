import { sql } from "./db";

const MAX_OPEN_PER_TOKEN = 3;

export async function pruneLaunchChallenges(): Promise<void> {
  await sql(
    `delete from launch_challenges
     where expires_at <= now()
        or used_at is not null`,
  );
}

export async function openChallengeCount(network: string, address: string): Promise<number> {
  const rows = await sql<{ n: string | number }>(
    `select count(*)::int as n
     from launch_challenges
     where network = $1 and address = $2 and used_at is null and expires_at > now()`,
    [network, address],
  );
  return Number(rows[0]?.n ?? 0);
}

export function tooManyOpenChallenges(count: number): boolean {
  return count >= MAX_OPEN_PER_TOKEN;
}
