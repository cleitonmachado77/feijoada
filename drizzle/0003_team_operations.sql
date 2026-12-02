ALTER TABLE orders ADD COLUMN confirmed_at INTEGER;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1));
--> statement-breakpoint
CREATE TABLE cash_entries (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('income','expense')),
  occurred_on TEXT NOT NULL,
  description TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK (amount_cents > 0)
);
