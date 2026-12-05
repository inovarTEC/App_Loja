import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeCode, checkCoupon, applyDiscount } from '../netlify/lib/pricing.js';

const NOW = Date.parse('2026-12-10T12:00:00-03:00');
const base = { active: true, percent: 15, valid_until: null, max_uses: null, uses: 0, first_purchase_only: false, tiers: null };

test('código do cupom: normaliza e recusa lixo', () => {
  assert.equal(normalizeCode(' natal-10 '), 'NATAL-10');
  assert.equal(normalizeCode('ab'), '');
  assert.equal(normalizeCode('com espaço'), '');
  assert.equal(normalizeCode("x'; DROP TABLE"), '');
});

test('validade vale até o fim do dia em Brasília', () => {
  const hoje = '2026-12-10';
  assert.deepEqual(checkCoupon({ ...base, valid_until: hoje }, { tier: 100, firstPurchase: true, now: Date.parse('2026-12-10T23:30:00-03:00') }), { percent: 15 });
  assert.match(checkCoupon({ ...base, valid_until: hoje }, { tier: 100, firstPurchase: true, now: Date.parse('2026-12-11T00:01:00-03:00') }).error, /expirou/);
});

test('limites de uso, planos e primeira compra', () => {
  const ctx = { tier: 500, firstPurchase: true, now: NOW };
  assert.match(checkCoupon({ ...base, max_uses: 3, uses: 3 }, ctx).error, /esgotou/);
  assert.equal(checkCoupon({ ...base, max_uses: 3, uses: 2 }, ctx).percent, 15);
  assert.equal(checkCoupon({ ...base, tiers: '100,500' }, ctx).percent, 15);
  assert.match(checkCoupon({ ...base, tiers: '100,1000' }, ctx).error, /não vale/);
  assert.match(checkCoupon({ ...base, first_purchase_only: true }, { ...ctx, firstPurchase: false }).error, /primeira/);
  assert.match(checkCoupon({ ...base, percent: 95 }, ctx).error, /inválido/);
  assert.match(checkCoupon(null, ctx).error, /inválido/);
});

test('desconto: arredonda em centavos, escolhe o maior e respeita o piso', () => {
  assert.deepEqual(applyDiscount({ list: 149, couponPercent: 10, floor: 20 }), { list: 149, final: 134.1, percent: 10, source: 'coupon' });
  assert.deepEqual(applyDiscount({ list: 249, couponPercent: 10, referralPercent: 25, floor: 20 }), { list: 249, final: 186.75, percent: 25, source: 'referral' });
  assert.equal(applyDiscount({ list: 100, couponPercent: 90, floor: 50 }).final, 50);
  assert.equal(applyDiscount({ list: 30, couponPercent: 90, floor: 50 }).final, 30, 'o piso nunca aumenta o preço de tabela');
  assert.deepEqual(applyDiscount({ list: 100, floor: 20 }), { list: 100, final: 100, percent: 0, source: null });
  assert.equal(applyDiscount({ list: 33.33, couponPercent: 33, floor: 0 }).final, 22.33);
});
