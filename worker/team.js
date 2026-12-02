import {
  adminPass, adminUser, currency, escape, headers, orderId, orderItems,
  orderTotal, proofTypes, redirect, sessionSecret, states, stockLimits,
} from './config.js';
import { failure, field, page } from './views.js';

const SESSION_COOKIE = 'team_session';
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;

const teamNav = active => `<nav class="team-nav print-hidden" aria-label="Área da equipe">
  <a href="/equipe" class="${active === 'orders' ? 'active' : ''}">Pedidos</a>
  <a href="/equipe/caixa" class="${active === 'cash' ? 'active' : ''}">Fluxo de caixa</a>
  <a href="/equipe/etiquetas" class="${active === 'labels' ? 'active' : ''}">Etiquetas de entrega</a>
  <form method="post" action="/equipe/logout" style="margin-left:auto"><button type="submit" class="secondary" style="padding:.42rem .85rem;font-size:.86rem">Sair</button></form>
</nav>`;

const localDate = time =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(time);
const showDate = day => day.split('-').reverse().join('/');

async function hmacKey(secret) {
  return crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
}

async function signToken(purpose, identity, ttlMs, secret) {
  const expiry = String(Date.now() + ttlMs);
  const msg = new TextEncoder().encode(JSON.stringify([purpose, identity, expiry]));
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(secret), msg);
  return expiry + '.' + Array.from(new Uint8Array(sig), b => b.toString(16).padStart(2, '0')).join('');
}

async function verifyToken(token, purpose, identity, secret) {
  if (typeof token !== 'string' || !/^\d{13}\.[a-f0-9]{64}$/.test(token)) return false;
  const [expiry, hex] = token.split('.');
  if (Number(expiry) < Date.now()) return false;
  const sig = Uint8Array.from(hex.match(/../g), b => parseInt(b, 16));
  const msg = new TextEncoder().encode(JSON.stringify([purpose, identity, expiry]));
  return crypto.subtle.verify('HMAC', await hmacKey(secret), sig, msg);
}

function getCookie(request, name) {
  const raw = request.headers.get('cookie') ?? '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return '';
}

