import { createClient } from "@supabase/supabase-js";
import { env } from "../config/env";
import type { IncomingTransfer } from "../types";

const supabase = createClient(env.supabaseUrl, env.supabaseKey);

export async function getLastSignature(): Promise<string | null> {
  const { data, error } = await supabase
    .from("cursor")
    .select("last_signature")
    .eq("id", 1)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null;
    throw error;
  }
  return data?.last_signature ?? null;
}

export async function updateCursor(signature: string): Promise<void> {
  const { error } = await supabase
    .from("cursor")
    .upsert({ id: 1, last_signature: signature });

  if (error) throw error;
}

export async function saveTransactions(
  transfers: IncomingTransfer[]
): Promise<IncomingTransfer[]> {
  if (transfers.length === 0) return [];

  const rows = transfers.map((t) => ({
    signature: t.signature,
    token_mint: t.tokenMint,
    token_symbol: t.tokenSymbol,
    amount: t.amount,
    amount_usd: t.amountUsd,
    timestamp: t.timestamp.toISOString(),
  }));

  const { data, error } = await supabase
    .from("transactions")
    .upsert(rows, { onConflict: "signature", ignoreDuplicates: true })
    .select("signature");

  if (error) throw error;

  const insertedSigs = new Set((data ?? []).map((r: { signature: string }) => r.signature));
  return transfers.filter((t) => insertedSigs.has(t.signature));
}

export async function getMonthlyTotal(): Promise<number> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const period = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  const [txResult, offsetResult] = await Promise.all([
    supabase.rpc("sum_amount_usd_since", { since_date: monthStart }),
    supabase
      .from("stats_offsets")
      .select("amount_usd")
      .eq("period", period)
      .single(),
  ]);

  const txSum = txResult.data ?? 0;
  const offset = offsetResult.data?.amount_usd ?? 0;

  return Number(txSum) + Number(offset);
}

export async function getYearlyTotal(): Promise<number> {
  const now = new Date();
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();
  const period = String(now.getFullYear());

  const [txResult, offsetResult] = await Promise.all([
    supabase.rpc("sum_amount_usd_since", { since_date: yearStart }),
    supabase
      .from("stats_offsets")
      .select("amount_usd")
      .eq("period", period)
      .single(),
  ]);

  const txSum = txResult.data ?? 0;
  const offset = offsetResult.data?.amount_usd ?? 0;

  return Number(txSum) + Number(offset);
}
