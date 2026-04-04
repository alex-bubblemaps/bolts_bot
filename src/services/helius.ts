import { env } from "../config/env";
import { resolveTokenSymbol } from "../config/tokens";
import type { HeliusTransaction, IncomingTransfer } from "../types";

const HELIUS_BASE_URL = "https://api.helius.xyz/v0";
const LAMPORTS_PER_SOL = 1_000_000_000;

export async function fetchTransactions(
  address: string,
  before?: string
): Promise<HeliusTransaction[]> {
  const params = new URLSearchParams({ "api-key": env.heliusApiKey });
  if (before) params.set("before", before);

  const url = `${HELIUS_BASE_URL}/addresses/${address}/transactions?${params}`;
  const res = await fetch(url);

  if (!res.ok) {
    throw new Error(`Helius API error: ${res.status} ${await res.text()}`);
  }

  return res.json() as Promise<HeliusTransaction[]>;
}

export async function fetchAllNewTransactions(
  address: string,
  lastSignature: string | null
): Promise<HeliusTransaction[]> {
  const allTransactions: HeliusTransaction[] = [];
  let before: string | undefined;

  while (true) {
    const batch = await fetchTransactions(address, before);
    if (batch.length === 0) break;

    let foundCursor = false;
    for (const tx of batch) {
      if (tx.signature === lastSignature) {
        foundCursor = true;
        break;
      }
      allTransactions.push(tx);
    }

    if (foundCursor) break;
    before = batch[batch.length - 1].signature;
  }

  return allTransactions;
}

export function extractIncomingTransfers(
  transactions: HeliusTransaction[],
  address: string
): Omit<IncomingTransfer, "amountUsd">[] {
  const transfers: Omit<IncomingTransfer, "amountUsd">[] = [];

  for (const tx of transactions) {
    if (tx.nativeTransfers) {
      for (const nt of tx.nativeTransfers) {
        if (nt.toUserAccount === address && nt.amount > 0) {
          transfers.push({
            chain: "solana",
            signature: tx.signature,
            tokenMint: null,
            tokenSymbol: "SOL",
            amount: nt.amount / LAMPORTS_PER_SOL,
            timestamp: new Date(tx.timestamp * 1000),
          });
        }
      }
    }

    if (tx.tokenTransfers) {
      for (const tt of tx.tokenTransfers) {
        if (tt.toUserAccount === address && tt.tokenAmount > 0) {
          transfers.push({
            chain: "solana",
            signature: tx.signature,
            tokenMint: tt.mint,
            tokenSymbol: resolveTokenSymbol(tt.mint),
            amount: tt.tokenAmount,
            timestamp: new Date(tx.timestamp * 1000),
          });
        }
      }
    }
  }

  return transfers;
}
