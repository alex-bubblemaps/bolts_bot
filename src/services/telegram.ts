import { Bot, GrammyError, HttpError } from "grammy";
import { env } from "../config/env";
import type { AllStats, IncomingTransfer } from "../types";
import { formatAlert } from "../utils/formatting";

const bot = new Bot(env.telegramBotToken);

const DELAY_BETWEEN_MESSAGES_MS = 1500;
const MAX_SEND_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = 5000;

/**
 * Delay before retrying a failed send, or null when the error is not transient.
 * Rate limits, Telegram 5xx responses and network failures are retried.
 */
function retryDelayMs(err: unknown, attempt: number): number | null {
  if (err instanceof GrammyError) {
    if (err.error_code === 429) {
      return ((err.parameters?.retry_after ?? 10) + 1) * 1000;
    }
    if (err.error_code >= 500) return attempt * RETRY_BACKOFF_MS;
    return null;
  }
  if (err instanceof HttpError) return attempt * RETRY_BACKOFF_MS;
  return null;
}

async function sendWithRetry(chatId: string, text: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await bot.api.sendMessage(chatId, text, { parse_mode: "HTML" });
      return;
    } catch (err: unknown) {
      const delay = retryDelayMs(err, attempt);
      if (delay === null || attempt >= MAX_SEND_ATTEMPTS) throw err;

      const reason = err instanceof Error ? err.message : String(err);
      console.log(
        `Telegram send failed (attempt ${attempt}/${MAX_SEND_ATTEMPTS}): ${reason}. Retrying in ${delay / 1000}s...`
      );
      await sleep(delay);
    }
  }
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

/**
 * Sends one alert per transfer, oldest first. `onSent` runs right after each
 * successful send so a failure midway only leaves the unsent ones pending.
 */
export async function sendAlerts(
  transfers: IncomingTransfer[],
  getStats: () => Promise<AllStats>,
  onSent: (transfer: IncomingTransfer) => Promise<void>
): Promise<void> {
  const fullStats = await getStats();

  for (let i = 0; i < transfers.length; i++) {
    const transfer = transfers[i];
    const stats = statsAfterTransfer(fullStats, transfers.slice(i + 1));
    await sendWithRetry(
      env.telegramChatId,
      formatAlert(transfer, stats)
    );
    await onSent(transfer);
    console.log(`Alert sent for ${transfer.amount} ${transfer.tokenSymbol} (${transfer.chain})`);
    await sleep(DELAY_BETWEEN_MESSAGES_MS);
  }
}
