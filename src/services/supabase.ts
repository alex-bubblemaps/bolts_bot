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

export async function saveTransactions(
  transfers: IncomingTransfer[]
): Promise<IncomingTransfer[]> {
  if (transfers.length === 0) return [];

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

  const insertedSigs = new Set((data ?? []).map((r: { signature: string }) => r.signature));
  return transfers.filter((t) => insertedSigs.has(t.signature));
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
