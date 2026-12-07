import test from 'node:test';
import assert from 'node:assert/strict';
import * as H from '../netlify/lib/handlers.js';
import { makeRepo } from '../netlify/lib/repo.js';
import { cfg, DAY } from '../netlify/lib/plans.js';
import { req, bearer, sign, gzB64, dbMin, fakeRepo, SECRET, WH, T0 } from './helpers.js';

const env = { JWT_SECRET: SECRET, MP_ACCESS_TOKEN: 'TEST-token', MP_WEBHOOK_SECRET: WH, URL: 'https://loja.test' };
const sent = [];
const mkdeps = (repo, mp = {}) => ({ repo, mp, env, now: () => T0, sendEmail: async (m) => { sent.push(m); return true; } });
const body = async (r) => r.json();
const PW = 'SenhaForte123';
async function novaConta(repo, email = 'a@b.com') {
  const r = await H.register(req('POST', '/api/register', { body: { email, password: 'SenhaForte123', store_name: 'Loja X' } }), mkdeps(repo));
  const pend = await body(r);
  if (r.status !== 201) return { r, j: pend };
  await repo.confirmEmail(repo.st.accounts.find((a) => a.email === email.toLowerCase()).id);
  const l = await H.login(req('POST', '/api/login', { body: { email, password: PW } }), mkdeps(repo));
  return { r, j: await body(l), pend };
}
const pagar = (repo, tier, periodo) => repo.st.ent[repo.st.accounts[0].id] = { tier, period: periodo, period_end: new Date(T0 + 100 * DAY) };

test('cadastro: cria conta com teste grátis, recusa e-mail repetido e senha curta', async () => {
  const repo = fakeRepo();
  const { r, j } = await novaConta(repo);
  assert.equal(r.status, 201);
  assert.equal(j.plan.status, 'trial');
  assert.equal(j.plan.days_left, cfg.testeDias);
  assert.ok(j.token);
  assert.equal((await novaConta(repo)).r.status, 409);
  const curta = await H.register(req('POST', '/api/register', { body: { email: 'c@d.com', password: '123' } }), mkdeps(repo));
  assert.equal(curta.status, 400);
});

test('login: certo, errado e bloqueio por tentativas', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  const tenta = (senha) => H.login(req('POST', '/api/login', { body: { email: 'A@B.com', password: senha } }), mkdeps(repo));
  assert.equal((await tenta('SenhaForte123')).status, 200);
  for (let i = 0; i < 15; i++) assert.equal((await tenta('errada!!')).status, 401);
  assert.equal((await tenta('SenhaForte123')).status, 429, 'bloqueia o endereço depois de 15 falhas');
});

test('me: exige login válido', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  assert.equal((await H.me(req('GET', '/api/me'), mkdeps(repo))).status, 401);
  assert.equal((await H.me(req('GET', '/api/me', { headers: { authorization: 'Bearer lixo' } }), mkdeps(repo))).status, 401);
  const ok = await H.me(req('GET', '/api/me', { headers: bearer('acc-1') }), mkdeps(repo));
  assert.equal(ok.status, 200);
  assert.equal((await body(ok)).plan.status, 'trial');
});

test('checkout: o preço vem do servidor, mesmo que o app mande outro', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  let enviado;
  const mp = { createPreference: async (a) => { enviado = a.body; return { init_point: 'https://mp.test/pagar' }; } };
  const r = await H.checkout(req('POST', '/api/checkout', { headers: bearer('acc-1'), body: { tier: 500, period: 'semestral', price: 1, unit_price: 1 } }), mkdeps(repo, mp));
  assert.equal(r.status, 200);
  assert.equal(enviado.items[0].unit_price, cfg.precos[500].semestral);
  assert.equal(enviado.external_reference, 'order:ord-1');
  assert.equal(repo.st.orders[0].amount, cfg.precos[500].semestral);
  assert.equal(enviado.notification_url, 'https://loja.test/api/mp-webhook');
  const ruim = await H.checkout(req('POST', '/api/checkout', { headers: bearer('acc-1'), body: { tier: 7, period: 'semestral' } }), mkdeps(repo, mp));
  assert.equal(ruim.status, 400);
  const semLogin = await H.checkout(req('POST', '/api/checkout', { body: { tier: 500, period: 'semestral' } }), mkdeps(repo, mp));
  assert.equal(semLogin.status, 401);
});

