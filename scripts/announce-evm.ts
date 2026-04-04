import "dotenv/config";
import { Bot } from "grammy";
import { createClient } from "@supabase/supabase-js";

const bot = new Bot(process.env.TELEGRAM_BOT_TOKEN!);
const chatId = process.env.TELEGRAM_CHAT_ID!;
const supabase = createClient(
  process.env.SUPABASE_URL!,
  process.env.SUPABASE_KEY!
);

function formatUsd(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

async function getTotal(chain?: string): Promise<{ monthly: number; yearly: number }> {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const yearStart = new Date(now.getFullYear(), 0, 1).toISOString();
  const monthPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const yearPeriod = String(now.getFullYear());

  const monthTx = chain
    ? supabase.rpc("sum_amount_usd_since", { since_date: monthStart, chain_filter: chain })
    : supabase.rpc("sum_amount_usd_since", { since_date: monthStart });

  const yearTx = chain
    ? supabase.rpc("sum_amount_usd_since", { since_date: yearStart, chain_filter: chain })
    : supabase.rpc("sum_amount_usd_since", { since_date: yearStart });

  const monthOffsetQuery = supabase.from("stats_offsets").select("amount_usd").eq("period", monthPeriod);
  const yearOffsetQuery = supabase.from("stats_offsets").select("amount_usd").eq("period", yearPeriod);

  const [mTx, yTx, mOff, yOff] = await Promise.all([
    monthTx,
    yearTx,
    chain ? monthOffsetQuery.eq("chain", chain) : monthOffsetQuery,
    chain ? yearOffsetQuery.eq("chain", chain) : yearOffsetQuery,
  ]);

  const sumOffsets = (rows: { amount_usd: number }[]) =>
    rows.reduce((s, r) => s + Number(r.amount_usd), 0);

  return {
    monthly: Number(mTx.data ?? 0) + sumOffsets(mOff.data ?? []),
    yearly: Number(yTx.data ?? 0) + sumOffsets(yOff.data ?? []),
  };
}

async function main() {
  const [solana, ethereum, total] = await Promise.all([
    getTotal("solana"),
    getTotal("ethereum"),
    getTotal(),
  ]);

  const message = [
    "🔔 <b>Nouveau : support Ethereum activé !</b>",
    "",
    "Le bot track désormais les transactions entrantes sur <b>Solana</b> et <b>Ethereum</b>.",
    "",
    "📊 <b>Récap actuel :</b>",
    "",
    `⛓ Solana — Mois: <b>${formatUsd(solana.monthly)}</b> | Année: <b>${formatUsd(solana.yearly)}</b>`,
    `⛓ Ethereum — Mois: <b>${formatUsd(ethereum.monthly)}</b> | Année: <b>${formatUsd(ethereum.yearly)}</b>`,
    `💰 Total — Mois: <b>${formatUsd(total.monthly)}</b> | Année: <b>${formatUsd(total.yearly)}</b>`,
  ].join("\n");

  await bot.api.sendMessage(chatId, message, { parse_mode: "HTML" });
  console.log("Announcement sent!");
}

main().catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
