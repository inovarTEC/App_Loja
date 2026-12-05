// Toda a lógica das rotas /api/*. Cada função recebe (req, deps) para poder ser testada sem internet nem banco.
import { gzipSync, gunzipSync } from 'node:zlib';
import { randomUUID } from 'node:crypto';
import { json, readJson, clientIp, bearer } from './http.js';
import { hashPassword, verifyPassword, signToken, verifyToken } from './security.js';
import { cfg, DAY, planKey, parsePlanKey, precoDe, computeStatus, cloudAllowed, planLimits, maxDevices,
  canRestore, publicPlan, checkLimits } from './plans.js';
import { verifySignature } from './mp.js';
import { normalizeCode, checkCoupon, applyDiscount } from './pricing.js';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;
const fail = (status, error, extra) => json(status, { error, ...extra });
const wrap = (fn) => async (req, d) => {
  try { return await fn(req, d); }
  catch (e) {
    if (e && e.status && e.status < 500) return fail(e.status, e.message, e.code ? { code: e.code } : undefined);
    console.error('erro interno:', e && e.message);
    return fail(500, 'Erro no servidor. Tente de novo em instantes.');
  }
};

async function planOf(repo, account, now) {
  const ent = await repo.getEntitlement(account.id);
  return computeStatus({ ent, trialEnd: account.trial_end, now });
}

async function auth(req, { repo, env, now }) {
  const body = verifyToken(bearer(req), env.JWT_SECRET, now());
  if (!body || !body.sub) throw Object.assign(new Error('Sessão inválida.'), { status: 401 });
  const account = await repo.findAccountById(body.sub);
  if (!account) throw Object.assign(new Error('Sessão inválida.'), { status: 401 });
  if (account.suspended) throw Object.assign(new Error(SUSPENSA), { status: 403, code: 'suspended' });
  return account;
}

const SUSPENSA = 'Conta suspensa. Fale com o suporte.';
const DEV = /^[A-Za-z0-9_-]{8,64}$/;

// Limite de aparelhos: só vale para planos com nuvem. Sem identificador (app antigo) não bloqueia aqui.
async function checkDevice(repo, acc, st, deviceId) {
  if (!cloudAllowed(st) || !DEV.test(deviceId)) return null;
  if (await repo.touchDevice(acc.id, deviceId, maxDevices(st))) return null;
  return fail(403, `Seu plano permite ${maxDevices(st)} aparelho(s) e o limite já foi atingido. Desconecte um aparelho ou mude de plano.`, { code: 'device_limit' });
}

// ------------------------------------------------------------- cadastro e login
export const register = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const { repo, env, now } = d;
  const b = await readJson(req);
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const store = String(b.store_name || '').trim().slice(0, 80);
  if (!EMAIL.test(email)) return fail(400, 'E-mail inválido.');
  if (password.length < 8 || password.length > 128) return fail(400, 'A senha precisa ter de 8 a 128 caracteres.');
  const ip = clientIp(req);
  if ((await repo.countAttempts('register', { ip, minutes: 60 })) >= 10) return fail(429, 'Muitas contas criadas deste local. Tente mais tarde.');
  const t = now();
  let referredBy = null;
  const refCode = String(b.ref || '').trim().toUpperCase().slice(0, 20);
  if (/^[A-Z0-9]{4,20}$/.test(refCode)) {
    const dono = await repo.findAccountByRefCode(refCode);
    if (dono && dono.email !== email) referredBy = dono.id;     // não vale indicar a si mesmo
  }
  const acc = await repo.createAccount({ email, hash: await hashPassword(password), store, trialEnd: t + cfg.testeDias * DAY, referredBy });
  await repo.addAttempt('register', email, ip, !!acc);
  if (!acc) return fail(409, 'Este e-mail já está cadastrado. Use "Entrar".');
  const token = signToken({ sub: acc.id }, env.JWT_SECRET, undefined, t);
  return json(201, { token, email: acc.email, store_name: acc.store_name, plan: publicPlan(await planOf(repo, acc, t), t) });
});