function whReq(id, headers) {
  return req('POST', `/api/mp-webhook?data.id=${id}&type=payment`, { headers, body: { type: 'payment', data: { id } } });
}
const pgto = (over = {}) => ({ id: 777, status: 'approved', currency_id: 'BRL', transaction_amount: cfg.precos[500].semestral,
  external_reference: 'order:ord-1', ...over });
const pedido = (repo) => repo.st.orders.push({ accountId: 'acc-1', key: 'loja:500:semestral', list: cfg.precos[500].semestral, amount: cfg.precos[500].semestral });

test('webhook: libera o plano com pagamento aprovado e válido', async () => {
  const repo = fakeRepo(); await novaConta(repo); pedido(repo);
  const mp = { getPayment: async () => pgto() };
  const r = await H.webhook(whReq(777, sign(777)), mkdeps(repo, mp));
  assert.equal(r.status, 200);
  assert.equal(repo.st.lastPayment.tier, 500);
  assert.equal(repo.st.lastPayment.meses, 6);
  assert.equal(repo.st.lastPayment.accountId, 'acc-1');
});

test('webhook: recusa assinatura falsa e não consulta nada', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  let chamou = false;
  const mp = { getPayment: async () => { chamou = true; return pgto(); } };
  const r = await H.webhook(whReq(777, { 'x-signature': 'ts=1,v1=00', 'x-request-id': 'x' }), mkdeps(repo, mp));
  assert.equal(r.status, 401);
  assert.equal(chamou, false);
  assert.equal(repo.st.lastPayment, undefined);
});

test('webhook: valor diferente, moeda errada, referência antiga ou desconhecida não liberam', async () => {
  const repo = fakeRepo(); await novaConta(repo); pedido(repo);
  for (const over of [{ transaction_amount: 1 }, { currency_id: 'USD' }, { external_reference: 'acc-1|loja:500:semestral' },
    { external_reference: 'order:ord-99' }, { external_reference: 'lixo' }]) {
    const r = await H.webhook(whReq(777, sign(777)), mkdeps(repo, { getPayment: async () => pgto(over) }));
    assert.equal(r.status, 200);
    assert.equal(repo.st.lastPayment, undefined, JSON.stringify(over));
  }
});

test('webhook: pagamento pendente é registrado sem liberar; outros tipos são ignorados', async () => {
  const repo = fakeRepo(); await novaConta(repo); pedido(repo);
  await H.webhook(whReq(777, sign(777)), mkdeps(repo, { getPayment: async () => pgto({ status: 'pending' }) }));
  assert.equal(repo.st.lastPayment.status, 'pending');
  repo.st.lastPayment = undefined;
  const r = await H.webhook(req('POST', '/api/mp-webhook?data.id=5&type=merchant_order', { headers: sign(5), body: {} }), mkdeps(repo, { getPayment: async () => assert.fail('não deveria consultar') }));
  assert.equal((await body(r)).ignorado, true);
});

