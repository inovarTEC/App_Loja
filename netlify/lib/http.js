// Respostas e leitura segura do corpo das requisições.
export function json(status, obj, extra = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...extra },
  });
}

export async function readJson(req, maxBytes = 10_000) {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > maxBytes) throw Object.assign(new Error('Pedido grande demais.'), { status: 413 });
  const text = await req.text();
  if (text.length > maxBytes) throw Object.assign(new Error('Pedido grande demais.'), { status: 413 });
  try { const v = JSON.parse(text || '{}'); if (v && typeof v === 'object') return v; } catch {}
  throw Object.assign(new Error('Pedido inválido.'), { status: 400 });
}

export const clientIp = (req) =>
  (req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'desconhecido').trim().slice(0, 64);

export const bearer = (req) => {
  const h = req.headers.get('authorization') || '';
  return h.startsWith('Bearer ') ? h.slice(7).trim() : '';
};
