ALTER TABLE orders ADD COLUMN mode TEXT NOT NULL DEFAULT 'delivery' CHECK (mode IN ('delivery','presential'));
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN beer_quantity INTEGER NOT NULL DEFAULT 0 CHECK (beer_quantity BETWEEN 0 AND quantity AND (mode = 'presential' OR beer_quantity = 0));
