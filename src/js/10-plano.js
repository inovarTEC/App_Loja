/* ===================================================================
   Plano, conta, limites, pagamento e nuvem.
   Carregado ANTES do app. Usa funções do app só quando é chamado
   (db, save, toast, render, esc, money, ft, fd, go, tab).
   O plano é decidido no servidor; aqui o app apenas aplica o resultado.
   =================================================================== */
const PLK = 'estoque_plano_v1', PLD = 'estoque_dirty', PLR = 'estoque_ref';
const PLROT = { p: 'produtos', k: 'clientes', f: 'funcionários', e: 'despesas', b: 'tipos de cartão', cred: 'clientes no crediário' };
const PL = { token: '', email: '', loja: '', plan: null, dev: '', last: { at: 0, ver: 0 }, dismiss: '', dismissL: '', lim: [],
  dirty: false, chg: 0, busy: false, conflict: false, gd: '', backup: null, paidAt: 0, refAt: 0,
  coupon: '', quote: null, qBusy: false, qTried: false, ref: null };

/* ---------- estado salvo no aparelho ---------- */
function planLoad() {
  try { const o = JSON.parse(localStorage.getItem(PLK)); if (o && typeof o === 'object') Object.assign(PL, o); } catch (e) {}
  if (!PL.dev) {
    PL.dev = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
      : 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    planSave();
  }
  try { PL.dirty = localStorage.getItem(PLD) === '1'; } catch (e) {}
}
function planSave() {
  try {
    localStorage.setItem(PLK, JSON.stringify({ token: PL.token, email: PL.email, loja: PL.loja, plan: PL.plan,
      dev: PL.dev, last: PL.last, dismiss: PL.dismiss, dismissL: PL.dismissL }));
  } catch (e) {}
}
function planTouch() {            // chamado por save(): há dados novos para enviar
  PL.chg++;
  if (PL.dirty) return;
  PL.dirty = true;
  try { localStorage.setItem(PLD, '1'); } catch (e) {}
}
function planClean() { PL.dirty = false; try { localStorage.removeItem(PLD); } catch (e) {} }

/* ---------- plano efetivo (limites que valem agora) ---------- */
function planEff() {
  const C = PLANOS_CFG, p = PL.plan, now = Date.now();
  const free = { status: 'free', nome: 'Grátis', tier: 0, limites: C.gratis.limites, logo: !!C.gratis.logo,
    nuvem: false, aparelhos: C.gratis.aparelhos, days: 0, end: 0 };
  if (!PL.token || !p || p.status === 'free' || !p.end) return free;
  const left = Math.ceil((p.end - now) / 864e5), grace = C.carenciaDias * 864e5;
  if (p.status === 'trial') {
    if (now > p.end) return free;
    const T = C.niveis[C.teste.nivel];
    return { status: 'trial', nome: 'Teste grátis', tier: +C.teste.nivel, limites: T.limites, logo: !!T.logo,
      nuvem: false, aparelhos: 1, days: left, end: p.end };
  }
  const T = C.niveis[p.tier];
  if (!T) return free;
  if (now <= p.end + grace) {
    return { status: now > p.end ? 'grace' : 'active', nome: 'Plano ' + p.tier + (p.period ? ' ' + p.period : ''),
      tier: +p.tier, period: p.period, limites: T.limites, logo: !!T.logo, nuvem: !!T.nuvem, aparelhos: T.aparelhos,
      days: left, end: p.end };
  }
  return Object.assign({}, free, { status: 'expired', end: p.end, tier: +p.tier });
}
function planCan(f) { return !!planEff()[f]; }
function planMarca() { return planEff().logo ? '' : 'Feito com ' + PLANOS_CFG.nome; }

