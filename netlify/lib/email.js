// E-mail transacional pelo Brevo. Sem BREVO_API_KEY (ou remetente), só registra um aviso e segue: nunca quebra o cadastro.
const API = 'https://api.brevo.com/v3/smtp/email';

export async function sendEmail({ to, subject, html }, env = process.env, fetchImpl = fetch) {
  const key = env.BREVO_API_KEY, from = env.BREVO_SENDER_EMAIL;
  if (!key || !from) { console.warn('e-mail não enviado: BREVO_API_KEY ou BREVO_SENDER_EMAIL não configurado'); return false; }
  try {
    const r = await fetchImpl(API, {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ sender: { email: from, name: env.BREVO_SENDER_NAME || 'Estoque da Loja' }, to: [{ email: to }], subject, htmlContent: html }),
    });
    if (!r.ok) { console.error('falha ao enviar e-mail:', r.status); return false; }
    return true;
  } catch (e) { console.error('falha ao enviar e-mail:', e && e.message); return false; }
}

const h = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const escHtml = h;

export function emailLayout(titulo, texto, link, botao) {
  return `<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#1b1f24">
<h2 style="color:#0f766e">${h(titulo)}</h2><p>${h(texto)}</p>
<p><a href="${h(link)}" style="display:inline-block;background:#0f766e;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none">${h(botao)}</a></p>
<p style="font-size:12px;color:#5b6573">Se o botão não funcionar, copie este endereço no navegador:<br>${h(link)}</p>
<p style="font-size:12px;color:#5b6573">Se você não pediu isto, ignore este e-mail.</p></div>`;
}

// Página HTML simples (respostas de confirmação e redefinição de senha).
export function htmlPage(status, titulo, corpo) {
  const page = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${h(titulo)}</title></head><body style="font-family:Arial,sans-serif;max-width:420px;margin:40px auto;padding:0 16px;color:#1b1f24">
<h2 style="color:#0f766e">${h(titulo)}</h2>${corpo}</body></html>`;
  return new Response(page, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'" } });
}

// Adiciona um contato à lista do Brevo (BREVO_LIST_ID). Silencioso em caso de falha.
export async function addToBrevoList({ email, nome }, env = process.env, fetchImpl = fetch) {
  const key = env.BREVO_API_KEY, listId = Number(env.BREVO_LIST_ID);
  if (!key || !listId) return false;
  try {
    const r = await fetchImpl('https://api.brevo.com/v3/contacts', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, attributes: { FIRSTNAME: nome || '' }, listIds: [listId], updateEnabled: true }),
    });
    return r.status === 201 || r.status === 204;
  } catch (e) { console.warn('Brevo addToList falhou:', e.message); return false; }
}
