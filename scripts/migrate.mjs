// Aplica os arquivos de drizzle/ ainda não registrados em schema_migrations.
// Uso: TURSO_DATABASE_URL=... TURSO_AUTH_TOKEN=... npm run db:migrate
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient } from '@libsql/client';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (fs.existsSync(path.join(root, '.env'))) process.loadEnvFile(path.join(root, '.env'));

const { TURSO_DATABASE_URL: url, TURSO_AUTH_TOKEN: authToken } = process.env;
if (!url) throw new Error('TURSO_DATABASE_URL não definido.');
const client = createClient({ url, authToken });

await client.execute(`CREATE TABLE IF NOT EXISTS schema_migrations (
  name TEXT PRIMARY KEY,
  applied_at INTEGER NOT NULL
)`);

const applied = new Set(
  (await client.execute('SELECT name FROM schema_migrations')).rows.map(row => row[0]),
);

const dir = path.join(root, 'drizzle');
const files = fs.readdirSync(dir).filter(name => name.endsWith('.sql')).sort();

for (const name of files) {
  if (applied.has(name)) {
    console.log(`já aplicado: ${name}`);
    continue;
  }
  const statements = fs.readFileSync(path.join(dir, name), 'utf8')
    .split('--> statement-breakpoint')
    .map(sql => sql.trim())
    .filter(Boolean);
  // batch executa em transação: ou aplica o arquivo inteiro ou nada.
  await client.batch([
    ...statements.map(sql => ({ sql, args: [] })),
    { sql: 'INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)', args: [name, Date.now()] },
  ], 'write');
  console.log(`aplicado: ${name}`);
}

console.log('Migrations em dia.');
