import { createBindings } from './bindings.mjs';

// Sem valores padrão: se algo faltar, a aplicação não sobe (falha fechada).
const REQUIRED = [
  'TURSO_DATABASE_URL',
  'TURSO_AUTH_TOKEN',
  'TEAM_FORM_SECRET',
  'ADMIN_USER',
  'ADMIN_PASS',
  'PIX_KEY',
  'PIX_HOLDER',
];

export function createRuntimeEnv(source = process.env) {
  const missing = REQUIRED.filter(name => !source[name]);
  if (missing.length) {
    throw new Error(`Variáveis de ambiente ausentes: ${missing.join(', ')}`);
  }
  return {
    ...source,
    ...createBindings({ url: source.TURSO_DATABASE_URL, authToken: source.TURSO_AUTH_TOKEN }),
  };
}
