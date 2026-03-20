-- Table: transactions
CREATE TABLE IF NOT EXISTS transactions (
  id         uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  signature  text UNIQUE NOT NULL,
  token_mint text,
  token_symbol text NOT NULL,
  amount     numeric NOT NULL,
  amount_usd numeric NOT NULL,
  timestamp  timestamptz NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_transactions_timestamp ON transactions (timestamp);

-- Table: cursor
CREATE TABLE IF NOT EXISTS cursor (
  id              int PRIMARY KEY DEFAULT 1,
  last_signature  text,
  CONSTRAINT cursor_single_row CHECK (id = 1)
);

INSERT INTO cursor (id, last_signature) VALUES (1, NULL)
ON CONFLICT (id) DO NOTHING;

-- Table: stats_offsets
CREATE TABLE IF NOT EXISTS stats_offsets (
  id         uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  period     text UNIQUE NOT NULL,
  amount_usd numeric NOT NULL
);

-- RPC function used by the app to compute totals
CREATE OR REPLACE FUNCTION sum_amount_usd_since(since_date timestamptz)
RETURNS numeric AS $$
  SELECT COALESCE(SUM(amount_usd), 0)
  FROM transactions
  WHERE timestamp >= since_date;
$$ LANGUAGE sql STABLE;
