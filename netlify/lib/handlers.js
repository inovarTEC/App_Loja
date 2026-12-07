// Toda a lógica das rotas /api/*. Cada função recebe (req, deps) para poder ser testada sem internet nem banco.
import { gzipSync, gunzipSync } from 'node:zlib';
import { randomUUID, createHash } from 'node:crypto';
import { json, readJson, clientIp, bearer } from './http.js';
import { hashPassword, verifyPassword, signToken, verifyToken } from './security.js';
import { cfg, DAY, planKey, parsePlanKey, precoDe, computeStatus, cloudAllowed, planLimits, maxDevices,
  canRestore, publicPlan, checkLimits } from './plans.js';
import { verifySignature } from './mp.js';
import { normalizeCode, checkCoupon, applyDiscount } from './pricing.js';
import { sendEmail, emailLayout, htmlPage, escHtml, addToBrevoList } from './email.js';

const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,255}\.[^\s@]{2,}$/;

// Domínios de e-mail temporário/descartável conhecidos
const BLOCKED_DOMAINS = new Set([
  'mailinator.com','guerrillamail.com','guerrillamail.net','guerrillamail.org','guerrillamail.de',
  'sharklasers.com','guerrillamailblock.com','grr.la','guerrillamail.info','spam4.me',
  'trashmail.com','trashmail.me','trashmail.net','trashmail.org','trashmail.at','trashmail.io',
  'yopmail.com','yopmail.fr','cool.fr.nf','jetable.fr.nf','nospam.ze.tc','nomail.xl.cx',
  'mega.zik.dj','speed.1s.fr','courriel.fr.nf','moncourrier.fr.nf','monemail.fr.nf',
  'monmail.fr.nf','dispostable.com','spamgourmet.com','spamgourmet.net','spamgourmet.org',
  'tempmail.com','tempmail.net','tempmail.org','temp-mail.org','temp-mail.io','temp-mail.ru',
  'fakeinbox.com','mailnesia.com','mailnull.com','spamevader.com','throwam.com',
  'throwam.net','maildrop.cc','discard.email','spamfree24.org','spamfree24.de',
  'spamfree24.eu','spamfree24.info','spamfree24.net','spamfree24.org','spam.la',
  'spamoff.de','wegwerfmail.de','wegwerfmail.net','wegwerfmail.org','10minutemail.com',
  '10minutemail.net','10minutemail.org','10minutemail.de','10minutemail.co.uk',
  'minutemail.com','minutemail.de','2prong.com','3d-painting.com','4warding.com',
  'filzmail.com','anonaddy.com','spamgrap.com','nwldx.com','sogetthis.com',
  'objectmail.com','odaymail.com','oneoffemail.com','onetimeemail.com','laste.ml',
  'getairmail.com','gishpuppy.com','trbvm.com','spamherelots.com','my10minutemail.com',
  'throwam.com','crazymailing.com','moakt.com','mailnew.com','nospamfor.us',
  'emailondeck.com','throwam.net','spamevader.com','spam.su',
]);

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