test('nuvem: teste e grátis não enviam; plano pago envia, restaura e controla versão', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  const push = (over = {}, hdr = bearer('acc-1')) => H.syncPush(req('POST', '/api/sync-push',
    { headers: hdr, body: { device_id: 'aparelho-0001', base_version: 0, enc: 'gzip', data: gzB64(dbMin({ p: { 1: { name: 'A' } } })), ...over } }), mkdeps(repo));
  assert.equal((await push()).status, 403, 'no teste não há nuvem');
  pagar(repo, 500, 'semestral');
  const a = await push(); assert.equal(a.status, 200); assert.equal((await body(a)).version, 1);
  const b = await push({ base_version: 1 }); assert.equal((await body(b)).version, 2);
  const c = await push({ base_version: 1 }); assert.equal(c.status, 409, 'versão velha é recusada');
  assert.equal((await body(c)).server_version, 2);
  const d = await push({ base_version: 1, force: true }); assert.equal(d.status, 200);
  const semAparelho = await H.syncPull(req('GET', '/api/sync-pull', { headers: bearer('acc-1') }), mkdeps(repo));
  assert.equal(semAparelho.status, 400, 'baixar exige o identificador do aparelho');
  const pull = await H.syncPull(req('GET', '/api/sync-pull?device_id=aparelho-0001', { headers: bearer('acc-1') }), mkdeps(repo));
  assert.equal(pull.status, 200);
  const raw = await H.syncPull(req('GET', '/api/sync-pull?raw=1&device_id=aparelho-0001', { headers: bearer('acc-1') }), mkdeps(repo));
  const j = await body(raw);
  assert.equal(JSON.parse(Buffer.from(j.data, 'base64').toString()).p[1].name, 'A');
});

test('nuvem: recusa dados acima do limite, corrompidos, aparelho extra e outros apps', async () => {
  const repo = fakeRepo(); await novaConta(repo); pagar(repo, 100, 'semestral');
  const mk = (data, dev = 'aparelho-0001') => H.syncPush(req('POST', '/api/sync-push', { headers: bearer('acc-1'), body: { device_id: dev, base_version: 0, enc: 'gzip', data } }), mkdeps(repo));
  const muitos = Object.fromEntries(Array.from({ length: 101 }, (_, i) => ['c' + i, {}]));
  const r = await mk(gzB64(dbMin({ p: muitos })));
  assert.equal(r.status, 422);
  assert.equal((await body(r)).violations[0].k, 'p');
  assert.equal((await mk('naoebase64!!')).status, 400);
  assert.equal((await mk(gzB64({ qualquer: 1 }))).status, 400);
  assert.equal((await mk(gzB64(dbMin()))).status, 200);
  assert.equal((await mk(gzB64(dbMin()), 'aparelho-0002')).status, 403, 'plano 100 permite 1 aparelho');
});

test('SQL de pagamento: libera uma vez e reembolso desfaz a compra', async () => {
  const log = [];
  let entEnd = null, granted = false, revoked = false;
  const run = async (text, p) => {
    log.push({ text, p });
    if (/UPDATE payments SET granted_at/.test(text)) { const ok = !granted; granted = true; return { rows: ok ? [{ mp_payment_id: p[0] }] : [] }; }
    if (/UPDATE payments SET revoked_at/.test(text)) { const ok = granted && !revoked; revoked = true; return { rows: ok ? [{ mp_payment_id: p[0] }] : [] }; }
    if (/period_end FROM entitlements/.test(text)) return { rows: entEnd ? [{ tier: 500, period: 'semestral', period_end: entEnd }] : [] };
    if (/INSERT INTO entitlements/.test(text)) { entEnd = p[4]; return { rows: [] }; }
    if (/DELETE FROM entitlements/.test(text)) { entEnd = null; return { rows: [] }; }
    if (/UPDATE entitlements SET period_end/.test(text)) { entEnd = p[2]; return { rows: [] }; }
    return { rows: [] };
  };
  const client = { query: run, release() {} };
  const repo = makeRepo(async () => ({ query: run, connect: async () => client }));
  const base = { id: 1, accountId: 'acc-1', key: 'loja:500:semestral', tier: 500, periodo: 'semestral', meses: 6, amount: 249, raw: {}, now: T0 };

  assert.equal(await repo.recordPayment({ ...base, status: 'approved' }), 'liberado');
  assert.equal(entEnd.toISOString().slice(0, 10), '2027-06-04');
  assert.equal(await repo.recordPayment({ ...base, status: 'approved' }), 'registrado', 'repetição não soma de novo');
  assert.equal(entEnd.toISOString().slice(0, 10), '2027-06-04');
  assert.equal(await repo.recordPayment({ ...base, status: 'refunded' }), 'revogado');
  assert.equal(entEnd, null, 'reembolso da única compra remove o plano pago');
  assert.equal(log[0].text, 'BEGIN');
  assert.ok(log.some((l) => l.text === 'COMMIT'));
});

