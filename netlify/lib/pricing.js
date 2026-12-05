// Cálculo de desconto. Funções puras (sem banco), fáceis de testar.
const BRT = '-03:00';   // o "valid_until" vale até o fim do dia no horário de Brasília

export function normalizeCode(c) {
  const s = String(c || '').trim().toUpperCase();
  return /^[A-Z0-9_-]{3,30}$/.test(s) ? s : '';
}

// row = linha da tabela coupons. Devolve { percent } ou { error }.
export function checkCoupon(row, { tier, firstPurchase, now }) {
  if (!row || !row.active) return { error: 'Cupom inválido.' };
  if (row.valid_until) {
    const limite = Date.parse(`${row.valid_until}T23:59:59${BRT}`);
    if (!(now <= limite)) return { error: 'Este cupom expirou.' };
  }
  if (row.max_uses != null && Number(row.uses) >= Number(row.max_uses)) return { error: 'Este cupom esgotou.' };
  if (row.tiers && !String(row.tiers).split(',').map(Number).includes(Number(tier))) {
    return { error: 'Este cupom não vale para este plano.' };
  }
  if (row.first_purchase_only && !firstPurchase) return { error: 'Este cupom vale só na primeira compra.' };
  const percent = Number(row.percent);
  if (!(percent >= 1 && percent <= 90)) return { error: 'Cupom inválido.' };
  return { percent };
}

// Aplica o maior desconto disponível (cupom OU indicação, nunca os dois) respeitando o preço mínimo.
// Trabalha em centavos para não errar arredondamento.
export function applyDiscount({ list, couponPercent = 0, referralPercent = 0, floor = 0 }) {
  const listC = Math.round(list * 100);
  const percent = Math.max(couponPercent, referralPercent);
  const source = percent === 0 ? null : couponPercent >= referralPercent ? 'coupon' : 'referral';
  const discC = Math.round((listC * (100 - percent)) / 100);
  const finalC = Math.max(discC, Math.min(listC, Math.round(floor * 100)));
  return { list: listC / 100, final: finalC / 100, percent: finalC === listC ? 0 : Math.round((1 - finalC / listC) * 100), source: finalC === listC ? null : source };
}
