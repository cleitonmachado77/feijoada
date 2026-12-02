import { createClient } from '@libsql/client';

// Adapta o libSQL/Turso à interface D1 (`prepare`/`batch`) usada pelo Worker.
function toRow(columns, values) {
  return Object.fromEntries(columns.map((name, i) => [name, values[i]]));
}

function createDB(client) {
  const prepare = (sql) => {
    let args = [];
    const statement = {
      bind(...values) {
        args = values;
        return statement;
      },
      async first() {
        const result = await client.execute({ sql, args });
        return result.rows[0] ? toRow(result.columns, result.rows[0]) : null;
      },
      async all() {
        const result = await client.execute({ sql, args });
        return { results: result.rows.map(row => toRow(result.columns, row)) };
      },
      async run() {
        const result = await client.execute({ sql, args });
        return { meta: { changes: result.rowsAffected } };
      },
      toQuery() {
        return { sql, args };
      },
    };
    return statement;
  };

  return {
    prepare,
    async batch(statements) {
      const results = await client.batch(statements.map(s => s.toQuery()), 'write');
      return results.map(result => ({
        results: result.rows.map(row => toRow(result.columns, row)),
        meta: { changes: result.rowsAffected },
      }));
    },
  };
}

// Substitui o R2 guardando os comprovantes na tabela `proofs` do próprio banco.
function createBucket(client) {
  return {
    async put(key, bytes, options = {}) {
      const contentType = options.httpMetadata?.contentType ?? 'application/octet-stream';
      await client.execute({
        sql: 'INSERT INTO proofs (id, content_type, data) VALUES (?, ?, ?)',
        args: [key, contentType, Buffer.from(bytes)],
      });
    },
    async get(key) {
      const result = await client.execute({
        sql: 'SELECT content_type, data FROM proofs WHERE id = ?',
        args: [key],
      });
      const row = result.rows[0];
      if (!row) return null;
      const data = new Uint8Array(row[1]);
      return {
        body: data,
        httpMetadata: { contentType: row[0] },
      };
    },
    async delete(key) {
      await client.execute({ sql: 'DELETE FROM proofs WHERE id = ?', args: [key] });
    },
  };
}

export function createBindings({ url, authToken }) {
  const client = createClient({ url, authToken });
  return { DB: createDB(client), BUCKET: createBucket(client) };
}
