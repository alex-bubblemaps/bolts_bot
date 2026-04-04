-- Migration V1 → V2: Add multi-chain support

-- 1. transactions: add chain column
ALTER TABLE transactions ADD COLUMN chain text NOT NULL DEFAULT 'solana';

-- Drop old unique constraint on signature, recreate on (chain, signature)
ALTER TABLE transactions DROP CONSTRAINT transactions_signature_key;
ALTER TABLE transactions ADD CONSTRAINT transactions_chain_signature_key UNIQUE (chain, signature);

-- Remove the default now that existing rows are backfilled
ALTER TABLE transactions ALTER COLUMN chain DROP DEFAULT;

-- 2. cursor: drop & recreate with chain as PK
DO $$ DECLARE v_sig text; BEGIN
  SELECT last_signature INTO v_sig FROM cursor WHERE id = 1;
  DROP TABLE cursor;
  CREATE TABLE cursor (
    chain      text PRIMARY KEY,
    last_value text
  );
  INSERT INTO cursor (chain, last_value) VALUES ('solana', v_sig);
  INSERT INTO cursor (chain, last_value) VALUES ('ethereum', NULL);
END $$;

-- 3. stats_offsets: add chain column
ALTER TABLE stats_offsets ADD COLUMN chain text NOT NULL DEFAULT 'solana';

-- Drop old unique constraint on period, recreate on (chain, period)
ALTER TABLE stats_offsets DROP CONSTRAINT stats_offsets_period_key;
ALTER TABLE stats_offsets ADD CONSTRAINT stats_offsets_chain_period_key UNIQUE (chain, period);

-- Remove the default
ALTER TABLE stats_offsets ALTER COLUMN chain DROP DEFAULT;

-- 4. Add chain-filtered overload of sum_amount_usd_since
CREATE OR REPLACE FUNCTION sum_amount_usd_since(since_date timestamptz, chain_filter text)
RETURNS numeric AS $$
  SELECT COALESCE(SUM(amount_usd), 0)
  FROM transactions
  WHERE timestamp >= since_date AND chain = chain_filter;
$$ LANGUAGE sql STABLE;