function sessionCookieHeader(request, value, maxAge) {
  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/equipe; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

async function isAuthenticated(request, env) {
  const token = getCookie(request, SESSION_COOKIE);
  return verifyToken(token, 'team-session', adminUser(env), sessionSecret(env));
}

async function validTeamForm(request, env) {
  const form = await request.formData().catch(() => null);
  return verifyToken(form?.get('team_token'), 'team-order-action', adminUser(env), sessionSecret(env));
}

function loginView(error = '') {
  return page(`<section class="card card-narrow fade-in" style="max-width:440px">
    <div class="receipt-brand">
      <img src="/assets/logo.jpg" width="52" height="50" alt="Logo 1ª Feijoada do Telhado">
      <div><span class="eyebrow" style="margin:0">Área da equipe</span></div>
    </div>
    <h1>Acesso restrito</h1>
    <p>Entre com seu login e senha para gerenciar pedidos, fluxo de caixa e etiquetas.</p>
    ${error ? `<p class="badge badge-rejected" style="margin-bottom:1rem">${escape(error)}</p>` : ''}
    <form method="post" action="/equipe/login">
      <div class="grid">
        ${field('username', 'Usuário', 'required autocomplete="username" placeholder="admin"', true)}
        ${field('password', 'Senha', 'required type="password" autocomplete="current-password" placeholder="•••••"', true)}
      </div>
      <p style="margin-top:1.1rem"><button class="full-width">Entrar</button></p>
    </form>
  </section>`, error ? 401 : 200, 'team');
}

export async function team(request, env, path) {
  if (path === '/equipe/login') {
    if (request.method === 'GET') {
      if (await isAuthenticated(request, env)) return redirect('/equipe');
      return loginView();
    }
    if (request.method === 'POST') {
      const form = await request.formData().catch(() => null);
      const user = String(form?.get('username') ?? '').trim();
      const pass = String(form?.get('password') ?? '');
      if (user !== adminUser(env) || pass !== adminPass(env)) {
        return loginView('Usuário ou senha inválidos.');
      }
      const token = await signToken('team-session', adminUser(env), SESSION_TTL_MS, sessionSecret(env));
      return new Response(null, {
        status: 303,
        headers: { ...headers, location: '/equipe', 'set-cookie': sessionCookieHeader(request, token, SESSION_TTL_MS / 1000) },
      });
    }
    return failure('Ação indisponível.', 405);
  }

  if (path === '/equipe/logout' && request.method === 'POST') {
    return new Response(null, {
      status: 303,
      headers: { ...headers, location: '/equipe/login', 'set-cookie': sessionCookieHeader(request, '', 0) },
    });
  }

  if (!await isAuthenticated(request, env)) {
    return redirect('/equipe/login');
  }

  if (path === '/equipe/caixa') return cashPage(request, env);
  if (path === '/equipe/etiquetas' && request.method === 'GET') return labelsPage(request, env);

  const match = path.match(new RegExp('^/equipe/(' + orderId + ')/(proof|approved|delivered|rejected)$'));
  if (match) {
    const [, id, action] = match;
    if (action === 'proof' && request.method === 'GET') {
      const row = await env.DB.prepare('SELECT id FROM orders WHERE id=? AND archived=0').bind(id).first();
      const proof = row && await env.BUCKET.get(id);
      if (!proof) return failure('Comprovante indisponível.', 404);
      const type = proof.httpMetadata?.contentType;
      return new Response(proof.body, {
        headers: {
          ...headers,
          'content-type': 'application/octet-stream',
          'content-disposition': `attachment; filename="comprovante.${proofTypes[type] || 'bin'}"`,
        },
      });
    }
    if (request.method === 'POST' && action !== 'proof') {
      if (!await validTeamForm(request, env))
        return page('<section class="card card-narrow"><h1>Atualize a Área da equipe</h1><p>Abra o painel novamente e repita a ação.</p><div class="actions"><a class="button" href="/equipe">Voltar à Área da equipe</a></div></section>', 403, 'team');
      await env.DB.prepare('UPDATE orders SET status=?, confirmed_at=COALESCE(?,confirmed_at) WHERE id=? AND status=? AND archived=0')
        .bind(action, action === 'approved' ? Date.now() : null, id, action === 'delivered' ? 'approved' : 'pending').run();
      return redirect('/equipe');
    }
    return failure('Ação indisponível.', 405);
  }

  if (path !== '/equipe' || request.method !== 'GET') return failure('Página indisponível.', 404);
  const { results } = await env.DB.prepare('SELECT * FROM orders WHERE archived=0 ORDER BY created_at DESC').all();
  const token = await signToken('team-order-action', adminUser(env), 2 * 60 * 60 * 1000, sessionSecret(env));
  const used = { delivery: 0, presential: 0 };
  for (const row of results) if (row.status !== 'rejected') used[row.mode] += row.quantity;

  return page(`<section class="card operations">
    <span class="eyebrow">Painel administrativo</span>
    <h1>Pedidos e confirmações presenciais</h1>
    ${teamNav('orders')}
    <div class="info">
      <div class="info-item"><div><strong>Entrega</strong><span>${used.delivery} de ${stockLimits.delivery} reservadas</span></div></div>
      <div class="info-item"><div><strong>Presencial</strong><span>${used.presential} de ${stockLimits.presential} reservadas</span></div></div>
      <div class="info-item"><div><strong>Total de pedidos</strong><span>${results.length} registros ativos</span></div></div>
    </div>
    ${results.map(row => {
      const presential = row.mode === 'presential';
      const actions = row.status === 'pending'
        ? [['approved', 'Confirmar Pix', 'success'], ['rejected', 'Recusar comprovante', 'danger']]
        : row.status === 'approved'
          ? [['delivered', presential ? 'Registrar presença' : 'Marcar como entregue', '']]
          : [];
      const contact = row.phone.length <= 11 ? '55' + row.phone : row.phone;
      const statusText = presential && row.status === 'delivered' ? 'Presença registrada' : states[row.status];
      return `<article class="order-item">
        <div class="actions" style="justify-content:space-between">
          <h2>${escape(row.recipient)} · ${row.quantity} un.</h2>
          <span class="badge badge-${row.status}">${escape(statusText)}</span>
        </div>
        <p>${presential ? `<strong>Presencial</strong> · ${orderItems(row)}` : `<strong>${escape(row.zone ?? 'Zona não informada')}</strong> · ${escape(row.address)}`}</p>
        <p><a href="https://wa.me/${contact}">${contact}</a>${row.seller ? ' · Voluntário: ' + escape(row.seller) : ''} · <strong>${currency(orderTotal(row))}</strong> · Código ${row.receipt}</p>
        <p><a href="/equipe/${row.id}/proof">Baixar comprovante</a> · <a href="/pedido/${row.id}">Abrir pedido</a>${!presential && ['approved', 'delivered'].includes(row.status) ? ` · <a href="/equipe/etiquetas?pedido=${row.id}">Etiquetas do pedido</a>` : ''}</p>
        ${actions.length ? `<div class="actions">${actions.map(([action, label, cls]) => `<form method="post" action="/equipe/${row.id}/${action}"><input type="hidden" name="team_token" value="${token}"><button class="${cls}">${label}</button></form>`).join('')}</div>` : ''}
      </article>`;
    }).join('') || '<p>Nenhum pedido registrado.</p>'}
  </section>`, 200, 'team');
}

async function cashPage(request, env) {
  if (request.method === 'POST') {
    if (!await validTeamForm(request.clone(), env))
      return page('<section class="card card-narrow"><h1>Sessão do formulário expirada</h1><div class="actions"><a class="button" href="/equipe/caixa">Reabrir fluxo de caixa</a></div></section>', 403, 'team');
    const form = await request.formData();
    const entryId = String(form.get('entry_id') ?? '');
    const kind = form.get('kind');
    const date = String(form.get('date') ?? '');
    const description = String(form.get('description') ?? '').trim();
    const amount = String(form.get('amount') ?? '').trim();
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).getTime() >= 0 && new Date(date).toISOString().slice(0, 10) === date;
    if (!new RegExp('^' + orderId + '$').test(entryId) || !['income', 'expense'].includes(kind) || !validDate || !description || description.length > 180 ||
        !/^\d{1,7}(?:[.,]\d{1,2})?$/.test(amount) || Number(amount.replace(',', '.')) <= 0)
      return page('<section class="card card-narrow"><h1>Revise o lançamento</h1><p>Informe tipo, data, descrição e um valor positivo.</p><div class="actions"><a class="button" href="/equipe/caixa">Voltar ao fluxo de caixa</a></div></section>', 400, 'team');
    await env.DB.prepare('INSERT INTO cash_entries (id,kind,occurred_on,description,amount_cents) VALUES (?,?,?,?,?) ON CONFLICT(id) DO NOTHING')
      .bind(entryId, kind, date, description, Math.round(Number(amount.replace(',', '.')) * 100)).run();
    return redirect('/equipe/caixa');
  }
  if (request.method !== 'GET') return failure('Ação indisponível.', 405);

  const [{ results: orders }, { results: manual }] = await env.DB.batch([
    env.DB.prepare("SELECT receipt, mode, quantity, beer_quantity, confirmed_at FROM orders WHERE archived=0 AND status IN ('approved','delivered')"),
    env.DB.prepare('SELECT kind, occurred_on, description, amount_cents FROM cash_entries'),
  ]);
  const entries = [...manual, ...orders.map(row => ({
    kind: 'income',
    occurred_on: row.confirmed_at ? localDate(row.confirmed_at) : '',
    description: 'Pix ' + (row.mode === 'delivery' ? 'entrega' : 'presencial') + ' · ' + row.receipt,
    amount_cents: orderTotal(row) * 100,
  }))].sort((a, b) => b.occurred_on.localeCompare(a.occurred_on));

  let income = 0, expense = 0;
  for (const row of entries) {
    if (row.kind === 'income') income += row.amount_cents;
    else expense += row.amount_cents;
  }
  const token = await signToken('team-order-action', adminUser(env), 2 * 60 * 60 * 1000, sessionSecret(env));

  return page(`<section class="card operations">
    <span class="eyebrow">Financeiro</span>
    <h1>Fluxo de caixa</h1>
    ${teamNav('cash')}
    <div class="info">
      <div class="info-item"><div><strong>Entradas</strong><span>${currency(income / 100)}</span></div></div>
      <div class="info-item"><div><strong>Saídas</strong><span>${currency(expense / 100)}</span></div></div>
      <div class="info-item"><div><strong>Saldo</strong><span>${currency((income - expense) / 100)}</span></div></div>
    </div>
    <p>Os Pix confirmados entram automaticamente. Registre aqui despesas e outras receitas, como o chope pago no dia.</p>
    <form class="print-hidden" method="post" action="/equipe/caixa">
      <h2>Novo lançamento</h2>
      <input type="hidden" name="team_token" value="${token}">
      <input type="hidden" name="entry_id" value="${crypto.randomUUID()}">
      <div class="grid">
        <div><label for="kind">Tipo</label><select name="kind" id="kind"><option value="expense">Saída</option><option value="income">Entrada</option></select></div>
        ${field('date', 'Data', `type="date" required value="${localDate(Date.now())}"`)}
        ${field('description', 'Descrição', 'required maxlength="180"', true)}
        ${field('amount', 'Valor em reais', 'type="text" inputmode="decimal" required maxlength="10" placeholder="0,00"')}
      </div>
      <p><button>Salvar lançamento</button></p>
    </form>
    <h2>Lançamentos</h2>
    <p class="print-hidden"><button type="button" class="secondary" onclick="window.print()">Imprimir ou salvar em PDF</button></p>
    ${entries.length ? `<div class="cash-table"><table><thead><tr><th>Data</th><th>Descrição</th><th>Tipo</th><th>Valor</th></tr></thead><tbody>${entries.map(row => `<tr><td>${row.occurred_on ? showDate(row.occurred_on) : 'Sem data registrada'}</td><td>${escape(row.description)}</td><td><span class="badge ${row.kind === 'income' ? 'badge-approved' : 'badge-rejected'}">${row.kind === 'income' ? 'Entrada' : 'Saída'}</span></td><td><strong>${currency(row.amount_cents / 100)}</strong></td></tr>`).join('')}</tbody></table></div>` : '<p>Nenhum lançamento registrado.</p>'}
  </section>`, 200, 'team');
}