function planCount(k) {
  if (k === 'p') return Object.keys(db.p).length;
  if (k === 'k') return db.k.length;
  if (k === 'f') return db.f.length;
  if (k === 'e') return db.e.length;
  if (k === 'b') return db.s.mq.b.length;
  if (k === 'cred') return new Set(db.a.filter(a => !a.pd).map(a => a.cli)).size;
  return 0;
}
// true = pode cadastrar mais um; false = bateu no limite (mostra aviso)
function planGate(k, arg) {
  // Sem conta: exige cadastro grátis antes de qualquer ação de escrita.
  if (!PL.token) {
    go('pl');
    setTimeout(() => toast('Crie sua conta grátis para começar — seus dados ficam seguros e você recebe suporte por e-mail.'), 120);
    return false;
  }
  const E = planEff(), lim = E.limites[k];
  if (lim == null) return true;
  if (k === 'cred') {
    const s = new Set(db.a.filter(a => !a.pd).map(a => a.cli));
    if (s.has(arg) || s.size < lim) return true;
  } else if (planCount(k) < lim) return true;
  toast('Limite do plano ' + E.nome.toLowerCase() + ': ' + lim + ' ' + PLROT[k] + '. Veja Gestão > Plano.');
  return false;
}

/* ---------- avisos de vencimento ---------- */
function planAvisoTxt() {
  const E = planEff(), C = PLANOS_CFG;
  if (E.status === 'expired') return { t: 'Não identificamos o pagamento do seu plano. Você está no plano grátis.', bad: true };
  if (E.status === 'grace') {
    const d = Math.max(1, Math.ceil((E.end + C.carenciaDias * 864e5 - Date.now()) / 864e5));
    return { t: 'Seu plano venceu. Renove em até ' + d + (d === 1 ? ' dia' : ' dias') + ' para manter os recursos.', bad: true };
  }
  if ((E.status === 'active' || E.status === 'trial') && E.days <= C.avisos[0]) {
    const q = E.days <= 0 ? ' hoje.' : ' em ' + E.days + (E.days === 1 ? ' dia.' : ' dias.');
    return { t: (E.status === 'trial' ? 'Seu teste termina' : 'Seu plano vence') + q, bad: false };
  }
  return null;
}
function planAviso() { return !!planAvisoTxt(); }
/* Aviso de limite: produtos, clientes ou funcionários em 80% ou mais do limite do plano atual. */
function planCheckLimits() {
  const E = planEff();
  PL.lim = ['p', 'k', 'f'].filter(k => { const lim = E.limites[k]; return lim != null && lim > 0 && planCount(k) >= lim * 0.8; });
  return PL.lim;
}
function planLimBanner() {
  const hoje = new Date().toISOString().slice(0, 10);
  if (typeof tab !== 'undefined' && tab === 'pl') return '';
  if (!planCheckLimits().length || PL.dismissL === hoje) return '';
  const itens = PL.lim.map(k => PLROT[k] + ' ' + planCount(k) + ' de ' + planEff().limites[k]).join(', ');
  return `<div class="plb"><div><small>Você está chegando ao limite do plano (${esc(itens)}). Veja os planos disponíveis.</small></div><div class="row" style="margin:0;gap:6px"><button class="btn" onclick="go('pl')">Ver planos</button><button class="btn" aria-label="Dispensar aviso de hoje" onclick="planDismissLim()">×</button></div></div>`;
}
function planDismissLim() { PL.dismissL = new Date().toISOString().slice(0, 10); planSave(); render(); }
function planBanner() {
  const a = planAvisoTxt(), hoje = new Date().toISOString().slice(0, 10), lb = planLimBanner();
  if (!a || PL.dismiss === hoje) return lb;
  return lb + `<div class="plb ${a.bad ? 'bad' : ''}"><div><small>${esc(a.t)}</small></div><div class="row" style="margin:0;gap:6px"><button class="btn" onclick="go('pl')">${planEff().status === 'trial' ? 'Ver planos' : 'Renovar'}</button><button class="btn" aria-label="Dispensar aviso de hoje" onclick="planDismiss()">×</button></div></div>`;
}
function planDismiss() { PL.dismiss = new Date().toISOString().slice(0, 10); planSave(); render(); }
function planAvisoCard() {
  const a = planAvisoTxt();
  return a ? `<section class="card" style="border-left:4px solid ${a.bad ? 'var(--bad)' : '#f59e0b'}"><h2>Seu plano</h2><p class="mu" style="margin:0 0 10px">${esc(a.t)}</p><button class="btn pri wide" onclick="go('pl')">Ver planos</button></section>` : '';
}