const NAO_CONFIRMADO = 'Confirme seu e-mail para acessar. Enviamos um link para sua caixa de entrada (veja também o spam).';
async function auth(req, { repo, env, now }) {
  const body = verifyToken(bearer(req), env.JWT_SECRET, now());
  if (!body || !body.sub) throw Object.assign(new Error('Sessão inválida.'), { status: 401 });
  const account = await repo.findAccountById(body.sub);
  if (!account) throw Object.assign(new Error('Sessão inválida.'), { status: 401 });
  if (account.suspended) throw Object.assign(new Error(SUSPENSA), { status: 403, code: 'suspended' });
  if (account.email_confirmed === false) throw Object.assign(new Error(NAO_CONFIRMADO), { status: 403, code: 'unconfirmed' });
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
  const _dom = email.split('@')[1]; if (BLOCKED_DOMAINS.has(_dom)) return fail(400, 'Use um e-mail permanente. E-mails temporários/descartáveis não são aceitos.');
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
  await sendConfirm(d, acc, t);                          // não bloqueia: falha no e-mail não impede o cadastro
  try { await (d.addToBrevoList || addToBrevoList)({ email: acc.email, nome: store }, env); } catch (e) {}
  // Sem token: o acesso só é liberado depois de confirmar o e-mail e entrar.
  return json(201, { pending: true, email: acc.email, message: 'Conta criada! Abra o e-mail que enviamos para ' + acc.email + ', toque em "Confirmar e-mail" e depois entre no app.' });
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
  if (acc.email_confirmed === false) {
    // Reenvia o link (no máximo 5 por hora por endereço) e não libera o acesso.
    if ((await repo.countAttempts('confirm_resend', { ip, minutes: 60 })) < 5) {
      await repo.addAttempt('confirm_resend', email, ip, true);
      await sendConfirm(d, acc, now());
    }
    return fail(403, NAO_CONFIRMADO, { code: 'unconfirmed' });
  }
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

// ------------------------------------------------------------- e-mail: confirmação e senha
const HOUR = 3_600_000;
const sha = (s) => createHash('sha256').update(String(s)).digest('hex');   // no banco fica só o hash do código
const TOKEN = /^[0-9a-f-]{36}$/i;
const mail = (d, msg) => (d.sendEmail || sendEmail)(msg, d.env);

async function sendConfirm(d, acc, t) {
  try {
    const site = siteUrl(d.env);
    if (!site) return;
    const code = randomUUID();
    await d.repo.createEmailToken(acc.id, 'confirm', sha(code), t + 24 * HOUR);
    const link = `${site}/api/confirm-email?token=${code}`;
    await mail(d, { to: acc.email, subject: `Confirme seu e-mail - ${cfg.nome}`,
      html: emailLayout('Confirme seu e-mail', `Sua conta no ${cfg.nome} foi criada. Toque no botão para confirmar seu e-mail (vale por 24 horas).`, link, 'Confirmar e-mail') });
  } catch (e) { console.error('confirmação de e-mail não enviada:', e && e.message); }
}

// Busca um código válido (existe, não usado, não vencido).
async function tokenValido(d, raw, kind) {
  const code = String(raw || '').trim();
  if (!TOKEN.test(code)) return null;
  const row = await d.repo.findEmailToken(sha(code), kind);
  if (!row || row.used || +new Date(row.expires_at) < d.now()) return null;
  return row;
}

export const confirmEmail = wrap(async (req, d) => {
  if (req.method !== 'GET') return fail(405, 'Método não permitido.');
  const row = await tokenValido(d, new URL(req.url).searchParams.get('token'), 'confirm');
  if (!row || !(await d.repo.useEmailToken(row.id))) {
    return htmlPage(400, 'Link inválido ou vencido', '<p>Este link de confirmação não vale mais. Entre no app e peça um novo, se precisar.</p>');
  }
  await d.repo.confirmEmail(row.account_id);
  await d.repo.clearEmailTokens(row.account_id, 'confirm');
  return htmlPage(200, 'E-mail confirmado!', '<p>Tudo certo. Volte ao app e toque em <b>Entrar</b> com seu e-mail e senha.</p>');
});

export const forgotPassword = wrap(async (req, d) => {
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const { repo, now } = d;
  const b = await readJson(req);
  const email = String(b.email || '').trim().toLowerCase();
  const ip = clientIp(req);
  if ((await repo.countAttempts('forgot', { ip, minutes: 60 })) >= 10) return fail(429, 'Muitos pedidos deste local. Tente mais tarde.');
  const acc = EMAIL.test(email) ? await repo.findAccountByEmail(email) : null;
  await repo.addAttempt('forgot', email, ip, !!acc);
  const site = siteUrl(d.env);
  if (acc && !acc.suspended && site) {
    try {
      await repo.clearEmailTokens(acc.id, 'reset');      // só o link mais recente vale
      const code = randomUUID();
      await repo.createEmailToken(acc.id, 'reset', sha(code), now() + HOUR);
      const link = `${site}/api/reset-password?token=${code}`;
      await mail(d, { to: acc.email, subject: `Redefinir senha - ${cfg.nome}`,
        html: emailLayout('Redefinir senha', 'Recebemos um pedido para trocar a senha da sua conta. O link vale por 1 hora.', link, 'Criar nova senha') });
    } catch (e) { console.error('e-mail de senha não enviado:', e && e.message); }
  }
  return json(200, { ok: true });                         // mesma resposta exista ou não a conta
});

// GET mostra o formulário (HTML sem JavaScript); POST aceita JSON (app) ou formulário (página).
export const resetPassword = wrap(async (req, d) => {
  const form = (token, msg) => `${msg ? `<p style="color:#b42318">${escHtml(msg)}</p>` : ''}<form method="post" action="/api/reset-password">
<input type="hidden" name="token" value="${escHtml(token)}"><label>Nova senha (8 a 128 caracteres)<br>
<input name="password" type="password" minlength="8" maxlength="128" required autocomplete="new-password" style="width:100%;padding:10px;margin:6px 0 12px"></label>
<button style="background:#0f766e;color:#fff;border:0;padding:12px 20px;border-radius:8px">Salvar nova senha</button></form>`;
  const invalido = '<p>Este link não vale mais. Peça um novo em "Esqueci minha senha" no app.</p>';
  if (req.method === 'GET') {
    const token = new URL(req.url).searchParams.get('token') || '';
    if (!(await tokenValido(d, token, 'reset'))) return htmlPage(400, 'Link inválido ou vencido', invalido);
    return htmlPage(200, 'Criar nova senha', form(token));
  }
  if (req.method !== 'POST') return fail(405, 'Método não permitido.');
  const isForm = (req.headers.get('content-type') || '').includes('application/x-www-form-urlencoded');
  let b;
  if (isForm) {
    const text = await req.text();
    if (text.length > 2000) return fail(413, 'Pedido grande demais.');
    b = Object.fromEntries(new URLSearchParams(text));
  } else b = await readJson(req);
  const token = String(b.token || ''), password = String(b.password || '');
  const row = await tokenValido(d, token, 'reset');
  if (!row) return isForm ? htmlPage(400, 'Link inválido ou vencido', invalido) : fail(400, 'Link inválido ou vencido.');
  if (password.length < 8 || password.length > 128) {
    return isForm ? htmlPage(400, 'Criar nova senha', form(token, 'A senha precisa ter de 8 a 128 caracteres.')) : fail(400, 'A senha precisa ter de 8 a 128 caracteres.');
  }
  if (!(await d.repo.useEmailToken(row.id))) return isForm ? htmlPage(400, 'Link inválido ou vencido', invalido) : fail(400, 'Link inválido ou vencido.');
  await d.repo.updatePassword(row.account_id, await hashPassword(password));
  await d.repo.clearEmailTokens(row.account_id, 'reset');
  return isForm ? htmlPage(200, 'Senha alterada!', '<p>Volte ao app e entre com a nova senha.</p>') : json(200, { ok: true });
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