export const login = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const { repo, env, now } = d;
  const b = await readJson(req);
  const email = String(b.email || '').trim().toLowerCase();
  const password = String(b.password || '');
  const ip = clientIp(req);
  // Bloqueio só por IP: impede que qualquer pessoa bloqueie o login de um lojista errando a senha dele.
  if ((await repo.countAttempts('login', { ip, minutes: 15, onlyFailures: true })) >= 15) {
    return fail(429, 'Muitas tentativas deste endereço. Aguarde alguns minutos.');
  }
  const acc = EMAIL.test(email) ? await repo.findAccountByEmail(email) : null;
  const ok = !!acc && (await verifyPassword(password, acc.pass_hash));
  await repo.addAttempt('login', email, ip, ok);
  if (!ok) return fail(401, 'E-mail ou senha incorretos.');
  if (acc.suspended) return fail(403, SUSPENSA, { code: 'suspended' });
  const t = now();
  const st = await planOf(repo, acc, t);
  const bloqueio = await checkDevice(repo, acc, st, String(b.device_id || ''));
  if (bloqueio) return bloqueio;
  const token = signToken({ sub: acc.id }, env.JWT_SECRET, undefined, t);
  return json(200, { token, email: acc.email, store_name: acc.store_name, plan: publicPlan(st, t) });
});

export const me = wrap(async (req, d) => {
  if (req.method !== 'GET') return fail(405, 'Método não permitido.');
  const { repo, now } = d;
  const acc = await auth(req, d);
  const t = now();
  const st0 = await planOf(repo, acc, t);
  const bloqueio = await checkDevice(repo, acc, st0, new URL(req.url).searchParams.get('device_id') || '');
  if (bloqueio) return bloqueio;
  await repo.releaseRewards(acc.id, t);               // libera bônus de indicação cuja espera acabou
  const [st, meta, paidAt, code, stats, regras] = await Promise.all([
    planOf(repo, acc, t), repo.backupMeta(acc.id), repo.lastGrantedAt(acc.id), repo.ensureRefCode(acc.id),
    repo.referralStats(acc.id), repo.getSettings()]);
  const suspended = false;                              // conta suspensa já foi barrada em auth() com 403
  return json(200, {
    email: acc.email, store_name: acc.store_name, plan: publicPlan(st, t), paid_at: paidAt, suspended,
    referral: { code, ...stats, rules: { bonus_dias: regras.bonus_dias, desconto_percent: regras.desconto_indicado_percent, espera_dias: regras.espera_dias } },
    backup: meta ? { version: meta.version, bytes: meta.bytes, updated_at: +new Date(meta.updated_at) } : null,
  });
});

// ------------------------------------------------------------- pagamento
function siteUrl(env) {
  const u = String(env.SITE_URL || env.URL || '').replace(/\/+$/, '');
  return /^https?:\/\//.test(u) ? u : '';
}

// Calcula o preço de um plano para esta conta: cupom OU indicação (o maior), nunca abaixo do preço mínimo.
async function precoFinal(d, acc, tier, periodo, couponCode, ctx) {
  const list = precoDe(tier, periodo);
  if (!list) return { erro: 'Plano inválido.' };
  let couponPercent = 0, erroCupom = '';
  if (couponCode) {
    const c = checkCoupon(ctx.row, { tier, firstPurchase: ctx.primeira, now: d.now() });
    if (c.error) erroCupom = c.error; else couponPercent = c.percent;
  }
  const r = applyDiscount({ list, couponPercent, referralPercent: ctx.indicacao, floor: ctx.settings.preco_minimo });
  return { ...r, erroCupom, code: r.source === 'coupon' ? couponCode : '' };
}
async function contexto(d, acc, couponRaw) {
  const { repo } = d;
  const settings = await repo.getSettings();
  const primeira = !(await repo.hasPaid(acc.id));
  const indicacao = acc.referred_by && primeira ? settings.desconto_indicado_percent : 0;
  const code = normalizeCode(couponRaw);
  let row = null;
  if (String(couponRaw || '').trim()) {
    if (!code) return { erro: fail(422, 'Cupom inválido.') };
    if ((await repo.countAttempts('coupon', { ip: d.ip, minutes: 15, onlyFailures: true })) >= 20) {
      return { erro: fail(429, 'Muitas tentativas de cupom. Aguarde alguns minutos.') };
    }
    row = await repo.getCoupon(code);
    await repo.addAttempt('coupon', acc.email, d.ip, !!(row && row.active));
  }
  return { settings, primeira, indicacao, code, row };
}

// Mostra todos os preços (com o desconto que valer) para a tela do app.
export const quote = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const acc = await auth(req, d);
  const b = await readJson(req);
  d.ip = clientIp(req);
  const ctx = await contexto(d, acc, b.coupon);
  if (ctx.erro) return ctx.erro;
  const items = [];
  let erroCupom = '', algumOk = false;
  for (const tier of Object.keys(cfg.niveis)) {
    for (const periodo of Object.keys(cfg.periodos)) {
      const r = await precoFinal(d, acc, Number(tier), periodo, ctx.code, ctx);
      if (r.erroCupom) erroCupom = r.erroCupom; else if (ctx.code) algumOk = true;
      items.push({ tier: Number(tier), period: periodo, list: r.list, final: r.final, percent: r.percent, source: r.source });
    }
  }
  if (ctx.code && !algumOk) return fail(422, erroCupom || 'Cupom inválido.');
  if (String(b.coupon || '').trim() && !ctx.code) return fail(422, 'Cupom inválido.');
  return json(200, { items, coupon: ctx.code || null, referral_percent: ctx.indicacao });
});

