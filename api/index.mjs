// Função serverless do Vercel: recebe todas as rotas via `rewrites` (vercel.json).
import worker from '../dist/server/index.js';
import { createRuntimeEnv } from '../server/runtime-env.mjs';

const env = createRuntimeEnv(process.env);

export default {
  fetch(request) {
    return worker.fetch(request, env);
  },
};
