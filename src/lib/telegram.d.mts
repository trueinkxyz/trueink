export const TELEGRAM_WEBHOOK_LABEL: string;
export const TELEGRAM_WEBHOOK_URL: string;

export type TelegramEnv = {
  token: string;
  secret: string;
};

export function deriveWebhookSecret(token: string): string;
export function readTelegramEnv(env?: Record<string, string | undefined>): TelegramEnv | null;
export function secretsMatch(provided: string, expected: string): boolean;
export function plainText(value: string, max?: number): string;
export function welcomeMessage(): string;
export function addressPrompt(): string;
export function commandOf(text: string): "start" | "help" | null;
export function extractAddress(text: string): string | null;
export function formatScoreReply(
  scan: { address: string; name?: string; symbol?: string; score: number },
  top?: { delta: number; explanation: string } | null,
): string;
export function registerTelegramWebhook(input: {
  token: string;
  secret: string;
  fetchImpl?: typeof fetch;
}): Promise<{
  username: string;
  id: number | null;
  url: string;
  pending_update_count: number;
  last_error_message: string | null;
}>;
export function handleTelegramUpdate(input: {
  env?: Record<string, string | undefined>;
  headerSecret: string;
  body: unknown;
  scan: (address: string) => Promise<{ address: string; name?: string; symbol?: string; score: number }>;
  topDeduction?: (scan: { address: string; name?: string; symbol?: string; score: number }) => { delta: number; explanation: string } | null;
  send: (chatId: number, text: string) => Promise<void>;
}): Promise<{ status: number; body: Record<string, unknown> }>;
