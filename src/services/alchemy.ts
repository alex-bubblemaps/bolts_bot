import { env } from "../config/env";
import { resolveEvmTokenSymbol } from "../config/evm-tokens";
import type { AlchemyResponse, IncomingTransfer } from "../types";

const ALCHEMY_URL = `https://eth-mainnet.g.alchemy.com/v2/${env.alchemyApiKey}`;

// "external" + "internal" cover native ETH, including ETH forwarded by a contract.
const TRACKED_CATEGORIES = ["external", "internal", "erc20"];

interface AssetTransferParams {
  toAddress: string;
  category: string[];
  fromBlock: string;
  toBlock: string;
  excludeZeroValue: boolean;
  maxCount: string;
  pageKey?: string;
}

async function fetchAssetTransfers(
  address: string,
  fromBlock: string,
  pageKey?: string
): Promise<AlchemyResponse["result"]> {
  const params: AssetTransferParams = {
    toAddress: address,
    category: TRACKED_CATEGORIES,
    fromBlock,
    toBlock: "latest",
    excludeZeroValue: true,
    maxCount: "0x3e8",
  };

  if (pageKey) {
    params.pageKey = pageKey;
  }

  const res = await fetch(ALCHEMY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "alchemy_getAssetTransfers",
      params: [params],
    }),
  });

  if (!res.ok) {
    throw new Error(`Alchemy API error: ${res.status} ${await res.text()}`);
  }

  const json = (await res.json()) as AlchemyResponse;
  return json.result;
}

async function getBlockTimestamp(blockNumHex: string): Promise<Date> {
  const res = await fetch(ALCHEMY_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_getBlockByNumber",
      params: [blockNumHex, false],
    }),
  });

  if (!res.ok) {
    throw new Error(`Alchemy block fetch error: ${res.status}`);
  }

  const json = (await res.json()) as {
    result: { timestamp: string } | null;
  };

  if (!json.result) {
    return new Date();
  }

  return new Date(parseInt(json.result.timestamp, 16) * 1000);
}

async function resolveBlockTimestamps(
  blockNums: string[]
): Promise<Map<string, Date>> {
  const unique = [...new Set(blockNums)];
  const cache = new Map<string, Date>();

  for (const blockHex of unique) {
    const ts = await getBlockTimestamp(blockHex);
    cache.set(blockHex, ts);
  }

  return cache;
}

export async function fetchAllNewTransfers(
  address: string,
  lastBlockHex: string | null
): Promise<{ transfers: Omit<IncomingTransfer, "amountUsd">[]; maxBlock: string | null }> {
  const fromBlock = lastBlockHex
    ? "0x" + (parseInt(lastBlockHex, 16) + 1).toString(16)
    : "0x0";

  const allRawTransfers: AlchemyResponse["result"]["transfers"] = [];
  let pageKey: string | undefined;

  while (true) {
    const result = await fetchAssetTransfers(address, fromBlock, pageKey);
    allRawTransfers.push(...result.transfers);

    if (!result.pageKey) break;
    pageKey = result.pageKey;
  }

  if (allRawTransfers.length === 0) {
    return { transfers: [], maxBlock: null };
  }

  const timestamps = await resolveBlockTimestamps(
    allRawTransfers.map((t) => t.blockNum)
  );

  let maxBlockNum = 0;
  let maxBlockHex: string | null = null;

  const transfers: Omit<IncomingTransfer, "amountUsd">[] = allRawTransfers.map(
    (t) => {
      const blockNum = parseInt(t.blockNum, 16);
      if (blockNum > maxBlockNum) {
        maxBlockNum = blockNum;
        maxBlockHex = t.blockNum;
      }

      return {
        chain: "ethereum" as const,
        signature: t.hash,
        // Native ETH has no contract address: a null mint is priced as WETH.
        tokenMint: t.rawContract.address?.toLowerCase() ?? null,
        tokenSymbol:
          t.asset ??
          (t.rawContract.address ? resolveEvmTokenSymbol(t.rawContract.address) : "ETH"),
        amount: t.value,
        timestamp: timestamps.get(t.blockNum) ?? new Date(),
      };
    }
  );

  return { transfers, maxBlock: maxBlockHex };
}
