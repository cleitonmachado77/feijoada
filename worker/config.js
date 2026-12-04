export const stockLimits = { delivery: 200, presential: 150 };
export const maxOrderQuantity = 150;
export const presentialEvent = '20/12/2026 · às 13h · Local a divulgar';
export const event = '20/12/2026 · das 12h às 14h';
export const zones = ['Centro', 'Zona Norte', 'Zona Leste', 'Zona Oeste', 'Zona Sul'];
export const states = {
  pending: 'Aguardando conferência do Pix',
  approved: 'Pagamento confirmado',
  delivered: 'Entregue',
  rejected: 'Pagamento não confirmado',
};
export const headers = {
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
};
export const proofTypes = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};
export const orderId = '[a-f0-9-]{36}';

export const orderTotal = row => row.quantity * 50 + (row.beer_quantity ?? 0) * 25;
export const orderItems = row =>
  `${row.quantity} feijoada(s)${row.beer_quantity ? ' · ' + row.beer_quantity + ' taxa(s) de chope' : ''}`;
export const currency = value =>
  value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const escape = value =>
  String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
export const redirect = path =>
  new Response(null, { status: 303, headers: { ...headers, location: path } });
// Credenciais e segredos vêm sempre do ambiente (validados em server/runtime-env.mjs).
export const adminUser = env => env.ADMIN_USER.trim();
export const adminPass = env => env.ADMIN_PASS;
export const sessionSecret = env => env.TEAM_FORM_SECRET;
export const siteMode = env =>
  env.SITE_MODE === 'presential' ? 'presential' : env.SITE_MODE === 'delivery' ? 'delivery' : 'both';

// Limites de upload: o Vercel recusa corpos acima de ~4,5 MB antes de chegar ao Worker.
export const maxProofBytes = 4_000_000;
export const maxBodyBytes = 4_300_000;
export const maxProofMb = maxProofBytes / 1_000_000;
export const salesOpen = env =>
  Boolean(env.PIX_KEY && env.PIX_HOLDER && Date.now() < Date.parse('2026-12-20T12:00:00-03:00'));

export function proofType(bytes) {
  const starts = (...prefix) => prefix.every((byte, i) => bytes[i] === byte);
  if (starts(37, 80, 68, 70, 45)) return 'application/pdf';
  if (starts(255, 216, 255)) return 'image/jpeg';
  if (starts(137, 80, 78, 71, 13, 10, 26, 10)) return 'image/png';
  if (starts(82, 73, 70, 70) && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') return 'image/webp';
}

export function decodeBase64(b64) {
  return Uint8Array.from(atob(b64), c => c.charCodeAt(0));
}
