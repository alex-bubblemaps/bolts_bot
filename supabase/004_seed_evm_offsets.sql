-- Seed EVM offsets (historical transaction: ~395 USDC received in April 2026)
INSERT INTO stats_offsets (chain, period, amount_usd) VALUES
  ('ethereum', '2026',    395.00),
  ('ethereum', '2026-04', 395.00)
ON CONFLICT (chain, period) DO NOTHING;
