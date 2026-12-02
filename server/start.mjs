import http from 'node:http';
import { Readable } from 'node:stream';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { createBindings } from './bindings.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.loadEnvFile(path.join(root, '.env'));

const port = Number(process.env.PORT ?? 3000);
const { default: worker } = await import(pathToFileURL(path.join(root, 'dist/server/index.js')).href);

const { DB, BUCKET } = createBindings({
  url: process.env.TURSO_DATABASE_URL,
  authToken: process.env.TURSO_AUTH_TOKEN,
});

// Variáveis de ambiente expostas ao Worker (exceto as credenciais do banco).
const env = { ...process.env, DB, BUCKET };

function toRequest(req) {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const init = { method: req.method, headers: req.headers };
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    init.body = Readable.toWeb(req);
    init.duplex = 'half';
  }
  return new Request(url, init);
}

async function writeResponse(res, response) {
  res.writeHead(response.status, Object.fromEntries(response.headers.entries()));
  if (response.body) {
    for await (const chunk of response.body) res.write(chunk);
  }
  res.end();
}

const server = http.createServer(async (req, res) => {
  try {
    await writeResponse(res, await worker.fetch(toRequest(req), env));
  } catch (error) {
    console.error(error);
    res.writeHead(500, { 'content-type': 'text/plain; charset=utf-8' });
    res.end('Erro interno do servidor.');
  }
});

server.listen(port, () => {
  console.log(`Feijoada do Telhado rodando em http://localhost:${port}`);
});
