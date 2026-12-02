export type Chain = "solana" | "ethereum";

export interface NativeTransfer {
  fromUserAccount: string;
  toUserAccount: string;
  amount: number;
}

export interface TokenTransfer {
  fromUserAccount: string;
  toUserAccount: string;
  fromTokenAccount: string;
  toTokenAccount: string;
  tokenAmount: number;
  mint: string;
  tokenStandard: string;
}

export interface HeliusTransaction {
  signature: string;
  timestamp: number;
  nativeTransfers?: NativeTransfer[];
  tokenTransfers?: TokenTransfer[];
  type: string;
  description: string;
}

export interface IncomingTransfer {
  chain: Chain;
  signature: string;
  tokenMint: string | null;
  tokenSymbol: string;
  amount: number;
  amountUsd: number;
  timestamp: Date;
}

export interface TransactionRow {
  id: string;
  chain: string;
  signature: string;
  token_mint: string | null;
  token_symbol: string;
  amount: number;
  amount_usd: number;
  timestamp: string;
  created_at: string;
}

export interface AlchemyTransfer {
  blockNum: string;
  hash: string;
  from: string;
  to: string;
  value: number;
  asset: string | null;
  rawContract: {
    address: string | null;
    decimal: string;
    value: string;
  };
}

export interface AlchemyResponse {
  jsonrpc: string;
  id: number;
  result: {
    transfers: AlchemyTransfer[];
    pageKey?: string;
  };
}

export interface ChainStats {
  monthly: number;
  yearly: number;
}

export interface AllStats {
  solana: ChainStats;
  ethereum: ChainStats;
  total: ChainStats;
}
