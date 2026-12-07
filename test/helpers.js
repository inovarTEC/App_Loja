import { createHmac } from 'node:crypto';
import { gzipSync } from 'node:zlib';
import { signToken } from '../netlify/lib/security.js';

export const SECRET = 'x'.repeat(40);
export const WH = 'segredo-do-webhook';
export const T0 = Date.UTC(2026, 11, 4, 12, 0, 0);

export const req = (method, url, { body, headers = {} } = {}) =>
  new Request('https://loja.test' + url, { method, headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });

export const bearer = (sub) => ({ authorization: 'Bearer ' + signToken({ sub }, SECRET, undefined, T0) });

export function sign(dataId, reqId = 'req-1', ts = '1700000000') {
  const v1 = createHmac('sha256', WH).update(`id:${String(dataId).toLowerCase()};request-id:${reqId};ts:${ts};`).digest('hex');
  return { 'x-signature': `ts=${ts},v1=${v1}`, 'x-request-id': reqId };
}

export const gzB64 = (obj) => gzipSync(Buffer.from(JSON.stringify(obj))).toString('base64');
export const dbMin = (over = {}) => ({ p: {}, m: [], k: [], f: [], e: [], s: { mq: { b: [] } }, ...over });

// Banco falso em memória, com a mesma interface do repo real (só o necessário para os testes).
export function fakeRepo() {
  const st = { accounts: [], ent: {}, attempts: [], payments: {}, backup: {}, devices: {}, coupons: {}, orders: [], paid: new Set(), settings: {}, emailTokens: [] };
  const r = {
    st,
    async findAccountByEmail(e) { return st.accounts.find((a) => a.email === e) || null; },
    async findAccountById(id) { return st.accounts.find((a) => a.id === id) || null; },
    async findAccountByRefCode(code) { return st.accounts.find((a) => a.ref_code === code) || null; },
    async createAccount({ email, hash, store, trialEnd, referredBy = null }) {
      if (st.accounts.some((a) => a.email === email)) return null;
      const a = { id: 'acc-' + (st.accounts.length + 1), email, pass_hash: hash, store_name: store, trial_end: new Date(trialEnd), referred_by: referredBy, email_confirmed: false };
      st.accounts.push(a); return a;
    },
    async createEmailToken(accountId, kind, token, expiresAt) { st.emailTokens.push({ id: 'tok-' + (st.emailTokens.length + 1), account_id: accountId, kind, token, used: false, expires_at: new Date(expiresAt) }); },
    async findEmailToken(token, kind) { return st.emailTokens.find((t) => t.token === token && t.kind === kind) || null; },
    async useEmailToken(id) { const t = st.emailTokens.find((x) => x.id === id && !x.used); if (t) t.used = true; return !!t; },
    async clearEmailTokens(accountId, kind) { for (const t of st.emailTokens) if (t.account_id === accountId && t.kind === kind) t.used = true; },
    async confirmEmail(id) { const a = st.accounts.find((x) => x.id === id); if (a) a.email_confirmed = true; },
    async updatePassword(id, hash) { const a = st.accounts.find((x) => x.id === id); if (a) a.pass_hash = hash; },
    async getEntitlement(id) { return st.ent[id] || null; },
    async lastGrantedAt(id) { return (st.payments[id] || 0); },
    async hasPaid(id) { return st.paid.has(id); },
    async getSettings() { return { bonus_dias: 30, desconto_indicado_percent: 10, max_recompensas_ano: 12, espera_dias: 7, preco_minimo: 20, ...st.settings }; },
    async getCoupon(code) { return st.coupons[code] || null; },
    async createOrder(o) { st.orders.push(o); return 'ord-' + st.orders.length; },
    async recentFirstOrder(id) { return st.orders.some((o) => o.accountId === id && o.firstDiscount); },
    async getOrder(id) { const o = st.orders[Number(String(id).replace('ord-', '')) - 1]; return o ? { id, account_id: o.accountId, plan_key: o.key, amount: o.amount, coupon_code: o.couponCode || null } : null; },
    async ensureRefCode(id) { const a = st.accounts.find((x) => x.id === id); a.ref_code ||= 'REF' + id.replace('acc-', '').padStart(5, '0'); return a.ref_code; },
    async releaseRewards() { return 0; },
    async referralStats() { return { invited: 0, paid: 0, days_granted: 0, days_pending: 0, days_saved: 0 }; },
    async countAttempts(kind, { email, ip, onlyFailures }) {
      return st.attempts.filter((a) => a.kind === kind && (!email || a.email === email) && (!ip || a.ip === ip) && (!onlyFailures || !a.ok)).length;
    },
    async addAttempt(kind, email, ip, ok) { st.attempts.push({ kind, email, ip, ok }); },
    async recordPayment(p) { st.lastPayment = p; return 'liberado'; },
    async backupMeta(id) { const b = st.backup[id]; return b ? { version: b.version, bytes: b.data.length, updated_at: new Date(T0) } : null; },
    async backupGet(id) { return st.backup[id] ? { ...st.backup[id], updated_at: new Date(T0) } : null; },
    async backupPut({ accountId, baseVersion, force, data }) {
      const cur = st.backup[accountId];
      if (cur && cur.version !== baseVersion && !force) return { ok: false, serverVersion: cur.version };
      if (!cur && baseVersion !== 0 && !force) return { ok: false };
      const version = (cur ? cur.version : 0) + 1;
      st.backup[accountId] = { version, data }; return { ok: true, version };
    },
    async touchDevice(id, dev, max) {
      const set = (st.devices[id] ||= new Set());
      if (!set.has(dev) && set.size >= max) return false;
      set.add(dev); return true;
    },
  };
  return r;
}
