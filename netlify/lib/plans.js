// Regras de plano. Lê config/planos.js (a fonte da verdade de preços e limites).
import cfg from '../../config/planos.js';

export const DAY = 86_400_000;
export { cfg };

export const planKey = (tier, periodo) => `${cfg.app}:${tier}:${periodo}`;

export function parsePlanKey(key) {
  const m = /^([a-z0-9_-]+):(\d+):([a-z]+)$/.exec(String(key || ''));
  if (!m || m[1] !== cfg.app) return null;
  const tier = Number(m[2]), periodo = m[3];
  if (!cfg.niveis[tier] || !cfg.periodos[periodo]) return null;
  return { tier, periodo };
}

export function precoDe(tier, periodo) {
  const v = cfg.precos?.[tier]?.[periodo];
  return typeof v === 'number' && v > 0 ? Math.round(v * 100) / 100 : null;
}

// Soma meses sem estourar o fim do mês (31/08 + 6 meses = 28/02, e não 03/03).
export function addMonths(ms, n) {
  const d = new Date(ms), day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}

// Converte o tempo restante de um plano para outro nível/período pelo valor pago por dia.
// Mesmo nível: tempo igual. Nível maior: tempo proporcionalmente menor (e vice-versa).
export function convertRemaining(remMs, fromTier, fromPeriod, toTier, toPeriod) {
  if (!(remMs > 0)) return 0;
  if (Number(fromTier) === Number(toTier)) return remMs;
  const pf = precoDe(fromTier, fromPeriod), pt = precoDe(toTier, toPeriod);
  const mf = cfg.periodos[fromPeriod]?.meses, mt = cfg.periodos[toPeriod]?.meses;
  if (!pf || !pt || !mf || !mt) return Number(toTier) < Number(fromTier) ? remMs : 0;
  return Math.floor(remMs * Math.min(1e3, (pf / mf) / (pt / mt)));
}

// ent = linha de entitlements ({tier, period, period_end}) ou null; trialEnd = data do fim do teste ou null
export function computeStatus({ ent, trialEnd, now = Date.now() }) {
  const grace = cfg.carenciaDias * DAY;
  if (ent) {
    const end = +new Date(ent.period_end);
    const base = { tier: Number(ent.tier), period: ent.period, end };
    if (now <= end) return { status: 'active', ...base };
    if (now <= end + grace) return { status: 'grace', ...base };
    return { status: 'expired', ...base };
  }
  if (trialEnd) {
    const end = +new Date(trialEnd);
    if (now <= end) return { status: 'trial', tier: Number(cfg.teste.nivel), end };
  }
  return { status: 'free' };
}

export const cloudAllowed = (st) => (st.status === 'active' || st.status === 'grace') && !!cfg.niveis[st.tier]?.nuvem;

export function planLimits(st) {
  if (st.status === 'trial') return cfg.niveis[cfg.teste.nivel].limites;
  if (cloudAllowed(st) || st.status === 'expired') return (cfg.niveis[st.tier] || cfg.gratis).limites;
  return cfg.gratis.limites;
}

export const maxDevices = (st) => (cloudAllowed(st) ? cfg.niveis[st.tier].aparelhos : cfg.gratis.aparelhos);

// O backup pode ser baixado enquanto o plano está ativo e por mais "retencaoBackupDias" depois de vencer.
export function canRestore(st, now = Date.now()) {
  if (cloudAllowed(st)) return true;
  if (st.status === 'expired' && st.end) return now <= st.end + cfg.retencaoBackupDias * DAY;
  return false;
}

export function publicPlan(st, now = Date.now()) {
  if (st.status === 'free') return { status: 'free' };
  return { status: st.status, tier: st.tier, period: st.period || null, end: st.end,
    days_left: Math.ceil((st.end - now) / DAY) };
}

// Confere o conteúdo do backup contra os limites do plano.
export function checkLimits(data, limites) {
  const bad = [];
  const arr = (v) => (Array.isArray(v) ? v.length : 0);
  const counts = {
    p: data?.p && typeof data.p === 'object' && !Array.isArray(data.p) ? Object.keys(data.p).length : 0,
    k: arr(data?.k), f: arr(data?.f), e: arr(data?.e),
    b: arr(data?.s?.mq?.b),
  };
  for (const [k, n] of Object.entries(counts)) {
    const lim = limites[k];
    if (lim != null && n > lim) bad.push({ k, n, lim });
  }
  return bad;
}
