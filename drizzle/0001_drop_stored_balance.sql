-- A person's credit is worked out from the ledger and ai_calls (lib/money/balance.ts);
-- the running copy here agreed with the rows for everyone and has been unread since #29.
ALTER TABLE "users" DROP COLUMN IF EXISTS "balance_micros";
