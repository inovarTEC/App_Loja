// Simula o Postgres com um banco falso em memória que entende só as consultas do repo.
// Serve para conferir a ordem e as regras (não valida a sintaxe SQL contra um Postgres real).
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRepo, SETTINGS_PADRAO } from '../netlify/lib/repo.js';
import { addMonths, DAY } from '../netlify/lib/plans.js';
import { T0 } from './helpers.js';

function mundo() {
  const w = { acc: { A: { referred_by: null, bonus_days: 0 }, R: { referred_by: 'A', bonus_days: 0 }, R2: { referred_by: 'A', bonus_days: 0 } },
    ent: {}, et: {}, clock: 0, pay: {}, rew: [], coup: { NATAL10: { uses: 0 } }, due: false, sql: [] };
  const run = async (text, p = []) => {
    w.sql.push(text.replace(/\s+/g, ' ').trim());
    const t = text.replace(/\s+/g, ' ');
    const rows = (r) => ({ rows: r });
    if (/^(BEGIN|COMMIT|ROLLBACK)/.test(t)) return rows([]);
    if (/^INSERT INTO payments/.test(t)) { const x = w.pay[p[0]] ||= { account: p[1], granted: false, revoked: false }; x.status = p[5]; return rows([]); }
    if (/^UPDATE payments SET granted_at/.test(t)) { const x = w.pay[p[0]]; if (x && !x.granted) { x.granted = true; x.gat = ++w.clock; return rows([{ mp_payment_id: p[0] }]); } return rows([]); }
    if (/^UPDATE payments SET prev_tier/.test(t)) { Object.assign(w.pay[p[0]], { prev_tier: p[1], prev_period: p[2], prev_end: p[3] }); return rows([]); }
    if (/^UPDATE payments SET revoked_at/.test(t)) { const x = w.pay[p[0]]; if (x && x.granted && !x.revoked) { x.revoked = true;
      return rows([{ mp_payment_id: p[0], granted_at: x.gat, prev_tier: x.prev_tier, prev_period: x.prev_period, prev_end: x.prev_end }]); } return rows([]); }
    if (/^SELECT 1 FROM payments WHERE account_id = \$1 AND app_id = \$2 AND mp_payment_id <> \$3 AND granted_at IS NOT NULL AND revoked_at IS NULL AND granted_at >=/.test(t))
      return rows(Object.entries(w.pay).some(([id, x]) => x.account === p[0] && id !== p[2] && x.granted && !x.revoked && x.gat >= p[3]) ? [{}] : []);
    if (/^SELECT referred_by, bonus_days FROM accounts/.test(t)) return rows([w.acc[p[0]]]);
    if (/^SELECT period_end FROM entitlements/.test(t)) return rows(w.ent[p[0]] ? [{ period_end: w.ent[p[0]] }] : []);
    if (/^SELECT tier, period, period_end FROM entitlements/.test(t)) return rows(w.ent[p[0]] ? [{ ...w.et[p[0]], period_end: w.ent[p[0]] }] : []);
    if (/^UPDATE accounts SET bonus_days = 0/.test(t)) { w.acc[p[0]].bonus_days = 0; return rows([]); }
    if (/^INSERT INTO entitlements/.test(t)) { w.ent[p[0]] = p[4]; w.et[p[0]] = { tier: p[2], period: p[3] }; return rows([]); }
    if (/^UPDATE entitlements SET period_end/.test(t)) { w.ent[p[0]] = p[2]; return rows([]); }
    if (/^UPDATE entitlements SET tier/.test(t)) { w.ent[p[0]] = p[4]; w.et[p[0]] = { tier: p[2], period: p[3] }; return rows([]); }
    if (/^DELETE FROM entitlements/.test(t)) { delete w.ent[p[0]]; delete w.et[p[0]]; return rows([]); }
    if (/^UPDATE coupons SET uses/.test(t)) { w.coup[p[0]].uses++; return rows([]); }
    if (/^SELECT 1 FROM payments WHERE account_id/.test(t)) return rows(Object.entries(w.pay).some(([id, x]) => x.account === p[0] && x.granted && id !== p[2]) ? [{}] : []);
    if (/^SELECT COUNT\(\*\)::int AS n FROM referral_rewards/.test(t)) return rows([{ n: w.rew.filter((r) => r.referrer === p[0] && r.status !== 'revoked').length }]);
    if (/^INSERT INTO referral_rewards/.test(t)) { if (!w.rew.some((r) => r.referred === p[1])) w.rew.push({ referrer: p[0], referred: p[1], payment: p[2], days: p[3], status: 'pending' }); return rows([]); }
    if (/^UPDATE referral_rewards SET status = 'revoked' WHERE payment_id = \$1 AND status = 'pending'/.test(t)) {
      const r = w.rew.filter((x) => x.payment === p[0] && x.status === 'pending'); r.forEach((x) => (x.status = 'revoked')); return rows(r.map((x) => ({ referrer_id: x.referrer }))); }
    if (/^UPDATE referral_rewards SET status = 'revoked' WHERE payment_id = \$1 AND status = 'granted'/.test(t)) {
      const r = w.rew.filter((x) => x.payment === p[0] && x.status === 'granted'); r.forEach((x) => (x.status = 'revoked')); return rows(r.map((x) => ({ referrer_id: x.referrer, days: x.days }))); }
    if (/^SELECT id, days, payment_id FROM referral_rewards/.test(t)) return rows(w.due ? w.rew.map((x, i) => ({ ...x, id: i })).filter((x) => x.referrer === p[0] && x.status === 'pending').map((x) => ({ id: x.id, days: x.days, payment_id: x.payment })) : []);
    if (/^SELECT revoked_at FROM payments/.test(t)) return rows([{ revoked_at: w.pay[p[0]].revoked ? 'x' : null }]);
    if (/^UPDATE referral_rewards SET status = 'granted'/.test(t)) { w.rew[p[0]].status = 'granted'; return rows([]); }
    if (/^UPDATE referral_rewards SET status = 'revoked' WHERE id/.test(t)) { w.rew[p[0]].status = 'revoked'; return rows([]); }
    if (/^UPDATE accounts SET bonus_days = GREATEST/.test(t)) { w.acc[p[0]].bonus_days = Math.max(0, w.acc[p[0]].bonus_days + p[1]); return rows([]); }
    throw new Error('consulta não prevista no teste: ' + t.slice(0, 90));
  };
  const client = { query: run, release() {} };
  return { w, repo: makeRepo(async () => ({ query: run, connect: async () => client })) };
}
const pagar = (repo, id, accountId, extra = {}) => repo.recordPayment({ id, accountId, key: 'loja:500:semestral', tier: 500, periodo: 'semestral', meses: 6,
  amount: 224.1, status: 'approved', raw: {}, now: T0, ...extra });