/* ---------- envio para a nuvem: lembrete ---------- */
function planSyncDue() {
  const E = planEff();
  return !!(PL.token && E.nuvem && PL.dirty && Date.now() - (PL.last.at || 0) > PLANOS_CFG.syncHoras * 36e5);
}
function planSyncCard() {
  return `<section class="card"><h2>Fechar o dia</h2><p class="mu" style="margin:0 0 10px">${PL.last.at ? 'Último envio: ' + ft(PL.last.at) + '.' : 'Você ainda não enviou seus dados para a nuvem.'} Envie agora para não perder as vendas se o celular falhar.</p><button class="btn pri wide" onclick="planSyncPush(true)">Enviar para a nuvem agora</button></section>`;
}

/* ---------- comunicação com o servidor ---------- */
async function planApi(path, opt) {
  opt = opt || {};
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 25000);
  try {
    const h = { 'Content-Type': 'application/json' };
    if (PL.token && !opt.anon) h.Authorization = 'Bearer ' + PL.token;
    const r = await fetch('/api/' + path, { method: opt.body ? 'POST' : 'GET', headers: h,
      body: opt.body ? JSON.stringify(opt.body) : undefined, signal: ctl.signal, cache: 'no-store' });
    let j = {};
    try { j = await r.json(); } catch (e) {}
    if (r.status === 401 && PL.token && !opt.anon) {
      planLogout(true);
      throw Object.assign(new Error('Sua sessão expirou. Entre de novo.'), { code: 401 });
    }
    // Conta suspensa ou aparelho acima do limite: sai da conta (os dados do aparelho continuam e o app segue funcionando).
    if (r.status === 403 && PL.token && !opt.anon && (j.code === 'suspended' || j.code === 'device_limit' || j.code === 'unconfirmed')) {
      planLogout(true); render();
      const m = j.error || 'Acesso bloqueado.';
      setTimeout(() => alert(m), 50);
      throw Object.assign(new Error(m), { code: 403, data: j });
    }
    if (!r.ok) throw Object.assign(new Error(j.error || 'Erro ' + r.status), { code: r.status, data: j });
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('A conexão demorou demais. Tente de novo.');
    if (e instanceof TypeError) throw new Error('Sem internet. Tente de novo mais tarde.');
    throw e;
  } finally { clearTimeout(tm); }
}

/* ---------- conta ---------- */
async function planAuth(modo) {
  const email = $('pl_e').value.trim(), senha = $('pl_s').value;
  const loja = modo === 'register' && $('pl_n') ? $('pl_n').value.trim() : '';
  if (!email || !senha) return toast('Informe e-mail e senha');
  if (modo === 'register' && senha.length < 8) return toast('A senha precisa ter pelo menos 8 caracteres');
  PL.busy = true; render();
  try {
    let ref = ''; try { ref = localStorage.getItem(PLR) || ''; } catch (e) {}
    const j = await planApi(modo, { anon: true, body: { email: email, password: senha, store_name: loja, ref: modo === 'register' ? ref : '', device_id: PL.dev } });
    if (modo === 'register') { try { localStorage.removeItem(PLR); } catch (e) {} }
    if (j.pending) { $('pl_s').value = ''; PL.busy = false; render(); setTimeout(() => alert(j.message), 50); return; }
    PL.token = j.token; PL.email = j.email; PL.loja = j.store_name || ''; PL.plan = j.plan;
    PL.last = { at: 0, ver: 0 }; PL.refAt = Date.now(); planSave();
    toast(modo === 'register' ? 'Conta criada. Seu teste grátis começou.' : 'Você entrou');
    planRefresh(true);
  } catch (e) { if (e.data && e.data.code === 'unconfirmed') setTimeout(() => alert(e.message), 50); else toast(e.message); }
  PL.busy = false; render();
}
function planLogout(silent) {
  PL.token = ''; PL.email = ''; PL.loja = ''; PL.plan = null; PL.backup = null; PL.quote = null; PL.coupon = ''; PL.ref = null; PL.qTried = false; PL.last = { at: 0, ver: 0 }; PL.conflict = false;
  planSave();
  if (!silent) { toast('Você saiu da conta'); render(); }
}
async function planRefresh(quiet) {
  if (!PL.token) return;
  try {
    const j = await planApi('me?device_id=' + encodeURIComponent(PL.dev || ''));
    PL.plan = j.plan; PL.backup = j.backup || null; PL.ref = j.referral || null; PL.paidAt = j.paid_at || 0; PL.refAt = Date.now(); planSave();
    if (!quiet) toast('Plano atualizado');
  } catch (e) { if (!quiet) toast(e.message); }
  planCheckLimits();
  render();
}

