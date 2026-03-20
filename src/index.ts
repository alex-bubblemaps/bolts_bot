import { env } from "./config/env";
import { fetchAllNewTransactions, extractIncomingTransfers } from "./services/helius";
import { getUsdPrices, getPriceKey } from "./services/price";
import {
  getLastSignature,
  updateCursor,
  saveTransactions,
  getMonthlyTotal,
  getYearlyTotal,
} from "./services/supabase";
import { sendAlerts } from "./services/telegram";
import type { IncomingTransfer } from "./types";

async function run(): Promise<void> {
  console.log(`[${new Date().toISOString()}] Starting transaction check...`);

  const lastSignature = await getLastSignature();
  console.log(`Last cursor: ${lastSignature ?? "(none)"}`);

  const transactions = await fetchAllNewTransactions(env.watchedAddress, lastSignature);
  console.log(`Fetched ${transactions.length} new transaction(s) from Helius`);

  if (transactions.length === 0) {
    console.log("No new transactions. Done.");
    return;
  }

  const rawTransfers = extractIncomingTransfers(transactions, env.watchedAddress);
  console.log(`Extracted ${rawTransfers.length} incoming transfer(s)`);

  if (rawTransfers.length === 0) {
    await updateCursor(transactions[0].signature);
    console.log("No incoming transfers. Cursor updated. Done.");
    return;
  }

  const mints = rawTransfers.map((t) => t.tokenMint);
  const prices = await getUsdPrices(mints);

  const transfers: IncomingTransfer[] = rawTransfers
    .map((t) => {
      const price = prices.get(getPriceKey(t.tokenMint)) ?? 0;
      return { ...t, amountUsd: t.amount * price };
    })
    .filter((t) => t.amountUsd >= env.minUsdAmount);

  console.log(`${transfers.length} transfer(s) above $${env.minUsdAmount} threshold`);

  if (transfers.length === 0) {
    await updateCursor(transactions[0].signature);
    console.log("All transfers below threshold. Cursor updated. Done.");
    return;
  }

  const saved = await saveTransactions(transfers);
  console.log(`Saved ${saved.length} new transaction(s) to database`);

  await updateCursor(transactions[0].signature);

  const chronological = saved.sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
  );

  await sendAlerts(chronological, async () => {
    const [monthly, yearly] = await Promise.all([
      getMonthlyTotal(),
      getYearlyTotal(),
    ]);
    return { monthly, yearly };
  });

  console.log("Done.");
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
