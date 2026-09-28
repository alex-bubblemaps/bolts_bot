import { Bot } from "grammy";
import { env } from "../config/env";
import type { AllStats, IncomingTransfer } from "../types";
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

/**
 * Full stats already include every transfer saved in this run.
 * For alert i, subtract later transfers so the footer reflects the
 * cumulative total after that transfer only.
 * Month/year bounds match getMonthlyTotal / getYearlyTotal (based on now).
 */
function statsAfterTransfer(
  fullStats: AllStats,
  subsequent: IncomingTransfer[]
): AllStats {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const yearStart = new Date(now.getFullYear(), 0, 1);

  const stats: AllStats = {
    solana: { ...fullStats.solana },
    ethereum: { ...fullStats.ethereum },
    total: { ...fullStats.total },
  };

  for (const t of subsequent) {
    if (t.timestamp >= monthStart) {
      stats[t.chain].monthly -= t.amountUsd;
      stats.total.monthly -= t.amountUsd;
    }
    if (t.timestamp >= yearStart) {
      stats[t.chain].yearly -= t.amountUsd;
      stats.total.yearly -= t.amountUsd;
    }
  }

  return stats;
}

export async function sendAlerts(
  transfers: IncomingTransfer[],
  getStats: () => Promise<AllStats>
): Promise<void> {
  const fullStats = await getStats();

  for (let i = 0; i < transfers.length; i++) {
    const transfer = transfers[i];
    const stats = statsAfterTransfer(fullStats, transfers.slice(i + 1));
    await sendWithRetry(
      env.telegramChatId,
      formatAlert(transfer, stats)
    );
    console.log(`Alert sent for ${transfer.amount} ${transfer.tokenSymbol} (${transfer.chain})`);
    await sleep(DELAY_BETWEEN_MESSAGES_MS);
  }
}
