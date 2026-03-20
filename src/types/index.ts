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
  signature: string;
  tokenMint: string | null;
  tokenSymbol: string;
  amount: number;
  amountUsd: number;
  timestamp: Date;
}

export interface TransactionRow {
  id: string;
  signature: string;
  token_mint: string | null;
  token_symbol: string;
  amount: number;
  amount_usd: number;
  timestamp: string;
  created_at: string;
}