// ----------------------------------------------------------------- cupons e indicação
const cupom = (over = {}) => ({ code: 'NATAL10', percent: 10, valid_until: '2027-12-31', max_uses: 50, uses: 0, first_purchase_only: true, tiers: null, active: true, ...over });
const cot = (repo, coupon, hdr = bearer('acc-1')) => H.quote(req('POST', '/api/quote', { headers: hdr, body: { coupon } }), mkdeps(repo));
const item = (j, tier, per) => j.items.find((x) => x.tier === tier && x.period === per);

test('cotação: sem cupom mostra preço de tabela; com cupom válido aplica o percentual', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.coupons.NATAL10 = cupom();
  const a = await body(await cot(repo, '')); assert.equal(item(a, 500, 'semestral').final, cfg.precos[500].semestral);
  const r = await cot(repo, 'natal10'); assert.equal(r.status, 200);
  const j = await body(r);
  assert.equal(item(j, 500, 'semestral').final, 224.1);
  assert.equal(item(j, 500, 'semestral').source, 'coupon');
  assert.equal(j.coupon, 'NATAL10');
});

test('cupom recusado: inexistente, desligado, expirado, esgotado e só primeira compra', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  const casos = [
    ['NAOEXISTE', null, /inválido/], ['OFF', cupom({ code: 'OFF', active: false }), /inválido/],
    ['VELHO', cupom({ code: 'VELHO', valid_until: '2020-01-01' }), /expirou/],
    ['ACABOU', cupom({ code: 'ACABOU', max_uses: 5, uses: 5 }), /esgotou/]];
  for (const [code, row, re] of casos) {
    if (row) repo.st.coupons[code] = row;
    const r = await cot(repo, code);
    assert.equal(r.status, 422, code); assert.match((await body(r)).error, re, code);
  }
  repo.st.coupons.PRIMEIRA = cupom({ code: 'PRIMEIRA' }); repo.st.paid.add('acc-1');
  assert.match((await body(await cot(repo, 'PRIMEIRA'))).error, /primeira compra/);
  assert.equal((await cot(repo, 'texto com espaço!')).status, 422);
});

test('cupom que vale só para alguns planos: mostra desconto só neles', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.coupons.SO100 = cupom({ code: 'SO100', tiers: '100' });
  const j = await body(await cot(repo, 'SO100'));
  assert.ok(item(j, 100, 'anual').percent > 0);
  assert.equal(item(j, 500, 'anual').percent, 0);
});

test('preço mínimo: nenhum desconto leva abaixo do piso', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.coupons.METADE = cupom({ code: 'METADE', percent: 90 }); repo.st.settings.preco_minimo = 100;
  const j = await body(await cot(repo, 'METADE'));
  assert.equal(item(j, 100, 'semestral').final, 100);           // 90% daria R$ 14,90, mas o piso é R$ 100
  assert.equal(item(j, 100, 'semestral').list, 149);
  repo.st.settings.preco_minimo = 500;                          // piso acima do preço de tabela: nunca aumenta o preço
  assert.equal(item(await body(await cot(repo, 'METADE')), 100, 'semestral').final, 149);
});

