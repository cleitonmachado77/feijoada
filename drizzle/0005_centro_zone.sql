-- SQLite não altera CHECK existente: recria orders com a lista de zonas atualizada e copia os dados.
CREATE TABLE orders_new (
  id TEXT PRIMARY KEY,
  receipt TEXT UNIQUE NOT NULL,
  recipient TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  seller TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 150),
  status TEXT NOT NULL CHECK (status IN ('pending','approved','delivered','rejected')),
  created_at INTEGER NOT NULL,
  zone TEXT CHECK (zone IN ('Centro','Zona Norte','Zona Leste','Zona Oeste','Zona Sul')),
  mode TEXT NOT NULL DEFAULT 'delivery' CHECK (mode IN ('delivery','presential')),
  beer_quantity INTEGER NOT NULL DEFAULT 0 CHECK (beer_quantity BETWEEN 0 AND quantity AND (mode = 'presential' OR beer_quantity = 0)),
  confirmed_at INTEGER,
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1))
);
--> statement-breakpoint
INSERT INTO orders_new (id, receipt, recipient, phone, address, seller, quantity, status, created_at, zone, mode, beer_quantity, confirmed_at, archived)
SELECT id, receipt, recipient, phone, address, seller, quantity, status, created_at, zone, mode, beer_quantity, confirmed_at, archived FROM orders;
--> statement-breakpoint
DROP TABLE orders;
--> statement-breakpoint
ALTER TABLE orders_new RENAME TO orders;