test('primeira compra do indicado cria recompensa pendente; repetir o aviso não cria outra; cupom conta uso uma vez', async () => {
  const { w, repo } = mundo();
  assert.equal(await pagar(repo, 'p1', 'R', { couponCode: 'NATAL10' }), 'liberado');
  assert.equal(w.rew.length, 1);
  assert.deepEqual({ r: w.rew[0].referrer, d: w.rew[0].days, s: w.rew[0].status }, { r: 'A', d: 30, s: 'pending' });
  assert.equal(w.coup.NATAL10.uses, 1);
  assert.equal(await pagar(repo, 'p1', 'R', { couponCode: 'NATAL10' }), 'registrado');
  assert.equal(w.rew.length, 1); assert.equal(w.coup.NATAL10.uses, 1);
  await pagar(repo, 'p2', 'R');                                     // renovação do mesmo indicado: não gera nova recompensa
  assert.equal(w.rew.length, 1);
});

test('teto de recompensas por ano', async () => {
  const { w, repo } = mundo();
  const s = { ...SETTINGS_PADRAO, max_recompensas_ano: 1 };
  await pagar(repo, 'p1', 'R', { settings: s }); await pagar(repo, 'p2', 'R2', { settings: s });
  assert.equal(w.rew.length, 1);
});

