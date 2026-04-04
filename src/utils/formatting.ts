import type { AllStats, Chain, IncomingTransfer } from "../types";

const CHAIN_LABELS: Record<Chain, string> = {
  solana: "Solana",
  ethereum: "Ethereum",
};

function formatUsd(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatAmount(value: number): string {
  if (value >= 1) {
    return value.toLocaleString("en-US", { maximumFractionDigits: 4 });
  }
  return value.toLocaleString("en-US", { maximumFractionDigits: 8 });
}

function formatDate(date: Date): string {
  return date.toLocaleString("en-US", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

export function formatAlert(
  transfer: IncomingTransfer,
  stats: AllStats
): string {
  const chainLabel = CHAIN_LABELS[transfer.chain];

  const lines = [
    `💰 <b>Nouveau transfert reçu (${chainLabel})</b>`,
    "",
    `Token: <code>${transfer.tokenSymbol}</code>`,
    `Montant: ${formatAmount(transfer.amount)} ${transfer.tokenSymbol} (~${formatUsd(transfer.amountUsd)})`,
    `Date: ${formatDate(transfer.timestamp)}`,
    "",
    `📊 Ethereum — Mois: <b>${formatUsd(stats.ethereum.monthly)}</b> | Année: <b>${formatUsd(stats.ethereum.yearly)}</b>`,
    `📊 Solana — Mois: <b>${formatUsd(stats.solana.monthly)}</b> | Année: <b>${formatUsd(stats.solana.yearly)}</b>`,
    `📊 Total — Mois: <b>${formatUsd(stats.total.monthly)}</b> | Année: <b>${formatUsd(stats.total.yearly)}</b>`,
  ];

  return lines.join("\n");
}
