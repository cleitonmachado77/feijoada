CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  receipt TEXT UNIQUE NOT NULL,
  recipient TEXT NOT NULL,
  phone TEXT NOT NULL,
  address TEXT NOT NULL,
  seller TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 150),
  status TEXT NOT NULL CHECK (status IN ('pending','approved','delivered','rejected')),
  created_at INTEGER NOT NULL
);