test('indicado ganha desconto na primeira compra; vale o maior entre cupom e indicação', async () => {
  const repo = fakeRepo();
  const dono = await novaConta(repo, 'dono@x.com');
  repo.st.accounts[0].ref_code = 'ABCD2345';
  const r = await H.register(req('POST', '/api/register', { body: { email: 'novo@x.com', password: 'SenhaForte123', ref: 'abcd2345' } }), mkdeps(repo));
  assert.equal(r.status, 201);
  repo.st.accounts[1].email_confirmed = true;
  assert.equal(repo.st.accounts[1].referred_by, 'acc-1');
  const j1 = await body(await cot(repo, '', bearer('acc-2')));
  assert.equal(item(j1, 500, 'semestral').percent, 10); assert.equal(item(j1, 500, 'semestral').source, 'referral');
  repo.st.coupons.GRANDE = cupom({ code: 'GRANDE', percent: 30 });
  const j2 = await body(await cot(repo, 'GRANDE', bearer('acc-2')));
  assert.equal(item(j2, 500, 'semestral').percent, 30); assert.equal(item(j2, 500, 'semestral').source, 'coupon');
  repo.st.paid.add('acc-2');
  assert.equal(item(await body(await cot(repo, '', bearer('acc-2'))), 500, 'semestral').percent, 0, 'depois da primeira compra não há mais desconto de indicação');
});

test('indicação: não vale indicar a si mesmo nem código inventado', async () => {
  const repo = fakeRepo(); await novaConta(repo, 'eu@x.com'); repo.st.accounts[0].ref_code = 'MEUCOD99';
  await H.register(req('POST', '/api/register', { body: { email: 'eu@x.com', password: 'SenhaForte123', ref: 'MEUCOD99' } }), mkdeps(repo));
  await H.register(req('POST', '/api/register', { body: { email: 'b@x.com', password: 'SenhaForte123', ref: 'INVENTADO1' } }), mkdeps(repo));
  assert.equal(repo.st.accounts[1].referred_by, null);
});

test('checkout com cupom: cobra o valor com desconto e grava o pedido; o webhook confere o pedido', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.coupons.NATAL10 = cupom();
  let enviado;
  const mp = { createPreference: async (a) => { enviado = a.body; return { init_point: 'https://mp.test/x' }; },
    getPayment: async () => ({ id: 900, status: 'approved', currency_id: 'BRL', transaction_amount: 224.1, external_reference: 'order:ord-1' }) };
  const r = await H.checkout(req('POST', '/api/checkout', { headers: bearer('acc-1'), body: { tier: 500, period: 'semestral', coupon: 'natal10', price: 1 } }), mkdeps(repo, mp));
  assert.equal(r.status, 200);
  assert.equal(enviado.items[0].unit_price, 224.1);
  assert.deepEqual({ ...repo.st.orders[0] }, { accountId: 'acc-1', key: 'loja:500:semestral', list: 249, amount: 224.1, couponCode: 'NATAL10', source: 'coupon', firstDiscount: true });
  const w = await H.webhook(whReq(900, sign(900)), mkdeps(repo, mp));
  assert.equal(w.status, 200);
  assert.equal(repo.st.lastPayment.couponCode, 'NATAL10');
  assert.equal(repo.st.lastPayment.amount, 224.1);
});

test('webhook: pagar menos que o pedido (ou o preço de tabela em pedido com desconto) não libera', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.orders.push({ accountId: 'acc-1', key: 'loja:500:semestral', list: 249, amount: 224.1, couponCode: 'NATAL10' });
  for (const valor of [100, 249]) {
    const r = await H.webhook(whReq(901, sign(901)), mkdeps(repo, { getPayment: async () => ({ id: 901, status: 'approved', currency_id: 'BRL', transaction_amount: valor, external_reference: 'order:ord-1' }) }));
    assert.equal(r.status, 200); assert.equal(repo.st.lastPayment, undefined, 'valor ' + valor);
  }
  const ruim = await H.webhook(whReq(902, sign(902)), mkdeps(repo, { getPayment: async () => ({ id: 902, status: 'approved', currency_id: 'BRL', transaction_amount: 224.1, external_reference: 'order:ord-99' }) }));
  assert.equal(repo.st.lastPayment, undefined);
});

test('tentativas de cupom são limitadas', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  let ultimo;
  for (let i = 0; i < 22; i++) ultimo = await cot(repo, 'CHUTE' + i);
  assert.equal(ultimo.status, 429);
});

