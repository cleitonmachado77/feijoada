import {
  currency, escape, event, headers, maxOrderQuantity, maxProofMb,
  orderItems, orderTotal, presentialEvent, salesOpen, states, zones,
} from './config.js';

const styles = '__STYLES_CSS__';

const icons = {
  calendar: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  tag: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>',
  pin: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>',
  arrow: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 5l7 7-7 7"/></svg>',
};

export function page(body, status = 200, active = '', site = 'both') {
  const showModeLinks = site === 'both';
  const subtitle = site === 'presential'
    ? 'Aniversário Solidário · Presencial'
    : site === 'delivery'
      ? 'Aniversário Solidário · Entrega'
      : 'Aniversário Solidário';
  return new Response(`<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>1ª Feijoada do Telhado · ${subtitle}</title>
  <link rel="icon" type="image/jpeg" href="/assets/logo.jpg">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <style>${styles}</style>
</head>
<body>
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="/">
        <img class="brand-logo" src="/assets/logo.jpg" width="46" height="44" alt="Logo 1ª Feijoada do Telhado">
        <span class="brand-text">
          <strong>Feijoada do Telhado</strong>
          <span>${subtitle}</span>
        </span>
      </a>
      <nav class="site-nav" aria-label="Navegação principal">
        ${showModeLinks ? `<a href="/" class="${active === 'delivery' ? 'active' : ''}">Entrega</a>
        <a href="/presencial" class="${active === 'presential' ? 'active' : ''}">Presencial</a>` : ''}
        <a href="/equipe" class="team-link ${active === 'team' ? 'active' : ''}">Área da equipe</a>
      </nav>
    </div>
  </header>
  <main>${body}</main>
  <footer class="site-footer">
    <div class="footer-inner">
      <span><strong>1ª Feijoada do Telhado</strong> · Aniversário Solidário do Bruno Cardial · 20 de dezembro de 2026</span>
      <span>100% revertido para ajudar a custear o telhado de uma família.</span>
    </div>
  </footer>
</body>
</html>`, { status, headers: { ...headers, 'content-type': 'text/html; charset=utf-8' } });
}

export const failure = (message, status = 400) =>
  page(`<section class="card card-narrow fade-in"><p class="eyebrow">Atenção</p><h1>${escape(message)}</h1><div class="actions"><a class="button" href="/">Voltar à página inicial</a></div></section>`, status);

export function field(name, label, attrs = '', wide = false) {
  return `<div${wide ? ' class="wide"' : ''}><label for="${name}">${label}</label><input name="${name}" id="${name}" ${attrs}></div>`;
}

