-- Track alert delivery so a failed Telegram send is retried on the next run
-- instead of being lost once the cursor has moved on.

-- 1. New column: NULL means "alert not sent yet"
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS notified_at timestamptz;

-- 2. Every transaction stored so far has already been announced
UPDATE transactions SET notified_at = created_at WHERE notified_at IS NULL;

-- 3. Except the one whose alert was lost on 2026-12-02 (Telegram 504 mid-batch)
UPDATE transactions
SET notified_at = NULL
WHERE chain = 'solana'
  AND signature = 'MtdKVw1E1Td6DwDTs2C32JK4za6o8fCtxQmpAB5qc45Kinb5WjGBes96syAuYTsrHRfcqt9Q2qxpQFvBkfu2jn8';

-- 4. Backfill the native ETH transfer received before native tracking existed
--    and that sits behind the current Ethereum cursor (block 25964486).
--    USD value uses the ETH price on 2026-12-02 (~$1,665.99).
INSERT INTO transactions (chain, signature, token_mint, token_symbol, amount, amount_usd, timestamp, notified_at)
VALUES (
  'ethereum',
  '0x8eedc242bbae43d8064f192c55b267bf30f462f5f8df13b8fa4e3080acbf9b7c',
  NULL,
  'ETH',
  0.11732541336813718,
  195.46,
  '2026-09-12T23:00:59Z',
  NULL
)
ON CONFLICT (chain, signature) DO NOTHING;

CREATE INDEX IF NOT EXISTS idx_transactions_pending_alerts
  ON transactions (timestamp)
  WHERE notified_at IS NULL;