test('me devolve o código de indicação e as regras', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  const j = await body(await H.me(req('GET', '/api/me', { headers: bearer('acc-1') }), mkdeps(repo)));
  assert.match(j.referral.code, /^REF/);
  assert.equal(j.referral.rules.bonus_dias, 30);
});

test('conta suspensa: login e uso recusados com código suspended', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.accounts[0].suspended = true;
  const m = await H.me(req('GET', '/api/me', { headers: bearer('acc-1') }), mkdeps(repo));
  assert.equal(m.status, 403); assert.equal((await body(m)).code, 'suspended');
  const p = await H.syncPull(req('GET', '/api/sync-pull?device_id=aparelho-0001', { headers: bearer('acc-1') }), mkdeps(repo));
  assert.equal(p.status, 403);
});

test('limite de aparelhos: verificação periódica recusa aparelho a mais', async () => {
  const repo = fakeRepo(); await novaConta(repo); pagar(repo, 100, 'semestral');
  const me = (dev) => H.me(req('GET', '/api/me?device_id=' + dev, { headers: bearer('acc-1') }), mkdeps(repo));
  assert.equal((await me('aparelho-0001')).status, 200);
  const r = await me('aparelho-0002');
  assert.equal(r.status, 403); assert.equal((await body(r)).code, 'device_limit');
  assert.equal((await me('aparelho-0001')).status, 200, 'o aparelho já autorizado continua');
});

test('login: bloqueio é por endereço, não por e-mail', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  const tenta = (ip) => H.login(req('POST', '/api/login', { headers: { 'x-nf-client-connection-ip': ip }, body: { email: 'a@b.com', password: 'errada!!' } }), mkdeps(repo));
  for (let i = 0; i < 15; i++) await tenta('1.1.1.1');
  assert.equal((await tenta('1.1.1.1')).status, 429);
  assert.equal((await tenta('2.2.2.2')).status, 401, 'outro endereço ainda pode tentar');
});

test('desconto de primeira compra: não abre dois pagamentos com desconto ao mesmo tempo', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  repo.st.coupons.NATAL10 = cupom();
  const mp = { createPreference: async () => ({ init_point: 'https://mp.test/x' }) };
  const co = (coupon) => H.checkout(req('POST', '/api/checkout', { headers: bearer('acc-1'), body: { tier: 500, period: 'semestral', coupon } }), mkdeps(repo, mp));
  assert.equal((await co('NATAL10')).status, 200);
  assert.equal((await co('NATAL10')).status, 409);
  assert.equal((await co('')).status, 200, 'sem desconto pode pagar normalmente');
});

test('esqueci a senha: responde 200 mesmo com e-mail inexistente', async () => {
  const repo = fakeRepo();
  const r = await H.forgotPassword(req('POST', '/api/forgot-password', { body: { email: 'ninguem@x.com' } }), mkdeps(repo));
  assert.equal(r.status, 200);
  assert.deepEqual(await body(r), { ok: true });
  assert.equal(repo.st.emailTokens.length, 0);
});

test('redefinir senha: código inválido retorna 400', async () => {
  const repo = fakeRepo(); await novaConta(repo);
  const r = await H.resetPassword(req('POST', '/api/reset-password', { body: { token: '00000000-0000-0000-0000-000000000000', password: 'NovaSenha123' } }), mkdeps(repo));
  assert.equal(r.status, 400);
});

test('confirmar e-mail: link válido do cadastro retorna 200 e confirma a conta', async () => {
  const repo = fakeRepo(); sent.length = 0; await novaConta(repo);
  const link = /href="([^"]+)"/.exec(sent.at(-1).html)[1];
  const r = await H.confirmEmail(req('GET', new URL(link).pathname + new URL(link).search), mkdeps(repo));
  assert.equal(r.status, 200);
  assert.equal(repo.st.accounts[0].email_confirmed, true);
});
