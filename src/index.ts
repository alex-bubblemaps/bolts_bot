import { env } from "./config/env";
import { fetchAllNewTransactions, extractIncomingTransfers } from "./services/helius";
import { fetchAllNewTransfers } from "./services/alchemy";
import { getUsdPrices, getPriceKey } from "./services/price";
import {
  getCursor,
  updateCursor,
  saveTransactions,
  getPendingAlerts,
  markNotified,
  getMonthlyTotal,
  getYearlyTotal,
} from "./services/supabase";
import { sendAlerts } from "./services/telegram";
import type { AllStats, IncomingTransfer } from "./types";

async function processSolana(): Promise<void> {
  console.log("[Solana] Starting...");

  const lastSignature = await getCursor("solana");
  console.log(`[Solana] Last cursor: ${lastSignature ?? "(none)"}`);

  const transactions = await fetchAllNewTransactions(env.solanaWatchedAddress, lastSignature);
  console.log(`[Solana] Fetched ${transactions.length} new transaction(s)`);

  if (transactions.length === 0) {
    console.log("[Solana] No new transactions.");
    return;
  }

  const rawTransfers = extractIncomingTransfers(transactions, env.solanaWatchedAddress);
  console.log(`[Solana] Extracted ${rawTransfers.length} incoming transfer(s)`);

  if (rawTransfers.length === 0) {
    await updateCursor("solana", transactions[0].signature);
    console.log("[Solana] No incoming transfers. Cursor updated.");
    return;
  }

  const mints = rawTransfers.map((t) => t.tokenMint);
  const prices = await getUsdPrices(mints, "solana");

  const transfers: IncomingTransfer[] = rawTransfers
    .map((t) => {
      const price = prices.get(getPriceKey(t.tokenMint, "solana")) ?? 0;
      return { ...t, amountUsd: t.amount * price };
    })
    .filter((t) => t.amountUsd >= env.minUsdAmount);

  console.log(`[Solana] ${transfers.length} transfer(s) above $${env.minUsdAmount} threshold`);

  if (transfers.length === 0) {
    await updateCursor("solana", transactions[0].signature);
    console.log("[Solana] All transfers below threshold. Cursor updated.");
    return;
  }

  const saved = await saveTransactions(transfers);
  console.log(`[Solana] Saved ${saved} new transaction(s)`);

  await updateCursor("solana", transactions[0].signature);
}

async function processEthereum(): Promise<void> {
  console.log("[Ethereum] Starting...");

  const lastBlock = await getCursor("ethereum");
  console.log(`[Ethereum] Last cursor: ${lastBlock ?? "(none)"}`);

  const { transfers: rawTransfers, maxBlock } = await fetchAllNewTransfers(
    env.evmWatchedAddress,
    lastBlock
  );
  console.log(`[Ethereum] Fetched ${rawTransfers.length} incoming transfer(s)`);

  if (rawTransfers.length === 0) {
    console.log("[Ethereum] No new transfers.");
    return;
  }

  const mints = rawTransfers.map((t) => t.tokenMint);
  const prices = await getUsdPrices(mints, "ethereum");

  const transfers: IncomingTransfer[] = rawTransfers
    .map((t) => {
      const price = prices.get(getPriceKey(t.tokenMint, "ethereum")) ?? 0;
      return { ...t, amountUsd: t.amount * price };
    })
    .filter((t) => t.amountUsd >= env.minUsdAmount);

  console.log(`[Ethereum] ${transfers.length} transfer(s) above $${env.minUsdAmount} threshold`);

  if (transfers.length === 0) {
    if (maxBlock) await updateCursor("ethereum", maxBlock);
    console.log("[Ethereum] All transfers below threshold. Cursor updated.");
    return;
  }

  const saved = await saveTransactions(transfers);
  console.log(`[Ethereum] Saved ${saved} new transaction(s)`);

  if (maxBlock) await updateCursor("ethereum", maxBlock);
}

async function getAllStats(): Promise<AllStats> {
  const [solMonthly, solYearly, ethMonthly, ethYearly, totalMonthly, totalYearly] =
    await Promise.all([
      getMonthlyTotal("solana"),
      getYearlyTotal("solana"),
      getMonthlyTotal("ethereum"),
      getYearlyTotal("ethereum"),
      getMonthlyTotal(),
      getYearlyTotal(),
    ]);

  return {
    solana: { monthly: solMonthly, yearly: solYearly },
    ethereum: { monthly: ethMonthly, yearly: ethYearly },
    total: { monthly: totalMonthly, yearly: totalYearly },
  };
}

async function run(): Promise<void> {
  console.log(`[${new Date().toISOString()}] Starting transaction check...`);

  const results = await Promise.allSettled([processSolana(), processEthereum()]);

  let chainFailed = false;
  for (const result of results) {
    if (result.status === "rejected") {
      chainFailed = true;
      console.error("Chain processing failed:", result.reason);
    }
  }

  // Alerts are driven by the database, not by this run's results: anything
  // saved but not yet announced (including leftovers from a failed run) is sent.
  const pending = await getPendingAlerts();

  if (pending.length === 0) {
    console.log("No pending alerts.");
  } else {
    console.log(`${pending.length} pending alert(s) to send`);
    await sendAlerts(pending, getAllStats, markNotified);
  }

  if (chainFailed) process.exitCode = 1;

  console.log("Done.");
}

run().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