async function labelsPage(request, env) {
  const id = new URL(request.url).searchParams.get('pedido');
  const base = "SELECT receipt, recipient, address, zone, phone, quantity FROM orders WHERE archived=0 AND mode='delivery'";
  const { results } = id
    ? await env.DB.prepare(base + " AND id=? AND status IN ('approved','delivered')").bind(id).all()
    : await env.DB.prepare(base + " AND status='approved' ORDER BY zone, recipient").all();

  return page(`<section class="card operations">
    <div class="print-hidden">
      <span class="eyebrow">Logística</span>
      <h1>Etiquetas de entrega</h1>
      ${teamNav('labels')}
      <p>Uma etiqueta por marmita. A impressão em lote inclui as entregas pagas que ainda estão pendentes.</p>
      ${results.length ? '<button type="button" onclick="window.print()">Imprimir etiquetas em A4</button>' : '<p>Nenhuma etiqueta disponível.</p>'}
    </div>
    <div class="labels">${results.map(row => Array.from({ length: row.quantity }, (_, index) =>
      `<section class="delivery-label"><small>Feijoada do Telhado · ${escape(row.receipt)} · ${index + 1}/${row.quantity}</small><strong>${escape(row.recipient)}</strong><span>${escape(row.zone ?? 'Zona não informada')}</span><span>${escape(row.address)}</span><span>WhatsApp ${escape(row.phone)}</span></section>`
    ).join('')).join('')}</div>
  </section>`, 200, 'team');
}