export const checkout = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const { repo, mp, env } = d;
  const acc = await auth(req, d);
  const b = await readJson(req);
  d.ip = clientIp(req);
  const tier = Number(b.tier), periodo = String(b.period || '');       // o app só diz QUAL plano; o preço é do servidor
  if (!cfg.niveis[tier] || !cfg.periodos[periodo]) return fail(400, 'Plano inválido.');
  const site = siteUrl(env);
  if (!env.MP_ACCESS_TOKEN || !site) return fail(500, 'Pagamento ainda não configurado.');
  const ctx = await contexto(d, acc, b.coupon);
  if (ctx.erro) return ctx.erro;
  const r = await precoFinal(d, acc, tier, periodo, ctx.code, ctx);
  if (!r.list) return fail(400, 'Plano inválido.');
  if (ctx.code && r.erroCupom) return fail(422, r.erroCupom);
  const key = planKey(tier, periodo);
  // Desconto de primeira compra: só um pedido em aberto por vez, para não pagar 2 planos com o mesmo desconto.
  const firstDiscount = r.source === 'referral' || (r.source === 'coupon' && !!(ctx.row && ctx.row.first_purchase_only));
  if (firstDiscount && (await repo.recentFirstOrder(acc.id, 30))) {
    return fail(409, 'Você já abriu um pagamento com desconto de primeira compra. Conclua esse pagamento ou aguarde 30 minutos para gerar outro.');
  }
  const orderId = await repo.createOrder({ accountId: acc.id, key, list: r.list, amount: r.final, couponCode: r.code, source: r.source, firstDiscount });
  const pref = await mp.createPreference({
    token: env.MP_ACCESS_TOKEN,
    idem: randomUUID(),
    body: {
      items: [{ id: key, title: `${cfg.nome} - ${cfg.periodos[periodo].rotulo} (até ${tier} produtos)`, quantity: 1,
        currency_id: 'BRL', unit_price: r.final }],
      external_reference: `order:${orderId}`,
      notification_url: `${site}/api/mp-webhook`,
      back_urls: { success: `${site}/?pagamento=ok`, pending: `${site}/?pagamento=pendente`, failure: `${site}/?pagamento=falhou` },
      auto_return: 'approved',
      payer: { email: acc.email },
    },
  });
  if (!pref || !pref.init_point) return fail(502, 'O Mercado Pago não respondeu. Tente de novo.');
  return json(200, { init_point: pref.init_point, amount: r.final });
});

// O Mercado Pago avisa aqui. Não confiamos no aviso: validamos a assinatura E consultamos o pagamento na API.
export const webhook = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const { repo, mp, env, now } = d;
  if (!env.MP_ACCESS_TOKEN || !env.MP_WEBHOOK_SECRET) return fail(500, 'Webhook não configurado.');
  const url = new URL(req.url);
  let body = {};
  try { body = JSON.parse((await req.text()) || '{}'); } catch {}
  const type = url.searchParams.get('type') || url.searchParams.get('topic') || body.type || body.topic;
  const dataId = url.searchParams.get('data.id') || url.searchParams.get('id') || (body.data && body.data.id);
  const okSig = verifySignature({
    xSignature: req.headers.get('x-signature'), xRequestId: req.headers.get('x-request-id'), dataId, secret: env.MP_WEBHOOK_SECRET,
  });
  if (!okSig) return fail(401, 'Assinatura inválida.');
  if (type !== 'payment' || !dataId) return json(200, { ignorado: true });

  const pay = await mp.getPayment({ token: env.MP_ACCESS_TOKEN, id: dataId });
  if (!pay) return json(200, { ignorado: 'pagamento não encontrado' });

  // O pedido (criado no checkout) guarda o valor esperado, já com desconto.
  const ref = String(pay.external_reference || '');
  let accountId, key, expected, couponCode = null;
  if (ref.startsWith('order:')) {
    const order = await repo.getOrder(ref.slice(6));
    if (!order) return json(200, { ignorado: 'pedido desconhecido' });
    accountId = order.account_id; key = order.plan_key; expected = Number(order.amount); couponCode = order.coupon_code || null;
  } else {
    // Formato legado "conta|plano" não tem verificação de valor — ignorar.
    return json(200, { ignorado: 'formato de referência antigo não suportado' });
  }
  const plan = parsePlanKey(key);
  if (!accountId || !plan || !expected) return json(200, { ignorado: 'referência desconhecida' });
  if (!(await repo.findAccountById(accountId))) return json(200, { ignorado: 'conta desconhecida' });

  // Só libera se valor e moeda baterem com o que foi cobrado no pedido.
  const pago = Number(pay.transaction_amount);
  const status = String(pay.status || '');
  if (status === 'approved' && (pay.currency_id !== 'BRL' || Math.abs(pago - expected) > 0.009)) {
    console.error('pagamento com valor diferente do pedido', pay.id, pago, expected);
    return json(200, { ignorado: 'valor diferente do pedido' });
  }
  const r = await repo.recordPayment({
    id: pay.id, accountId, key, tier: plan.tier, periodo: plan.periodo, meses: cfg.periodos[plan.periodo].meses,
    amount: pago, status, raw: { status: pay.status, status_detail: pay.status_detail, amount: pago, date_approved: pay.date_approved },
    couponCode, settings: await repo.getSettings(), now: now(),
  });
  return json(200, { ok: true, resultado: r });
});

