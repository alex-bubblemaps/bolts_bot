-- Remove EVM offsets: transactions were fully captured from block 0, no backfill needed
DELETE FROM stats_offsets WHERE chain = 'ethereum';
