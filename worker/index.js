import {
  decodeBase64, headers, maxBodyBytes, maxOrderQuantity, maxProofBytes, maxProofMb, orderId, proofType,
  redirect, salesOpen, siteMode, stockLimits, zones,
} from './config.js';
import { failure, home, orderStatusView, page, receiptView } from './views.js';
import { team } from './team.js';

const heroWebp = '__HERO_WEBP_BASE64__';
const logoJpg = '__LOGO_JPG_BASE64__';
const pixUnit = '__PIX_UNIT_BASE64__';
const pixTotals = '__PIX_TOTALS_JSON__';

const assetHeaders = type => ({
  'content-type': type,
  'cache-control': 'public, max-age=86400',
  'referrer-policy': 'no-referrer',
  'x-content-type-options': 'nosniff',
});

async function placeOrder(request, env, presential) {
  if (!salesOpen(env)) return failure('O formulário de pedidos está fechado.', 409);
  const maxBodySize = maxBodyBytes;
  const fileSizeError = `Envie um comprovante de até ${maxProofMb} MB.`;
  if (Number(request.headers.get('content-length')) > maxBodySize) return failure(fileSizeError, 413);
  const contentType = request.headers.get('content-type') ?? '';
  if (!request.body || !contentType.toLowerCase().startsWith('multipart/form-data;'))
    return failure('Envie o pedido pelo formulário da página inicial.');

  let size = 0;
  const limitedBody = request.body.pipeThrough(new TransformStream({
    transform(chunk, controller) {
      size += chunk.byteLength;
      if (size > maxBodySize) controller.error(new RangeError(fileSizeError));
      else controller.enqueue(chunk);
    },
  }));

  let form;
  try {
    form = await new Response(limitedBody, { headers: { 'content-type': contentType } }).formData();
  } catch {
    if (size > maxBodySize) return failure(fileSizeError, 413);
    return failure('Não foi possível ler o formulário. Confira o comprovante e tente novamente.');
  }

  const get = name => (typeof form.get(name) === 'string' ? form.get(name).trim() : '');
  const recipient = get('recipient');
  const phone = get('phone').replace(/\D/g, '');
  const address = ['street', 'number', 'district', 'city', 'zip', 'extra'].map(get);
  const zone = get('zone');
  if (!presential && !zones.includes(zone)) return failure('Selecione a zona do endereço de entrega.');
  const seller = get('seller');
  const quantity = Number(get('quantity'));
  if (presential && Number(get('beer_quantity')) !== 0)
    return failure('O chope será pago no dia. Se você já pagou, fale com a organização antes de refazer a reserva.');
  if (!recipient || recipient.length > 120 || !/^(55)?\d{10,11}$/.test(phone) ||
      (!presential && (address.slice(0, 4).some(v => !v) || address.some(v => v.length > 160) ||
      (address[4] && !/^\d{5}-?\d{3}$/.test(address[4])))) || seller.length > 120 ||
      !Number.isInteger(quantity) || quantity < 1 || quantity > maxOrderQuantity)
    return failure(presential ? 'Confira o nome, o WhatsApp e a quantidade de participantes.' : 'Confira o nome, o WhatsApp, o endereço e a quantidade.');

  const proof = form.get('proof');
  if (!(proof instanceof File) || proof.size < 8 || proof.size > maxProofBytes)
    return failure(`Anexe um comprovante de até ${maxProofMb} MB.`);
  const bytes = new Uint8Array(await proof.arrayBuffer());
  const type = proofType(bytes);
  if (!type) return failure('Use um comprovante em PDF, JPG, PNG ou WebP.');

  const id = crypto.randomUUID();
  const mode = presential ? 'presential' : 'delivery';
  await env.BUCKET.put(id, bytes, { httpMetadata: { contentType: type } });
  const result = await env.DB.prepare(`INSERT INTO orders
    (id,receipt,recipient,phone,address,zone,seller,quantity,status,created_at,mode)
    SELECT ?,?,?,?,?,?,?,?,'pending',?,? WHERE ? + (SELECT COALESCE(SUM(quantity),0)
    FROM orders WHERE mode=? AND archived=0 AND status <> 'rejected') <= ?`)
    .bind(
      id, crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase(),
      recipient, phone, presential ? '' : address.filter(Boolean).join(', '),
      presential ? null : zone, seller, quantity, Date.now(), mode, quantity, mode, stockLimits[mode],
    ).run();

  if (!result.meta.changes) {
    await env.BUCKET.delete(id);
    return failure('A quantidade solicitada ultrapassa o saldo disponível.', 409);
  }
  return redirect('/pedido/' + id);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === 'POST' && !url.pathname.startsWith('/equipe/')) {
      const origin = request.headers.get('origin');
      const publicOrder = ['/pedidos', '/presencial/pedidos'].includes(url.pathname);
      const opaqueOrder = publicOrder && (origin === 'null' || origin === null);
      if (origin !== url.origin && !opaqueOrder)
        return failure('Solicitação inválida.', 403);
    }

    try {
      const configuredMode = siteMode(env);
      if (url.pathname.startsWith('/equipe')) return await team(request, env, url.pathname);
      if (['/pedidos', '/presencial/pedidos'].includes(url.pathname) && request.method === 'POST') {
        const isPresentialPost = url.pathname === '/presencial/pedidos';
        if ((configuredMode === 'delivery' && isPresentialPost) || (configuredMode === 'presential' && !isPresentialPost))
          return failure('Página indisponível.', 404);
        return await placeOrder(request, env, isPresentialPost);
      }
      if (request.method !== 'GET') return failure('Ação indisponível.', 405);

      if (url.pathname === '/assets/hero.webp')
        return new Response(decodeBase64(heroWebp), { headers: assetHeaders('image/webp') });
      if (url.pathname === '/assets/logo.jpg')
        return new Response(decodeBase64(logoJpg), { headers: assetHeaders('image/jpeg') });

      const pixMatch = url.pathname.match(/^\/pix\/(\d{1,3})$/);
      if (pixMatch && salesOpen(env) && env.PIX_KEY.trim() === 'daicarabia@gmail.com') {
        const quantity = Number(pixMatch[1]);
        const image = quantity === 1 ? pixUnit : pixTotals[quantity - 2];
        if (!image) return failure('QR Code indisponível.', 404);
        return new Response(decodeBase64(image), {
          headers: { ...headers, 'content-type': quantity === 1 ? 'image/jpeg' : 'image/png' },
        });
      }

      const match = url.pathname.match(new RegExp('^/pedido/(' + orderId + ')(/comprovante)?$'));
      if (match) {
        const row = await env.DB.prepare('SELECT receipt, quantity, status, mode, beer_quantity FROM orders WHERE id=? AND archived=0').bind(match[1]).first();
        if (!row) return failure('Pedido não localizado.', 404);
        if (match[2]) {
          if (!['approved', 'delivered'].includes(row.status))
            return failure('O comprovante fica disponível após a confirmação do Pix.', 404);
          return receiptView(row, match[1]);
        }
        return orderStatusView(row, match[1]);
      }

      if (configuredMode === 'delivery' && url.pathname === '/presencial') return failure('Página indisponível.', 404);
      if (configuredMode === 'presential' && url.pathname === '/presencial') return redirect('/');
      if (!['/', '/presencial'].includes(url.pathname)) return failure('Página indisponível.', 404);
      const mode = configuredMode === 'both'
        ? (url.pathname === '/presencial' ? 'presential' : 'delivery')
        : configuredMode;
      const limit = stockLimits[mode];
      const used = salesOpen(env)
        ? await env.DB.prepare("SELECT COALESCE(SUM(quantity),0) AS quantity FROM orders WHERE mode=? AND archived=0 AND status <> 'rejected'").bind(mode).first()
        : { quantity: limit };
      return page(home(env, limit - used.quantity, mode === 'presential', limit), 200, mode, configuredMode);
    } catch (error) {
      console.error(error.name);
      return failure('Ocorreu uma falha. Tente novamente em instantes.', 500);
    }
  },
};
