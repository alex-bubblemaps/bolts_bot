-- Seed initial offsets (historical data before bot was active)
INSERT INTO stats_offsets (period, amount_usd) VALUES
  ('2026',    7542.92),
  ('2026-03', 5100.00)
ON CONFLICT (period) DO NOTHING;