// ------------------------------------------------------------- nuvem
const MAX_JSON = 16 * 1024 * 1024;

export const syncPush = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const { repo, now } = d;
  const acc = await auth(req, d);
  const b = await readJson(req, 5_000_000);
  const deviceId = String(b.device_id || '');
  if (!DEV.test(deviceId)) return fail(400, 'Aparelho inválido.');
  if ((b.enc !== 'gzip' && b.enc !== 'raw') || typeof b.data !== 'string') return fail(400, 'Dados inválidos.');
  const st = await planOf(repo, acc, now());
  if (!cloudAllowed(st)) return fail(403, 'Seu plano atual não inclui a nuvem. Assine em Gestão > Plano.');

  let text;
  try {
    const raw = Buffer.from(b.data, 'base64');
    text = b.enc === 'gzip' ? gunzipSync(raw, { maxOutputLength: MAX_JSON }).toString('utf8') : raw.toString('utf8');
  } catch { return fail(400, 'Dados corrompidos.'); }
  if (text.length > MAX_JSON) return fail(413, 'Backup grande demais.');
  let data;
  try { data = JSON.parse(text); } catch { return fail(400, 'Dados corrompidos.'); }
  if (!data || typeof data !== 'object' || !data.p || !Array.isArray(data.m)) return fail(400, 'Os dados não parecem ser deste aplicativo.');

  const bad = checkLimits(data, planLimits(st));
  if (bad.length) return fail(422, 'Seus dados passam dos limites do plano. Reduza os cadastros ou mude de plano.', { violations: bad });

  if (!(await repo.touchDevice(acc.id, deviceId, maxDevices(st)))) {
    return fail(403, `Seu plano permite ${maxDevices(st)} aparelho(s). Este aparelho passaria do limite.`);
  }
  const gz = b.enc === 'gzip' ? Buffer.from(b.data, 'base64') : gzipSync(Buffer.from(text));
  const r = await repo.backupPut({ accountId: acc.id, baseVersion: Number(b.base_version) || 0, force: b.force === true,
    data: gz, bytes: gz.length, deviceId });
  if (!r.ok) return fail(409, 'Outro aparelho enviou dados mais novos.', { server_version: r.serverVersion });
  return json(200, { version: r.version, bytes: gz.length });
});

export const syncPull = wrap(async (req, d) => {
  if (req.method !== 'GET') return fail(405, 'Método não permitido.');
  const { repo, now } = d;
  const acc = await auth(req, d);
  const st = await planOf(repo, acc, now());
  if (!canRestore(st, now())) return fail(403, 'O backup desta conta não está mais disponível. Assine um plano para recuperar.');
  const bk = await repo.backupGet(acc.id);
  if (!bk) return fail(404, 'Ainda não há backup na nuvem.');
  const deviceId = new URL(req.url).searchParams.get('device_id') || '';
  if (cloudAllowed(st) && !DEV.test(deviceId)) return fail(400, 'Informe o identificador do aparelho.');
  if (DEV.test(deviceId) && !(await repo.touchDevice(acc.id, deviceId, maxDevices(st)))) {
    return fail(403, `Seu plano permite ${maxDevices(st)} aparelho(s).`);
  }
  const gz = Buffer.from(bk.data);
  if (new URL(req.url).searchParams.get('raw') === '1') {
    return json(200, { version: bk.version, enc: 'raw', data: gunzipSync(gz).toString('base64') });
  }
  return json(200, { version: bk.version, enc: 'gzip', data: gz.toString('base64') });
});
