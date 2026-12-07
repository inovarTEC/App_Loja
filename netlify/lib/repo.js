// Acesso ao banco (Postgres da Netlify). Todas as consultas usam parâmetros ($1, $2...), nunca texto colado.
import { randomInt } from 'node:crypto';
import { cfg, addMonths, DAY, convertRemaining } from './plans.js';

const APP = cfg.app;
const ALFABETO = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({ length: 8 }, () => ALFABETO[randomInt(ALFABETO.length)]).join('');

export const SETTINGS_PADRAO = { bonus_dias: 30, desconto_indicado_percent: 10, max_recompensas_ano: 12, espera_dias: 7, preco_minimo: 20 };

// Soma (days > 0) ou tira (days < 0) dias do plano ativo; sem plano ativo, mexe no saldo guardado.
async function moveDays(c, accountId, days, now) {
  const cur = (await c.query(
    'SELECT period_end FROM entitlements WHERE account_id = $1 AND app_id = $2 FOR UPDATE', [accountId, APP])).rows[0];
  if (cur && +new Date(cur.period_end) > now) {
    const end = new Date(Math.max(now, +new Date(cur.period_end) + days * DAY));
    await c.query('UPDATE entitlements SET period_end = $3 WHERE account_id = $1 AND app_id = $2', [accountId, APP, end]);
  } else {
    await c.query('UPDATE accounts SET bonus_days = GREATEST(0, bonus_days + $2) WHERE id = $1', [accountId, days]);
  }
}

