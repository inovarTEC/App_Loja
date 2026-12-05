import test from 'node:test';
import assert from 'node:assert/strict';
import { hashPassword, verifyPassword, signToken, verifyToken } from '../netlify/lib/security.js';
import { verifySignature } from '../netlify/lib/mp.js';
import { addMonths, computeStatus, checkLimits, parsePlanKey, precoDe, planKey, canRestore, cloudAllowed, DAY, cfg } from '../netlify/lib/plans.js';
import { SECRET, WH, sign, T0 } from './helpers.js';

test('senha: hash confere e não repete', async () => {
  const h1 = await hashPassword('SenhaForte123'), h2 = await hashPassword('SenhaForte123');
  assert.notEqual(h1, h2);
  assert.ok(await verifyPassword('SenhaForte123', h1));
  assert.ok(!(await verifyPassword('senhaforte123', h1)));
  assert.ok(!(await verifyPassword('x', 'lixo')));
});

test('token: válido, expirado, adulterado e segredo curto', () => {
  const t = signToken({ sub: 'a1' }, SECRET, 60, T0);
  assert.equal(verifyToken(t, SECRET, T0 + 1000).sub, 'a1');
  assert.equal(verifyToken(t, SECRET, T0 + 61_000), null);
  const [h, b, s] = t.split('.');
  assert.equal(verifyToken(`${h}.${Buffer.from('{"sub":"a2","exp":9999999999}').toString('base64url')}.${s}`, SECRET, T0), null);
  assert.equal(verifyToken(t, 'outro'.repeat(10), T0), null);
  assert.throws(() => signToken({ sub: 'a' }, 'curto'));
});

test('webhook: assinatura do Mercado Pago', () => {
  const h = sign('123456', 'r1', '1700000000');
  const ok = (over = {}) => verifySignature({ xSignature: h['x-signature'], xRequestId: 'r1', dataId: '123456', secret: WH, ...over });
  assert.ok(ok());
  assert.ok(!ok({ dataId: '999' }));
  assert.ok(!ok({ xRequestId: 'r2' }));
  assert.ok(!ok({ secret: 'errado' }));
  assert.ok(!ok({ xSignature: '' }));
  assert.ok(verifySignature({ ...{ xSignature: sign('ABC123')['x-signature'], xRequestId: 'req-1', secret: WH }, dataId: 'ABC123' }), 'id em maiúsculas vira minúsculas');
});

test('addMonths não estoura o fim do mês', () => {
  const d = (y, m, dd) => Date.UTC(y, m - 1, dd, 12);
  assert.equal(new Date(addMonths(d(2026, 8, 31), 6)).toISOString().slice(0, 10), '2027-02-28');
  assert.equal(new Date(addMonths(d(2026, 12, 4), 6)).toISOString().slice(0, 10), '2027-06-04');
  assert.equal(new Date(addMonths(d(2026, 12, 4), 12)).toISOString().slice(0, 10), '2027-12-04');
  assert.equal(new Date(addMonths(d(2027, 6, 4), -6)).toISOString().slice(0, 10), '2026-12-04');
});

test('status do plano: teste, ativo, carência, vencido, grátis', () => {
  const ent = (days) => ({ tier: 500, period: 'semestral', period_end: new Date(T0 + days * DAY) });
  assert.equal(computeStatus({ ent: null, trialEnd: new Date(T0 + 3 * DAY), now: T0 }).status, 'trial');
  assert.equal(computeStatus({ ent: null, trialEnd: new Date(T0 - DAY), now: T0 }).status, 'free');
  assert.equal(computeStatus({ ent: ent(10), now: T0 }).status, 'active');
  assert.equal(computeStatus({ ent: ent(-1), now: T0 }).status, 'grace');
  assert.equal(computeStatus({ ent: ent(-(cfg.carenciaDias + 1)), now: T0 }).status, 'expired');
  assert.ok(cloudAllowed(computeStatus({ ent: ent(10), now: T0 })));
  assert.ok(!cloudAllowed(computeStatus({ ent: null, trialEnd: new Date(T0 + DAY), now: T0 })), 'teste não tem nuvem');
});

test('backup pode ser baixado até a retenção depois de vencer', () => {
  const st = computeStatus({ ent: { tier: 100, period: 'anual', period_end: new Date(T0 - 30 * DAY) }, now: T0 });
  assert.equal(st.status, 'expired');
  assert.ok(canRestore(st, T0));
  assert.ok(!canRestore(st, T0 + 100 * DAY));
  assert.ok(!canRestore({ status: 'free' }, T0));
});

test('limites do plano valem para o conteúdo do backup', () => {
  const lim = cfg.niveis[100].limites;
  const muitos = Object.fromEntries(Array.from({ length: 101 }, (_, i) => ['c' + i, {}]));
  assert.deepEqual(checkLimits({ p: muitos, k: [], f: [], e: [] }, lim), [{ k: 'p', n: 101, lim: 100 }]);
  assert.deepEqual(checkLimits({ p: {}, k: [], f: [1, 2, 3, 4], e: [] }, lim), [{ k: 'f', n: 4, lim: 3 }]);
  assert.deepEqual(checkLimits({ p: {}, k: [], f: [], e: new Array(5000).fill(0) }, lim), [], 'null = sem limite');
});

test('chave do plano e preço vêm do servidor', () => {
  const k = planKey(500, 'semestral');
  assert.deepEqual(parsePlanKey(k), { tier: 500, periodo: 'semestral' });
  assert.equal(parsePlanKey('loja:777:semestral'), null);
  assert.equal(parsePlanKey('outra:500:semestral'), null);
  assert.equal(precoDe(500, 'semestral'), cfg.precos[500].semestral);
  assert.equal(precoDe(500, 'mensal'), null);
});
