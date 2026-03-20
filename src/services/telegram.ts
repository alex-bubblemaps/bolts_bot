import { Bot } from "grammy";
import { env } from "../config/env";
import type { IncomingTransfer } from "../types";
import { formatAlert } from "../utils/formatting";

const bot = new Bot(env.telegramBotToken);

const DELAY_BETWEEN_MESSAGES_MS = 1500;

async function sendWithRetry(chatId: string, text: string, retries = 3): Promise<void> {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await bot.api.sendMessage(chatId, text, { parse_mode: "HTML" });
      return;
    } catch (err: unknown) {
      const isRateLimit =
        err instanceof Error && err.message.includes("429");

      if (isRateLimit && attempt < retries) {
        const retryAfter = extractRetryAfter(err) ?? 10;
        console.log(`Rate limited. Retrying in ${retryAfter}s...`);
        await sleep((retryAfter + 1) * 1000);
        continue;
      }
      throw err;
    }
  }
}

function extractRetryAfter(err: unknown): number | null {
  if (err && typeof err === "object" && "parameters" in err) {
    const params = (err as { parameters?: { retry_after?: number } }).parameters;
    return params?.retry_after ?? null;
  }
  return null;
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

export async function sendAlert(
  transfer: IncomingTransfer,
  monthlyTotal: number,
  yearlyTotal: number
): Promise<void> {
  const message = formatAlert(transfer, monthlyTotal, yearlyTotal);
  await sendWithRetry(env.telegramChatId, message);
}

export async function sendAlerts(
  transfers: IncomingTransfer[],
  getStats: () => Promise<{ monthly: number; yearly: number }>
): Promise<void> {
  for (const transfer of transfers) {
    const { monthly, yearly } = await getStats();
    await sendWithRetry(
      env.telegramChatId,
      formatAlert(transfer, monthly, yearly)
    );
    console.log(`Alert sent for ${transfer.amount} ${transfer.tokenSymbol}`);
    await sleep(DELAY_BETWEEN_MESSAGES_MS);
  }
}