export function makeRepo(getPool) {
  const q = async (text, params = []) => (await getPool()).query(text, params);
  const one = async (text, params) => (await q(text, params)).rows[0] || null;
  async function tx(fn) {
    const c = await (await getPool()).connect();
    try { await c.query('BEGIN'); const r = await fn(c); await c.query('COMMIT'); return r; }
    catch (e) { try { await c.query('ROLLBACK'); } catch {} throw e; }
    finally { c.release(); }
  }

  return {
    async findAccountByEmail(email) {
      return one('SELECT id, email, pass_hash, store_name, trial_end, referred_by, suspended, email_confirmed FROM accounts WHERE email = $1', [email]);
    },
    async findAccountById(id) {
      return one('SELECT id, email, store_name, trial_end, referred_by, suspended, email_confirmed FROM accounts WHERE id = $1', [id]);
    },
    // ---- e-mail: confirmação e redefinição de senha ----
    async createEmailToken(accountId, kind, token, expiresAt) {
      await q('INSERT INTO email_tokens (account_id, kind, token, expires_at) VALUES ($1, $2, $3, $4)',
        [accountId, kind, token, new Date(expiresAt)]);
    },
    async findEmailToken(token, kind) {
      return one('SELECT id, account_id, used, expires_at FROM email_tokens WHERE token = $1 AND kind = $2', [token, kind]);
    },
    async useEmailToken(id) {      // atômico: só um pedido consegue usar o mesmo código
      return !!(await one('UPDATE email_tokens SET used = true WHERE id = $1 AND used = false RETURNING id', [id]));
    },
    async clearEmailTokens(accountId, kind) {
      await q('UPDATE email_tokens SET used = true WHERE account_id = $1 AND kind = $2 AND used = false', [accountId, kind]);
      if (Math.random() < 0.05) await q("DELETE FROM email_tokens WHERE expires_at < now() - interval '7 days'");
    },
    async confirmEmail(accountId) {
      await q('UPDATE accounts SET email_confirmed = true WHERE id = $1', [accountId]);
    },
    async updatePassword(accountId, hash) {
      await q('UPDATE accounts SET pass_hash = $2 WHERE id = $1', [accountId, hash]);
    },
    async findAccountByRefCode(code) {
      return one('SELECT id, email FROM accounts WHERE ref_code = $1', [code]);
    },
    async createAccount({ email, hash, store, trialEnd, referredBy = null }) {
      return one(
        `INSERT INTO accounts (email, pass_hash, store_name, trial_end, referred_by)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email) DO NOTHING
         RETURNING id, email, store_name, trial_end, referred_by`,
        [email, hash, store, new Date(trialEnd), referredBy]);
    },
    async getEntitlement(accountId) {
      return one('SELECT tier, period, period_end FROM entitlements WHERE account_id = $1 AND app_id = $2', [accountId, APP]);
    },
    async lastGrantedAt(accountId) {
      const r = await one('SELECT MAX(granted_at) AS t FROM payments WHERE account_id = $1 AND app_id = $2', [accountId, APP]);
      return r && r.t ? +new Date(r.t) : 0;
    },
    async hasPaid(accountId) {
      return !!(await one(
        'SELECT 1 AS x FROM payments WHERE account_id = $1 AND app_id = $2 AND granted_at IS NOT NULL AND revoked_at IS NULL LIMIT 1',
        [accountId, APP]));
    },

    // ---- configurações, cupons e pedidos ----
    async getSettings() {
      const r = await q('SELECT key, value FROM settings');
      const o = { ...SETTINGS_PADRAO };
      for (const x of r.rows) if (x.key in o) o[x.key] = Number(x.value);
      return o;
    },
    async getCoupon(code) {
      return one(
        `SELECT code, percent, to_char(valid_until, 'YYYY-MM-DD') AS valid_until, max_uses, uses,
                first_purchase_only, tiers, active
           FROM coupons WHERE code = $1`, [code]);
    },
    async createOrder({ accountId, key, list, amount, couponCode, source, firstDiscount = false }) {
      const r = await one(
        `INSERT INTO orders (account_id, app_id, plan_key, list_price, amount, coupon_code, source, first_discount)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
        [accountId, APP, key, list, amount, couponCode || null, source || null, !!firstDiscount]);
      return r.id;
    },
    async recentFirstOrder(accountId, minutes) {
      return !!(await one(
        `SELECT 1 AS x FROM orders WHERE account_id = $1 AND app_id = $2 AND first_discount
           AND created_at > now() - ($3 || ' minutes')::interval LIMIT 1`, [accountId, APP, minutes]));
    },
    async getOrder(id) {
      if (!/^[0-9a-f-]{36}$/i.test(String(id))) return null;
      return one('SELECT id, account_id, plan_key, amount, coupon_code FROM orders WHERE id = $1', [id]);
    },

    // ---- limite de tentativas (login, cadastro, cupom) ----
    async countAttempts(kind, { email, ip, minutes, onlyFailures }) {
      const r = await one(
        `SELECT COUNT(*)::int AS n FROM login_attempts
          WHERE kind = $1 AND at > now() - ($2 || ' minutes')::interval
            AND ($3::text IS NULL OR email = $3) AND ($4::text IS NULL OR ip = $4)
            AND ($5::boolean = false OR ok = false)`,
        [kind, String(minutes), email || null, ip || null, !!onlyFailures]);
      return r ? r.n : 0;
    },
    async addAttempt(kind, email, ip, ok) {
      await q('INSERT INTO login_attempts (kind, email, ip, ok) VALUES ($1, $2, $3, $4)', [kind, email, ip, ok]);
      if (Math.random() < 0.02) await q("DELETE FROM login_attempts WHERE at < now() - interval '2 days'");
    },

    // ---- pagamentos ----
    // Grava o pagamento e, na primeira vez que ele aparece como aprovado: soma o período ao plano,
    // aplica os dias guardados, conta o uso do cupom e cria a recompensa de indicação (pendente).
    // Reembolso/estorno de um pagamento já liberado desconta os meses e cancela a recompensa. Tudo em uma transação.
    async recordPayment({ id, accountId, key, tier, periodo, meses, amount, status, raw, couponCode = null, settings = SETTINGS_PADRAO, now = Date.now() }) {
      return tx(async (c) => {
        await c.query(
          `INSERT INTO payments (mp_payment_id, account_id, app_id, plan_key, amount, status, raw)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (mp_payment_id) DO UPDATE SET status = EXCLUDED.status, raw = EXCLUDED.raw`,
          [String(id), accountId, APP, key, amount, status, JSON.stringify(raw)]);
        let result = 'registrado';
        if (status === 'approved') {
          const g = await c.query(
            `UPDATE payments SET granted_at = now()
              WHERE mp_payment_id = $1 AND granted_at IS NULL RETURNING mp_payment_id`, [String(id)]);
          if (g.rows.length) {
            const acc = (await c.query('SELECT referred_by, bonus_days FROM accounts WHERE id = $1 FOR UPDATE', [accountId])).rows[0] || {};
            const cur = (await c.query(
              'SELECT tier, period, period_end FROM entitlements WHERE account_id = $1 AND app_id = $2 FOR UPDATE', [accountId, APP])).rows[0];
            await c.query(
              'UPDATE payments SET prev_tier = $2, prev_period = $3, prev_end = $4 WHERE mp_payment_id = $1',
              [String(id), cur ? Number(cur.tier) : null, cur ? cur.period : null, cur ? new Date(cur.period_end) : null]);
            // Tempo restante do plano atual é convertido pelo valor/dia do novo nível (evita upgrade de graça).
            const rest = cur ? convertRemaining(+new Date(cur.period_end) - now, cur.tier, cur.period, tier, periodo) : 0;
            let end = addMonths(now + rest, meses);
            const bonus = Number(acc.bonus_days) || 0;
            if (bonus > 0) { end += bonus * DAY; await c.query('UPDATE accounts SET bonus_days = 0 WHERE id = $1', [accountId]); }
            await c.query(
              `INSERT INTO entitlements (account_id, app_id, tier, period, period_end)
               VALUES ($1, $2, $3, $4, $5)
               ON CONFLICT (account_id, app_id)
               DO UPDATE SET tier = EXCLUDED.tier, period = EXCLUDED.period, period_end = EXCLUDED.period_end`,
              [accountId, APP, tier, periodo, new Date(end)]);
            if (couponCode) await c.query('UPDATE coupons SET uses = uses + 1 WHERE code = $1', [couponCode]);
            if (acc.referred_by) {
              const antes = (await c.query(
                `SELECT 1 FROM payments WHERE account_id = $1 AND app_id = $2 AND granted_at IS NOT NULL AND mp_payment_id <> $3 LIMIT 1`,
                [accountId, APP, String(id)])).rows.length;
              if (!antes) {
                const n = (await c.query(
                  `SELECT COUNT(*)::int AS n FROM referral_rewards
                    WHERE referrer_id = $1 AND status <> 'revoked' AND created_at > now() - interval '365 days'`,
                  [acc.referred_by])).rows[0].n;
                if (n < settings.max_recompensas_ano && settings.bonus_dias > 0) {
                  await c.query(
                    `INSERT INTO referral_rewards (referrer_id, referred_id, payment_id, days, status, release_at)
                     VALUES ($1, $2, $3, $4, 'pending', now() + ($5 || ' days')::interval)
                     ON CONFLICT (referred_id) DO NOTHING`,
                    [acc.referred_by, accountId, String(id), settings.bonus_dias, String(settings.espera_dias)]);
                }
              }
            }
            result = 'liberado';
          }
        } else if (status === 'refunded' || status === 'charged_back') {
          const g = await c.query(
            `UPDATE payments SET revoked_at = now()
              WHERE mp_payment_id = $1 AND granted_at IS NOT NULL AND revoked_at IS NULL
              RETURNING mp_payment_id, granted_at, prev_tier, prev_period, prev_end`, [String(id)]);
          if (g.rows.length) {
            const pg = g.rows[0];
            const cur = (await c.query(
              'SELECT tier, period, period_end FROM entitlements WHERE account_id = $1 AND app_id = $2 FOR UPDATE', [accountId, APP])).rows[0];
            const depois = (await c.query(
              `SELECT 1 FROM payments WHERE account_id = $1 AND app_id = $2 AND mp_payment_id <> $3
                AND granted_at IS NOT NULL AND revoked_at IS NULL AND granted_at >= $4 LIMIT 1`,
              [accountId, APP, String(id), pg.granted_at])).rows.length;
            if (cur && !depois) {
              // Último pagamento liberado: volta exatamente ao plano anterior (nível e validade).
              if (pg.prev_tier == null) {
                await c.query('DELETE FROM entitlements WHERE account_id = $1 AND app_id = $2', [accountId, APP]);
              } else {
                await c.query(
                  'UPDATE entitlements SET tier = $3, period = $4, period_end = $5 WHERE account_id = $1 AND app_id = $2',
                  [accountId, APP, Number(pg.prev_tier), pg.prev_period, new Date(Math.min(+new Date(pg.prev_end), +new Date(cur.period_end)))]);
              }
            } else if (cur) {
              const end = new Date(Math.max(now, addMonths(+new Date(cur.period_end), -meses)));
              await c.query('UPDATE entitlements SET period_end = $3 WHERE account_id = $1 AND app_id = $2', [accountId, APP, end]);
            }
            const pend = await c.query(
              `UPDATE referral_rewards SET status = 'revoked' WHERE payment_id = $1 AND status = 'pending' RETURNING referrer_id`, [String(id)]);
            if (!pend.rows.length) {
              const dado = await c.query(
                `UPDATE referral_rewards SET status = 'revoked' WHERE payment_id = $1 AND status = 'granted' RETURNING referrer_id, days`, [String(id)]);
              if (dado.rows.length) await moveDays(c, dado.rows[0].referrer_id, -Number(dado.rows[0].days), now);
            }
            result = 'revogado';
          }
        }
        return result;
      });
    },

    // ---- indicação ----
    async ensureRefCode(accountId) {
      const cur = await one('SELECT ref_code FROM accounts WHERE id = $1', [accountId]);
      if (!cur) return null;
      if (cur.ref_code) return cur.ref_code;
      for (let i = 0; i < 5; i++) {
        try {
          const r = await one('UPDATE accounts SET ref_code = $2 WHERE id = $1 AND ref_code IS NULL RETURNING ref_code', [accountId, randomCode()]);
          if (r) return r.ref_code;
          const again = await one('SELECT ref_code FROM accounts WHERE id = $1', [accountId]);
          if (again && again.ref_code) return again.ref_code;
        } catch { /* código repetido: tenta outro */ }
      }
      return null;
    },
    // Libera as recompensas cuja espera acabou (chamado quando quem indicou abre o app; não há robô rodando).
    async releaseRewards(accountId, now = Date.now()) {
      return tx(async (c) => {
        const rows = (await c.query(
          `SELECT id, days, payment_id FROM referral_rewards
            WHERE referrer_id = $1 AND status = 'pending' AND release_at <= now() FOR UPDATE`, [accountId])).rows;
        let liberados = 0;
        for (const r of rows) {
          const pg = (await c.query('SELECT revoked_at FROM payments WHERE mp_payment_id = $1', [r.payment_id])).rows[0];
          if (!pg || pg.revoked_at) {
            await c.query("UPDATE referral_rewards SET status = 'revoked' WHERE id = $1", [r.id]);
            continue;
          }
          await moveDays(c, accountId, Number(r.days), now);
          await c.query("UPDATE referral_rewards SET status = 'granted', granted_at = now() WHERE id = $1", [r.id]);
          liberados++;
        }
        return liberados;
      });
    },
    async referralStats(accountId) {
      const r = await one(
        `SELECT (SELECT COUNT(*)::int FROM accounts WHERE referred_by = $1) AS invited,
                (SELECT COUNT(*)::int FROM referral_rewards WHERE referrer_id = $1 AND status IN ('pending', 'granted')) AS paid,
                (SELECT COALESCE(SUM(days), 0)::int FROM referral_rewards WHERE referrer_id = $1 AND status = 'granted') AS days_granted,
                (SELECT COALESCE(SUM(days), 0)::int FROM referral_rewards WHERE referrer_id = $1 AND status = 'pending') AS days_pending,
                (SELECT bonus_days FROM accounts WHERE id = $1) AS days_saved`, [accountId]);
      return r || { invited: 0, paid: 0, days_granted: 0, days_pending: 0, days_saved: 0 };
    },

    // ---- backup na nuvem ----
    async backupMeta(accountId) {
      return one('SELECT version, bytes, updated_at FROM backups WHERE account_id = $1 AND app_id = $2', [accountId, APP]);
    },
    async backupGet(accountId) {
      return one('SELECT version, data, updated_at FROM backups WHERE account_id = $1 AND app_id = $2', [accountId, APP]);
    },
    // Controle de versão: só grava se o aparelho partiu da versão que está na nuvem (ou se "force").
    async backupPut({ accountId, baseVersion, force, data, bytes, deviceId }) {
      const cur = await one('SELECT version FROM backups WHERE account_id = $1 AND app_id = $2', [accountId, APP]);
      if (!cur) {
        const r = await q(
          `INSERT INTO backups (account_id, app_id, version, data, bytes, updated_by)
           VALUES ($1, $2, 1, $3, $4, $5) ON CONFLICT (account_id, app_id) DO NOTHING RETURNING version`,
          [accountId, APP, data, bytes, deviceId]);
        return r.rows[0] ? { ok: true, version: r.rows[0].version } : { ok: false };
      }
      if (cur.version !== baseVersion && !force) return { ok: false, serverVersion: cur.version };
      const r = await q(
        `UPDATE backups SET version = version + 1, data = $3, bytes = $4, updated_by = $5, updated_at = now()
          WHERE account_id = $1 AND app_id = $2 AND ($6::boolean OR version = $7) RETURNING version`,
        [accountId, APP, data, bytes, deviceId, !!force, cur.version]);
      return r.rows[0] ? { ok: true, version: r.rows[0].version } : { ok: false, serverVersion: cur.version };
    },

    // ---- aparelhos ----
    // Registra o aparelho; recusa se passar do limite do plano (conta só aparelhos vistos nos últimos 90 dias).
    async touchDevice(accountId, deviceId, max) {
      const known = await one(
        'SELECT 1 AS x FROM devices WHERE account_id = $1 AND app_id = $2 AND device_id = $3', [accountId, APP, deviceId]);
      if (!known) {
        const n = (await one(
          `SELECT COUNT(*)::int AS n FROM devices
            WHERE account_id = $1 AND app_id = $2 AND last_seen > now() - interval '90 days'`, [accountId, APP])).n;
        if (n >= max) return false;
      }
      await q(
        `INSERT INTO devices (account_id, app_id, device_id) VALUES ($1, $2, $3)
         ON CONFLICT (account_id, app_id, device_id) DO UPDATE SET last_seen = now()`, [accountId, APP, deviceId]);
      return true;
    },
  };
}
