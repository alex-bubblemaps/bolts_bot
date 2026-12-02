import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";
import type { Chain, IncomingTransfer } from "../types";

const supabase = createClient(env.supabaseUrl, env.supabaseKey);

export async function getCursor(chain: Chain): Promise<string | null> {
  const { data, error } = await supabase
    .from("cursor")
    .select("last_value")
    .eq("chain", chain)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    throw error;
  }
  return data?.last_value ?? null;
}

export async function updateCursor(chain: Chain, value: string): Promise<void> {
  const { error } = await supabase
    .from("cursor")
    .upsert({ chain, last_value: value });

  if (error) throw error;
}

/**
 * Stores new transfers with `notified_at` left NULL, which queues their alert.
 * Returns how many rows were actually inserted (duplicates are ignored).
 */
export async function saveTransactions(
  transfers: IncomingTransfer[]
): Promise<number> {
  if (transfers.length === 0) return 0;

  const rows = transfers.map((t) => ({
    chain: t.chain,
    signature: t.signature,
    token_mint: t.tokenMint,
    token_symbol: t.tokenSymbol,
    amount: t.amount,
    amount_usd: t.amountUsd,
    timestamp: t.timestamp.toISOString(),
  }));

  const { data, error } = await supabase
    .from("transactions")
    .upsert(rows, { onConflict: "chain,signature", ignoreDuplicates: true })
    .select("signature");

  if (error) throw error;

  return (data ?? []).length;
}

/** Transfers stored in the database whose alert has not been delivered yet. */
export async function getPendingAlerts(): Promise<IncomingTransfer[]> {
  const { data, error } = await supabase
    .from("transactions")
    .select("chain, signature, token_mint, token_symbol, amount, amount_usd, timestamp")
    .is("notified_at", null)
    .order("timestamp", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((row) => ({
    chain: row.chain as Chain,
    signature: row.signature,
    tokenMint: row.token_mint,
    tokenSymbol: row.token_symbol,
    amount: Number(row.amount),
    amountUsd: Number(row.amount_usd),
    timestamp: new Date(row.timestamp),
  }));
}

export async function markNotified(transfer: IncomingTransfer): Promise<void> {
  const { data, error } = await supabase
    .from("transactions")
    .update({ notified_at: new Date().toISOString() })
    .eq("chain", transfer.chain)
    .eq("signature", transfer.signature)
    .select("signature");

  if (error) throw error;

  // Without this guard a silently rejected update would resend the alert on every run.
  if ((data ?? []).length === 0) {
    throw new Error(
      `Could not mark ${transfer.chain} transaction ${transfer.signature} as notified`
    );
  }
}

export async function getMonthlyTotal(chain?: Chain): Promise<number> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const txPromise = chain
    ? supabase.rpc("sum_amount_usd_since", { since_date: monthStart, chain_filter: chain })
    : supabase.rpc("sum_amount_usd_since", { since_date: monthStart });

  const offsetQuery = supabase
    .from("stats_offsets")
    .select("amount_usd")
    .eq("period", period);

  const offsetPromise = chain
    ? offsetQuery.eq("chain", chain)
    : offsetQuery;

  const [txResult, offsetResult] = await Promise.all([
    txPromise,
    offsetPromise,
  ]);

  if (txResult.error) throw txResult.error;

  const txSum = txResult.data ?? 0;
  const offsets = offsetResult.data ?? [];
  const offsetTotal = offsets.reduce(
    (sum: number, row: { amount_usd: number }) => sum + Number(row.amount_usd),
    0
  );

  return Number(txSum) + offsetTotal;
}

export async function getYearlyTotal(chain?: Chain): Promise<number> {
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();
  const period = String(now.getFullYear());

  const txPromise = chain
    ? supabase.rpc("sum_amount_usd_since", { since_date: yearStart, chain_filter: chain })
    : supabase.rpc("sum_amount_usd_since", { since_date: yearStart });

  const offsetQuery = supabase
    .from("stats_offsets")
    .select("amount_usd")
    .eq("period", period);

  const offsetPromise = chain
    ? offsetQuery.eq("chain", chain)
    : offsetQuery;

  const [txResult, offsetResult] = await Promise.all([
    txPromise,
    offsetPromise,
  ]);

  if (txResult.error) throw txResult.error;

  const txSum = txResult.data ?? 0;
  const offsets = offsetResult.data ?? [];
  const offsetTotal = offsets.reduce(
    (sum: number, row: { amount_usd: number }) => sum + Number(row.amount_usd),
    0
  );

  return Number(txSum) + offsetTotal;
}
