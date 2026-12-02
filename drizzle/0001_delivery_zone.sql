ALTER TABLE orders ADD COLUMN zone TEXT CHECK (zone IN ('Zona Norte','Zona Leste','Zona Oeste','Zona Sul'));