export function home(env, remaining, presential, limit) {
  const showQr = env.PIX_KEY.trim() === 'daicarabia@gmail.com';
  return `
  <section class="hero fade-in">
    <h1 class="visually-hidden">1ª Feijoada do Telhado</h1>
    <img class="photo" src="/assets/hero.webp" width="2048" height="1366" alt="1ª Feijoada do Telhado, aniversário solidário do Bruno Cardial. R$ 50. Entrega em 20 de dezembro, das 12h às 14h.">
  </section>

  <div class="order-intro fade-in-delay">
    <p>${presential
      ? 'No <strong>Aniversário Solidário do Bruno Cardial</strong>, o presente é a sua contribuição para ajudar a custear o telhado de uma família.'
      : '<strong>Uma feijoada solidária</strong> para ajudar a custear o telhado de uma família. Reserve sua porção e receba no conforto de casa.'}</p>
    <a class="button" href="#pedido">${presential ? 'Confirmar minha presença' : 'Fazer meu pedido'} ${icons.arrow}</a>
  </div>

  <section class="info fade-in-delay" aria-label="Informações do evento">
    <div class="info-item">
      <div class="info-icon">${icons.calendar}</div>
      <div><strong>20 de dezembro</strong><span>${presential ? 'Domingo, às 13h' : 'Domingo, das 12h às 14h'}</span></div>
    </div>
    <div class="info-item">
      <div class="info-icon">${icons.tag}</div>
      <div><strong>R$ 50 por unidade</strong><span>${limit} feijoadas para ${presential ? 'o encontro presencial' : 'entrega'}</span></div>
    </div>
    <div class="info-item">
      <div class="info-icon">${icons.pin}</div>
      <div>${presential ? '<strong>Encontro presencial</strong><span>Local a divulgar</span>' : '<strong>Entrega no endereço</strong><span>Informe os dados no pedido</span>'}</div>
    </div>
  </section>

  <section class="purchase">
    <aside class="menu">
      <div class="menu-card">
        <span class="eyebrow">Cardápio completo</span>
        <h2>O que vem na porção</h2>
        <p>${presential
          ? 'Confirme sua presença e pague a feijoada antecipadamente pelo Pix. O chope será pago no dia, no local.'
          : 'Porção caprichada preparada com carinho. Você pode registrar seu próprio pedido ou preencher os dados de quem comprou com você.'}</p>
        <ul class="menu-list">
          <li>Feijoada completa</li>
          <li>Arroz soltinho</li>
          <li>Couve refogada</li>
          <li>Vinagrete</li>
          <li>Torresmo crocante</li>
        </ul>
      </div>
      <div class="menu-card">
        <h3>Como reservar</h3>
        <ol class="steps">
          <li><span>1</span>Preencha seus dados e a quantidade de porções.</li>
          <li><span>2</span>Faça o pagamento via Pix usando o QR Code ou a chave.</li>
          <li><span>3</span>Anexe o comprovante e salve o link do seu cupom.</li>
        </ol>
      </div>
    </aside>

    <div class="card" id="pedido">
      <span class="eyebrow">${presential ? 'Reserva presencial' : 'Pedido para entrega'}</span>
      <h2>${presential ? 'Confirme sua presença' : 'Faça seu pedido'}</h2>
      ${remaining > 0 ? `<div class="availability"><span class="dot"></span>${remaining} porções disponíveis agora</div>` : ''}
      ${remaining > 0 ? `<form method="post" action="${presential ? '/presencial/pedidos' : '/pedidos'}" enctype="multipart/form-data">
        <div class="grid">
          ${field('recipient', presential ? 'Nome do responsável pela reserva' : 'Nome de quem vai receber', 'required maxlength="120" autocomplete="name" placeholder="Nome completo"', true)}
          ${field('phone', presential ? 'WhatsApp do responsável' : 'WhatsApp de quem vai receber', 'required type="tel" maxlength="24" autocomplete="tel" placeholder="(00) 90000-0000"')}
          ${field('quantity', presential ? 'Pessoas (uma feijoada por pessoa)' : 'Quantidade', `required type="number" value="1" min="1" max="${Math.min(remaining, maxOrderQuantity)}"`)}
          ${presential ? '' : `
          ${field('street', 'Rua ou avenida', 'required maxlength="160" autocomplete="address-line1"', true)}
          ${field('number', 'Número', 'required maxlength="30"')}
          ${field('district', 'Bairro', 'required maxlength="160"')}
          ${field('city', 'Cidade', 'required maxlength="160" autocomplete="address-level2"')}
          <fieldset class="zones wide"><legend>Zona do endereço de entrega (obrigatória)</legend><div class="zone-options">
            ${zones.map(zone => `<label><input type="radio" name="zone" value="${zone}" required> ${zone}</label>`).join('')}
          </div></fieldset>
          ${field('zip', 'CEP (opcional)', 'maxlength="9" inputmode="numeric" autocomplete="postal-code" placeholder="00000-000"')}
          ${field('extra', 'Complemento ou referência (opcional)', 'maxlength="160"', true)}
          ${field('seller', 'Nome do voluntário que vendeu (opcional)', 'maxlength="120"', true)}`}
        </div>

        <div class="pay">
          <div class="pay-head">
            <strong>Total do pedido</strong>
            <output id="total" for="quantity">R$ 50,00</output>
          </div>
          <p class="pix-row"><strong>Chave Pix:</strong> <span class="pix-key" id="pix">${escape(env.PIX_KEY)}</span> <button type="button" class="secondary pix-copy" id="copy">Copiar chave</button></p>
          <p><strong>Titular:</strong> ${escape(env.PIX_HOLDER)}</p>
          ${showQr ? '<img id="pix-qr" class="pix-qr" src="/pix/1" width="196" height="196" alt="QR Code Pix"><p id="pix-note">O QR Code já está no valor total do pedido. Confira no seu banco antes de pagar.</p>' : ''}
        </div>

        ${field('proof', 'Comprovante do Pix', 'required type="file" accept="application/pdf,image/jpeg,image/png,image/webp" aria-describedby="proof-help"')}
        <p id="proof-help" class="notice">PDF, JPG, PNG ou WebP de até ${maxProofMb} MB. ${presential ? 'A confirmação de presença fica disponível após a conferência do Pix.' : 'O cupom de entrega sai após a conferência do Pix.'}</p>
        <p><button class="full-width">${presential ? 'Enviar confirmação' : 'Enviar pedido'} ${icons.arrow}</button></p>
      </form>
      <script>
      const quantity = document.querySelector('#quantity');
      const total = document.querySelector('#total');
      const qr = document.querySelector('#pix-qr');
      const pixNote = document.querySelector('#pix-note');
      const format = new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
      async function syncPayment() {
        const count = quantity.valueAsNumber;
        const valid = Number.isInteger(count) && quantity.validity.valid;
        total.value = valid ? format.format(50*count) : 'Informe a quantidade';
        if (!qr) return;
        const source = '/pix/'+count;
        qr.hidden = true;
        pixNote.hidden = true;
        if (!valid) return;
        if (qr.getAttribute('src') !== source) qr.src = source;
        try { await qr.decode(); } catch { return; }
        if (quantity.valueAsNumber === count && quantity.validity.valid) {
          qr.hidden = false;
          pixNote.hidden = false;
        }
      }
      quantity.addEventListener('input', syncPayment);
      window.addEventListener('pageshow', syncPayment);
      document.querySelector('#copy').addEventListener('click', async (e) => {
        const btn = e.currentTarget;
        try {
          await navigator.clipboard.writeText(document.querySelector('#pix').textContent);
          btn.textContent = 'Chave copiada!';
          btn.classList.add('copied');
          setTimeout(() => { btn.textContent = 'Copiar chave'; btn.classList.remove('copied'); }, 2500);
        } catch {
          const range = document.createRange();
          range.selectNodeContents(document.querySelector('#pix'));
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        }
      });
      </script>` : salesOpen(env) ? '<p>Todos os pedidos disponíveis foram reservados.</p>' : '<p>O recebimento de pedidos está fechado.</p>'}
    </div>
  </section>`;
}

