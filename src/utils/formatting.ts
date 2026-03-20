import type { IncomingTransfer } from "../types";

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
  monthlyTotal: number,
  yearlyTotal: number
): string {
  const lines = [
    "💰 <b>Nouveau transfert reçu</b>",
    "",
    `Token: <code>${transfer.tokenSymbol}</code>`,
    `Montant: ${formatAmount(transfer.amount)} ${transfer.tokenSymbol} (~${formatUsd(transfer.amountUsd)})`,
    `Date: ${formatDate(transfer.timestamp)}`,
    "",
    `📊 Total mois: <b>${formatUsd(monthlyTotal)}</b>`,
    `📊 Total année: <b>${formatUsd(yearlyTotal)}</b>`,
  ];

  return lines.join("\n");
}