test('bônus: sem plano ativo fica guardado e entra na próxima compra; com plano ativo soma direto', async () => {
  const { w, repo } = mundo();
  await pagar(repo, 'p1', 'R');
  assert.equal(await repo.releaseRewards('A', T0), 0, 'ainda dentro da espera');
  w.due = true;
  assert.equal(await repo.releaseRewards('A', T0), 1);
  assert.equal(w.acc.A.bonus_days, 30);
  await pagar(repo, 'pA', 'A');                                     // A compra: os 30 dias entram
  assert.equal(new Date(w.ent.A).getTime(), addMonths(T0, 6) + 30 * DAY);
  assert.equal(w.acc.A.bonus_days, 0);
  await pagar(repo, 'p3', 'R2'); w.rew[1].status = 'pending';
  assert.equal(await repo.releaseRewards('A', T0), 1);              // agora A tem plano ativo: soma direto
  assert.equal(new Date(w.ent.A).getTime(), addMonths(T0, 6) + 60 * DAY);
});

test('reembolso do indicado cancela a recompensa (pendente ou já liberada)', async () => {
  const { w, repo } = mundo();
  await pagar(repo, 'p1', 'R');
  assert.equal(await pagar(repo, 'p1', 'R', { status: 'refunded' }), 'revogado');
  assert.equal(w.rew[0].status, 'revoked');
  w.due = true; assert.equal(await repo.releaseRewards('A', T0), 0);

  const m = mundo();
  await pagar(m.repo, 'q1', 'R'); m.w.due = true; await m.repo.releaseRewards('A', T0);
  assert.equal(m.w.acc.A.bonus_days, 30);
  await pagar(m.repo, 'q1', 'R', { status: 'charged_back' });
  assert.equal(m.w.rew[0].status, 'revoked'); assert.equal(m.w.acc.A.bonus_days, 0, 'dias já dados são retirados');
});

test('recompensa cujo pagamento foi estornado nunca é liberada', async () => {
  const { w, repo } = mundo();
  await pagar(repo, 'p1', 'R'); w.pay.p1.revoked = true; w.due = true;
  assert.equal(await repo.releaseRewards('A', T0), 0);
  assert.equal(w.rew[0].status, 'revoked'); assert.equal(w.acc.A.bonus_days, 0);
});


// ---- correções de segurança: upgrade e reembolso ----
const comprar = (repo, id, acc, tier, periodo, meses, extra = {}) => repo.recordPayment({ id, accountId: acc, key: `loja:${tier}:${periodo}`,
  tier, periodo, meses, amount: 1, status: 'approved', raw: {}, now: T0, ...extra });

test('upgrade converte o tempo restante pelo valor/dia (não herda o tempo todo no nível maior)', async () => {
  const { w, repo } = mundo();
  await comprar(repo, 'u1', 'A', 100, 'anual', 12);                  // 239/12 por mês
  await comprar(repo, 'u2', 'A', 1000, 'anual', 12);                 // 559/12 por mês
  const rest = Math.floor((addMonths(T0, 12) - T0) * (239 / 559));
  assert.equal(new Date(w.ent.A).getTime(), addMonths(T0 + rest, 12));
  assert.equal(w.et.A.tier, 1000);
});

test('renovação no mesmo nível soma o tempo inteiro', async () => {
  const { w, repo } = mundo();
  await comprar(repo, 's1', 'A', 500, 'semestral', 6);
  await comprar(repo, 's2', 'A', 500, 'semestral', 6);
  assert.equal(new Date(w.ent.A).getTime(), addMonths(addMonths(T0, 6), 6));
});

test('reembolso do upgrade volta ao nível e à validade anteriores', async () => {
  const { w, repo } = mundo();
  await comprar(repo, 'r1', 'A', 100, 'semestral', 6);
  await comprar(repo, 'r2', 'A', 1000, 'anual', 12);
  assert.equal(await comprar(repo, 'r2', 'A', 1000, 'anual', 12, { status: 'refunded' }), 'revogado');
  assert.equal(w.et.A.tier, 100);
  assert.equal(new Date(w.ent.A).getTime(), addMonths(T0, 6));
});

test('reembolso da única compra remove o plano pago', async () => {
  const { w, repo } = mundo();
  await comprar(repo, 'x1', 'A', 1000, 'anual', 12);
  await comprar(repo, 'x1', 'A', 1000, 'anual', 12, { status: 'charged_back' });
  assert.equal(w.ent.A, undefined);
});