/* ---------- pagamento (Mercado Pago) ---------- */
async function planBuy(tier, periodo) {
  if (!PL.token) return toast('Crie sua conta ou entre para assinar');
  if (PL.busy) return;
  PL.busy = true; render();
  try {
    const j = await planApi('checkout', { body: { tier: tier, period: periodo, coupon: PL.coupon || '' } });
    location.href = j.init_point;
  } catch (e) { toast(e.message); PL.busy = false; render(); }
}
async function planQuote(code) {
  if (!PL.token || PL.qBusy) return;
  PL.qBusy = true; PL.qTried = true;
  try {
    const j = await planApi('quote', { body: { coupon: code || '' } });
    PL.quote = j; PL.coupon = j.coupon || '';
    if (code && j.coupon) toast('Cupom aplicado');
  } catch (e) { toast(e.message); if (code) PL.coupon = ''; }
  PL.qBusy = false; render();
}
function planApplyCoupon() {
  const v = ($('pl_c').value || '').trim().toUpperCase();
  PL.qBusy = false; PL.coupon = '';
  planQuote(v);
}
function planRefLink() { return location.origin + '/?ref=' + encodeURIComponent((PL.ref && PL.ref.code) || ''); }
async function planRefCopy() {
  try { await navigator.clipboard.writeText(planRefLink()); toast('Link copiado'); }
  catch (e) { const i = $('pl_rl'); if (i) { i.select(); } toast('Copie o link manualmente'); }
}
function planRefZap() {
  const t = 'Uso o ' + PLANOS_CFG.nome + ' para controlar estoque e vendas da loja. Experimente: ' + planRefLink();
  window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank');
}
async function planPos(s) {          // quando o cliente volta do Mercado Pago
  if (s !== 'ok' && s !== 'pendente') return toast('O pagamento não foi concluído.');
  toast(s === 'ok' ? 'Pagamento recebido. Confirmando seu plano...' : 'Pagamento pendente. O plano é liberado assim que for aprovado.');
  for (let i = 0; i < 8; i++) {
    await new Promise(r => setTimeout(r, i ? 6000 : 1500));
    await planRefresh(true);
    if (planEff().status === 'active' && PL.paidAt && Date.now() - PL.paidAt < 30 * 60e3) {
      return toast('Plano ativado: ' + planEff().nome + '.');
    }
  }
}

