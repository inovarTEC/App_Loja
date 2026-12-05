// Mercado Pago: criar cobrança (Checkout Pro), consultar pagamento e validar a assinatura do webhook.
import { createHmac, timingSafeEqual } from 'node:crypto';

const API = 'https://api.mercadopago.com';

export async function createPreference({ token, body, idem, fetchImpl = fetch }) {
  const r = await fetchImpl(`${API}/checkout/preferences`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'X-Idempotency-Key': idem },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`mp_preference_${r.status}`);
  return r.json();
}

export async function getPayment({ token, id, fetchImpl = fetch }) {
  const r = await fetchImpl(`${API}/v1/payments/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`mp_payment_${r.status}`);
  return r.json();
}

// Conforme a documentação do Mercado Pago:
//   manifesto = "id:<data.id>;request-id:<x-request-id>;ts:<ts>;"  (data.id em minúsculas)
//   HMAC-SHA256 em hexadecimal, usando a chave secreta do webhook, comparado com "v1" do header x-signature.
export function verifySignature({ xSignature, xRequestId, dataId, secret }) {
  if (!xSignature || !secret) return false;
  const parts = {};
  for (const piece of String(xSignature).split(',')) {
    const i = piece.indexOf('=');
    if (i > 0) parts[piece.slice(0, i).trim()] = piece.slice(i + 1).trim();
  }
  if (!parts.ts || !parts.v1) return false;
  const manifest = `id:${String(dataId || '').toLowerCase()};request-id:${xRequestId || ''};ts:${parts.ts};`;
  const mac = Buffer.from(createHmac('sha256', secret).update(manifest).digest('hex'));
  const got = Buffer.from(parts.v1);
  return mac.length === got.length && timingSafeEqual(mac, got);
}
