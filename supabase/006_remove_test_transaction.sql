-- Remove internal test transaction on Ethereum
DELETE FROM transactions
WHERE chain = 'ethereum'
  AND signature = '0xff62d1b79089f743b5bfab1dc079b560c400966dacb11ae6b4edfc87d62a6e29';