export function orderStatusView(row, id) {
  const confirmed = ['approved', 'delivered'].includes(row.status);
  const presential = row.mode === 'presential';
  const statusLabel = presential && row.status === 'delivered' ? 'Presença registrada' : states[row.status];
  return page(`<section class="card card-narrow fade-in">
    <div class="receipt-brand">
      <img src="/assets/logo.jpg" width="52" height="50" alt="Logo 1ª Feijoada do Telhado">
      <span class="badge badge-${row.status}">${escape(statusLabel)}</span>
    </div>
    <h1>${confirmed ? (presential ? 'Confirmação de presença' : 'Cupom de entrega') : 'Acompanhe seu pedido'}</h1>
    <p><strong>${orderItems(row)}</strong> · ${currency(orderTotal(row))}</p>
    ${confirmed
      ? `<p class="code">${escape(row.receipt)}</p><p>${presential ? presentialEvent : event + '. Entrega no endereço cadastrado.'}</p><div class="actions"><a class="button" href="/pedido/${id}/comprovante">Ver comprovante de pagamento</a><a class="button button-secondary" href="/">Voltar ao início</a></div>`
      : '<p>Salve o link desta página para acompanhar a confirmação do seu Pix pela organização.</p><div class="actions"><a class="button button-secondary" href="/">Voltar ao início</a></div>'}
  </section>`);
}

export function receiptView(row, id) {
  return page(`<section class="card card-narrow fade-in">
    <div class="receipt-brand">
      <img src="/assets/logo.jpg" width="52" height="50" alt="Logo 1ª Feijoada do Telhado">
      <div><span class="eyebrow" style="margin:0">Feijoada do Telhado</span></div>
    </div>
    <h1>Comprovante de pagamento</h1>
    <p>Pix confirmado pela organização da campanha.</p>
    <dl>
      <dt>Código do pedido</dt><dd><strong>${escape(row.receipt)}</strong></dd>
      <dt>Quantidade</dt><dd>${orderItems(row)}</dd>
      <dt>Valor recebido</dt><dd><strong>${currency(orderTotal(row))}</strong></dd>
    </dl>
    <div class="actions print-hidden">
      <button type="button" onclick="window.print()">Imprimir ou salvar em PDF</button>
      <a class="button button-secondary" href="/pedido/${id}">Voltar ao cupom</a>
    </div>
  </section>`);
}