/* ---------- nuvem: enviar e restaurar ---------- */
function planB64(u8) { let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
function planUnb64(b) { const r = atob(b), a = new Uint8Array(r.length); for (let i = 0; i < r.length; i++) a[i] = r.charCodeAt(i); return a; }
async function planGz(txt) {
  const bin = new TextEncoder().encode(txt);
  if (typeof CompressionStream === 'undefined') return { enc: 'raw', b64: planB64(bin) };
  const cs = new CompressionStream('gzip'), w = cs.writable.getWriter();
  w.write(bin); w.close();
  return { enc: 'gzip', b64: planB64(new Uint8Array(await new Response(cs.readable).arrayBuffer())) };
}
async function planGunzip(u8, enc) {
  if (enc === 'raw') return new TextDecoder().decode(u8);
  const ds = new DecompressionStream('gzip'), w = ds.writable.getWriter();
  w.write(u8); w.close();
  return new TextDecoder().decode(await new Response(ds.readable).arrayBuffer());
}
async function planSyncPush(manual, force) {
  const E = planEff();
  if (!PL.token) { if (manual) toast('Entre na sua conta em Gestão > Plano'); return; }
  if (!E.nuvem) { if (manual) toast('A nuvem faz parte dos planos pagos.'); return; }
  if (PL.busy) return;
  if (force && PL.gd !== 'force') { PL.gd = 'force'; render(); return; }
  PL.gd = ''; PL.busy = true; if (manual) render();
  const c0 = PL.chg;
  try {
    const z = await planGz(JSON.stringify(db));
    const j = await planApi('sync-push', { body: { device_id: PL.dev, base_version: PL.last.ver || 0, enc: z.enc, data: z.b64, force: !!force } });
    PL.last = { at: Date.now(), ver: j.version }; PL.conflict = false;
    if (PL.chg === c0) planClean();
    PL.backup = { version: j.version, updated_at: Date.now() };
    planSave();
    toast(manual ? 'Dados enviados para a nuvem' : 'Dados salvos na nuvem');
  } catch (e) {
    if (e.code === 409) { PL.conflict = true; toast('Outro aparelho enviou dados mais novos. Veja Gestão > Plano.'); }
    else if (manual) toast(e.message);
  }
  PL.busy = false; render();
}
async function planSyncPull() {
  if (!PL.token || PL.busy) return;
  if (PL.gd !== 'pull') { PL.gd = 'pull'; render(); return; }
  PL.gd = ''; PL.busy = true; render();
  try {
    const raw = typeof DecompressionStream === 'undefined';
    const j = await planApi('sync-pull?device_id=' + encodeURIComponent(PL.dev) + (raw ? '&raw=1' : ''));
    const d = JSON.parse(await planGunzip(planUnb64(j.data), j.enc));
    if (!d || !d.p || !d.m) throw new Error('O backup da nuvem está inválido.');
    db = d; fixDb(); save();
    PL.last = { at: Date.now(), ver: j.version }; PL.conflict = false; planClean(); planSave();
    toast('Dados restaurados da nuvem');
  } catch (e) { toast(e.message); }
  PL.busy = false; render();
}
function planAuto() {
  if (PL.busy || !navigator.onLine) return;
  if (planSyncDue()) planSyncPush(false);
}

/* ---------- tela "Plano" (Gestão) ---------- */
function planStatusTxt(E) {
  if (E.status === 'trial') return 'Teste grátis: ' + (E.days <= 0 ? 'termina hoje' : E.days + (E.days === 1 ? ' dia restante' : ' dias restantes')) + '. Sem nuvem durante o teste.';
  if (E.status === 'active') return E.nome + ' até ' + fd(E.end) + ' (' + E.days + (E.days === 1 ? ' dia)' : ' dias)') + '.';
  if (E.status === 'grace') return E.nome + ' venceu em ' + fd(E.end) + '. Renove para manter os recursos.';
  if (E.status === 'expired') return 'Não identificamos o pagamento do seu plano (venceu em ' + fd(E.end) + '). Você está no plano grátis.';
  return 'Seus dados ficam só neste aparelho. Faça backup em Gestão > Backup.';
}
function planUsoRows(E) {
  return ['p', 'k', 'f', 'e', 'b', 'cred'].map(k => {
    const n = planCount(k), lim = E.limites[k], max = lim != null && n >= lim;
    return `<div class="pl-use ${max ? 'max' : ''}"><span>${PLROT[k][0].toUpperCase() + PLROT[k].slice(1)}</span><b>${n}${lim == null ? '' : ' de ' + lim}</b></div>`;
  }).join('');
}
function planVerPlanos() { const el = $('pl_planos'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
async function planForgot() {
  const email = ($('pl_e') && $('pl_e').value.trim()) || '';
  if (!email) return toast('Digite seu e-mail no campo acima e toque de novo');
  if (PL.busy) return;
  PL.busy = true; render();
  try {
    await planApi('forgot-password', { anon: true, body: { email: email } });
    toast('Se este e-mail tiver conta, enviamos um link para criar nova senha.');
  } catch (e) { toast(e.message); }
  PL.busy = false; render();
}

/* Cards de planos + tabela comparativa (só classes existentes e estilos inline). */
const PLPOP = 500;                        // nível em destaque ("Mais popular")
function planOfertas(E, C, on, qi, comDesc) {
  const tiers = Object.keys(C.niveis), pop = C.niveis[PLPOP] ? String(PLPOP) : tiers[Math.floor(tiers.length / 2)];
  const lim = (v) => (v == null ? 'Sem limite' : String(v));
  const sim = '<b class="ok">✓</b>', nao = '<span class="mu">—</span>';
  const gratisTxt = (E.status === 'free' || E.status === 'expired')
    ? `<p class="mu" style="margin:0 0 10px"><small><b>Você está no plano grátis:</b> até ${C.gratis.limites.p} produtos, ${C.gratis.limites.k} clientes e ${C.gratis.limites.f} funcionário(s), com os dados só neste aparelho e comprovante sem logotipo. Os planos pagos liberam mais cadastros, backup na nuvem, mais aparelhos e o logotipo da sua loja no comprovante.</small></p>` : '';
  const cards = tiers.map(t => {
    const N = C.niveis[t], pr = C.precos[t] || {}, dest = t === pop;
    const botoes = Object.keys(C.periodos).map((p, i) => {
      const it = qi(t, p), fin = it ? it.final : (pr[p] || 0), lst = it ? it.list : fin;
      return `<button class="btn ${i || dest ? 'pri' : ''} wide" style="margin:6px 0 0" ${PL.busy ? 'disabled' : ''} onclick="planBuy(${t},'${p}')">${esc(C.periodos[p].rotulo)} ${fin < lst ? '<s>' + money(lst) + '</s> ' : ''}${money(fin)}</button>`;
    }).join('');
    return `<div class="item" style="display:flex;flex-direction:column;margin:0;position:relative;${dest ? 'border:2px solid var(--ac);background:var(--card)' : ''}">
      ${dest ? '<span style="position:absolute;top:-11px;left:50%;transform:translateX(-50%);background:var(--ac);color:var(--on);font-size:12px;font-weight:700;padding:2px 10px;border-radius:999px;white-space:nowrap">Mais popular</span>' : ''}
      <b style="font-size:17px;margin-top:4px">Até ${t} produtos</b>
      <small class="mu" style="flex:1;margin:4px 0 6px">${lim(N.limites.k)} clientes · ${lim(N.limites.f)} funcionários · ${N.aparelhos} ${N.aparelhos === 1 ? 'aparelho' : 'aparelhos'}${N.nuvem ? ' · nuvem' : ''}${N.logo ? ' · logotipo' : ''}</small>
      ${botoes}</div>`;
  }).join('');
  const th = 'style="padding:6px 4px;text-align:center;border-bottom:1px solid var(--bd)"';
  const td = 'style="padding:6px 4px;text-align:center;border-bottom:1px solid var(--bd)"';
  const tdl = 'style="padding:6px 4px;text-align:left;border-bottom:1px solid var(--bd)"';
  const cols = [{ n: 'Grátis', P: C.gratis }].concat(tiers.map(t => ({ n: t, P: C.niveis[t], dest: t === pop })));
  const linha = (rot, f) => `<tr><td ${tdl}>${rot}</td>${cols.map(c => `<td ${td}${c.dest ? ' class="ok"' : ''}>${f(c.P)}</td>`).join('')}</tr>`;
  const tabela = `<div style="overflow-x:auto;margin-top:14px"><table style="width:100%;border-collapse:collapse;font-size:14px">
    <thead><tr><th ${th.replace('center', 'left')}>Recurso</th>${cols.map(c => `<th ${th}>${c.dest ? '<b class="ok">' + esc(c.n) + '</b>' : esc(c.n)}</th>`).join('')}</tr></thead>
    <tbody>${linha('Produtos', P => lim(P.limites.p))}${linha('Clientes', P => lim(P.limites.k))}${linha('Funcionários', P => lim(P.limites.f))}${linha('Aparelhos', P => String(P.aparelhos))}${linha('Nuvem', P => (P.nuvem ? sim : nao))}${linha('Logotipo', P => (P.logo ? sim : nao))}</tbody></table></div>`;
  const cupom = on ? `<label>Cupom de desconto</label><div class="row"><input id="pl_c" value="${esc(PL.coupon)}" placeholder="Ex.: NATAL10" autocapitalize="characters" onkeydown="if(event.key==='Enter')planApplyCoupon()"><button class="btn" ${PL.qBusy ? 'disabled' : ''} onclick="planApplyCoupon()">Aplicar</button></div>
    ${comDesc ? `<p style="margin:6px 0 0"><small style="color:var(--ok,#10b981)">${comDesc.source === 'coupon' ? 'Cupom ' + esc(PL.coupon) + ' aplicado' : 'Desconto de indicação aplicado'}: preços já com desconto.</small></p>` : ''}`
    : '<p class="mu" style="margin:0 0 8px"><small>Crie sua conta ou entre (acima) para assinar.</small></p>';
  return `<section class="card" id="pl_planos"><h2>${E.status === 'active' || E.status === 'grace' ? 'Renovar ou mudar de plano' : 'Planos'}</h2>
    ${gratisTxt}
    <p class="mu" style="margin:0 0 8px"><small>Pagamento pelo Mercado Pago (Pix ou cartão). O plano é liberado assim que o pagamento é confirmado. A renovação soma ao tempo que ainda resta.</small></p>
    ${cupom}
    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:16px 10px;margin-top:18px">${cards}</div>
    ${tabela}</section>`;
}
function viewPl() {
  const E = planEff(), C = PLANOS_CFG, on = !!PL.token;
  const head = `<section class="card"><h2>${esc(E.nome)}</h2><p class="mu" style="margin:0 0 10px">${esc(planStatusTxt(E))}</p>${planUsoRows(E)}
  <p class="mu" style="margin:8px 0 0"><small>${E.logo ? 'Logotipo no comprovante liberado.' : 'No plano grátis, o comprovante não leva o logotipo e traz um rodapé do app.'} Aparelhos: ${E.aparelhos}.</small></p></section>`;
  const conta = on
    ? `<section class="card"><h2>Conta</h2><p style="margin:0 0 8px">${esc(PL.email)}${PL.loja ? '<br><small class="mu">' + esc(PL.loja) + '</small>' : ''}</p>
      <div class="row"><button class="btn" style="flex:1" ${PL.busy ? 'disabled' : ''} onclick="planRefresh(false)">Atualizar plano</button><button class="btn del" style="flex:1" onclick="planLogout()">Sair</button></div></section>`
    : `<section class="card"><h2>Crie sua conta grátis</h2>
      <p class="mu" style="margin:0 0 8px"><small>Cadastre-se e ganhe <b>${C.testeDias} dias grátis</b> com todos os recursos liberados. É rápido: só e-mail, senha e nome da loja. <b>Use um e-mail real:</b> o acesso só é liberado depois que você tocar no link de confirmação que enviamos.</small></p>
      <label>E-mail</label><input id="pl_e" type="email" autocomplete="username" inputmode="email">
      <label>Senha (mínimo 8 caracteres)</label><input id="pl_s" type="password" autocomplete="current-password">
      <label>Nome da loja (só para criar conta)</label><input id="pl_n" autocomplete="organization">
      <div class="row" style="margin-top:10px"><button class="btn pri" style="flex:1" ${PL.busy ? 'disabled' : ''} onclick="planAuth('login')">Entrar</button><button class="btn" style="flex:1" ${PL.busy ? 'disabled' : ''} onclick="planAuth('register')">Criar conta</button></div>
      <button class="btn wide" style="margin:8px 0 0" ${PL.busy ? 'disabled' : ''} onclick="planForgot()">Esqueci minha senha</button></section>`;
  const qi = (t, p) => ((PL.quote && PL.quote.items) || []).find(x => x.tier == t && x.period === p);
  const comDesc = ((PL.quote && PL.quote.items) || []).find(x => x.percent > 0);
  if (on && !PL.quote && !PL.qBusy && !PL.qTried) setTimeout(() => planQuote(PL.coupon), 0);
  const compra = planOfertas(E, C, on, qi, comDesc);
  const R = PL.ref, rg = R && R.rules;
  const indicar = on && R && R.code ? `<section class="card"><h2>Indique e ganhe</h2>
    <p class="mu" style="margin:0 0 8px"><small>Quando alguém que você indicou fizer a primeira compra, você ganha ${rg ? rg.bonus_dias : ''} dias de plano (liberados ${rg ? rg.espera_dias : ''} dias depois do pagamento) e a pessoa ganha ${rg ? rg.desconto_percent : ''}% de desconto.</small></p>
    <input id="pl_rl" readonly value="${esc(planRefLink())}" onclick="this.select()">
    <div class="row" style="margin-top:8px"><button class="btn" style="flex:1" onclick="planRefCopy()">Copiar link</button><button class="btn pri" style="flex:1" onclick="planRefZap()">Enviar no WhatsApp</button></div>
    <p class="mu" style="margin:8px 0 0"><small>Cadastraram: ${R.invited || 0} · Já pagaram: ${R.paid || 0} · Dias ganhos: ${R.days_granted || 0}${R.days_pending ? ' (+' + R.days_pending + ' a liberar)' : ''}${R.days_saved ? ' · Guardados para a próxima compra: ' + R.days_saved : ''}</small></p></section>` : '';
  let nuvem = '';
  if (on && (E.nuvem || PL.backup)) {
    const up = PL.backup && PL.backup.updated_at ? 'Backup na nuvem: ' + ft(PL.backup.updated_at) + '.' : 'Ainda não há backup na nuvem.';
    nuvem = `<section class="card"><h2>Nuvem</h2><p class="mu" style="margin:0 0 8px">${up} ${PL.last.at ? 'Último envio deste aparelho: ' + ft(PL.last.at) + '.' : ''}</p>
      ${PL.conflict ? '<p style="margin:0 0 8px;color:var(--bad)"><small>Outro aparelho enviou dados mais novos. Restaure da nuvem para atualizar este aparelho, ou envie mesmo assim para substituir a nuvem.</small></p>' : ''}
      ${E.nuvem ? `<button class="btn pri wide" ${PL.busy ? 'disabled' : ''} onclick="planSyncPush(true)">Fechar o dia (enviar agora)</button>` : ''}
      <button class="btn wide" ${PL.busy ? 'disabled' : ''} onclick="planSyncPull()">${PL.gd === 'pull' ? 'Toque de novo: substitui os dados deste aparelho' : 'Restaurar da nuvem'}</button>
      ${PL.conflict && E.nuvem ? `<button class="btn del wide" onclick="planSyncPush(true,true)">${PL.gd === 'force' ? 'Toque de novo: substitui a nuvem' : 'Enviar mesmo assim'}</button>` : ''}
      <p class="mu" style="margin:8px 0 0"><small>Envie ao fechar a loja. O app também avisa se passar de ${C.syncHoras} horas sem envio.</small></p></section>`;
  } else {
    nuvem = `<section class="card"><h2>Nuvem</h2><p class="mu" style="margin:0"><small>Nos planos pagos, o app envia seus dados para a nuvem (backup e restauração ao trocar de celular). No plano grátis, os dados ficam só neste aparelho.</small></p></section>`;
  }
  const urg = E.status === 'trial' && E.days <= 3
    ? `<div class="plb bad"><div><small><b>Seu teste termina ${E.days <= 0 ? 'hoje' : 'em ' + E.days + (E.days === 1 ? ' dia' : ' dias')}!</b> Assine agora para não perder o acesso.</small></div><button class="btn pri" onclick="planVerPlanos()">Ver planos</button></div>` : '';
  return urg + head + conta + compra + indicar + nuvem;
}

/* ---------- início ---------- */
const PLCHK = 4 * 36e5;                 // confere a conta no servidor a cada 4 horas de uso
function planInit() {
  planLoad();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  const u = new URLSearchParams(location.search), pg = u.get('pagamento');
  const rf = (u.get('ref') || '').trim().toUpperCase();
  if (/^[A-Z0-9]{4,20}$/.test(rf)) {
    try { localStorage.setItem(PLR, rf); } catch (e) {}
    u.delete('ref');
    history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u.toString() : ''));
    if (!PL.token) setTimeout(() => { tab = 'pl'; render(); toast('Crie sua conta para ganhar desconto na primeira compra'); }, 300);
  }
  if (pg) { history.replaceState(null, '', location.pathname); tab = 'pl'; planPos(pg); }
  else if (!PL.token) {
    // Primeira visita: exibe a tela de boas-vindas com cadastro obrigatório.
    tab = 'pl';
    setTimeout(() => toast('Crie sua conta grátis e ganhe ' + PLANOS_CFG.testeDias + ' dias de teste com tudo liberado!'), 400);
  }
  else if (PL.token && Date.now() - PL.refAt > PLCHK) planRefresh(true).then(planAuto);
  else planAuto();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !PL.token) return;
    if (Date.now() - PL.refAt > PLCHK) planRefresh(true).then(planAuto); else planAuto();
  });
  // Verificação periódica com o servidor (plano, suspensão, aparelho). Sem internet, nada muda e o app segue offline.
  setInterval(() => { if (PL.token && navigator.onLine !== false && Date.now() - PL.refAt > PLCHK) planRefresh(true); }, 15 * 6e4);
}
