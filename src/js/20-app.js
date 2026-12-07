const K='estoque_loja_v1';
let db=null;
try{db=JSON.parse(localStorage.getItem(K))}catch(e){}
if(!db||!db.p||!db.m)db={p:{},m:[],s:{r:50,c:30,i:20},c:[]};
fixDb();
function fixDb(){
  if(!db.s)db.s={r:50,c:30,i:20};
  if(!Array.isArray(db.c))db.c=[];
  if(!Array.isArray(db.f))db.f=[];
  if(!Array.isArray(db.e))db.e=[];
  if(!db.s.tx)db.s.tx={m:'pct',v:0};
  if(!Array.isArray(db.k))db.k=[];
  if(!Array.isArray(db.v))db.v=[];
  if(!Array.isArray(db.a))db.a=[];
  if(!db.s.mq)db.s.mq={mode:'uni',u:0,b:[]};
  if(db.s.dv==null)db.s.dv=0;
  if(!db.s.pg)db.s.pg=10;
  if(db.s.snd==null)db.s.snd=true;
  if(db.s.vib==null)db.s.vib=true;
  if(db.s.fm==null)db.s.fm='';
  if(db.s.bf==null)db.s.bf=7;
  if(!db.s.am)db.s.am=12;
  if(db.s.av==null)db.s.av=false;
  if(db.s.bl==null)db.s.bl=0;
  if(db.s.bkp==null)db.s.bkp=false;
  if(!db.lc||Array.isArray(db.lc))db.lc={};
  if(!db.ph||Array.isArray(db.ph))db.ph={};
  if(!Array.isArray(db.pr))db.pr=[];
  if(!Array.isArray(db.ar))db.ar=[];
  if(!Array.isArray(db.rt))db.rt=[];
  if(!Array.isArray(db.aj))db.aj=[];
  if(!db.s.lz)db.s.lz=80;
  if(!db.s.theme)db.s.theme='auto';
  ['sn','sa','st','sc','logo'].forEach(k=>{if(db.s[k]==null)db.s[k]=''});
  Object.values(db.p).forEach(p=>{if(p.cat&&!db.c.includes(p.cat))db.c.push(p.cat);if(p.max==null)p.max=0;if(p.t==null)p.t=0;if(!Array.isArray(p.alt))p.alt=[]});
}
function need(){return Object.values(db.p).filter(p=>p.stock<=p.min)}
function buy(p){return Math.max((p.max||0)-p.stock,0)}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(db));planTouch();$('full').hidden=true}catch(e){$('full').hidden=false}};
const $=id=>document.getElementById(id);
const money=v=>(+v||0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let tt;function toast(t){const e=$('toast');e.textContent=t;e.style.display='block';clearTimeout(tt);tt=setTimeout(()=>e.style.display='none',2800)}

let tab='out',q='',sel=null,list=[],notfound=false,edit=null,per='d',pre='',cf='',pfc='',rc='',gx=null,gd='',cart=[],ck=ckNew(),kv='',kx=null,hg='m',qk=true,rcp='',bkPw='',lcs=null,ax='',aq='',jm=10,dv=null,lq='',pq='',pm=10,cq='',cm=10,vf='',vd='',vm=10,po='nome',co='nome',op={},lg=null;
const ICO={
  cart:'<path d="M1.5 2.5h3l2.4 11.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.5L21 6.5H5.3"/><path d="M5.5 6.5H21l-1.7 7.3a2 2 0 0 1-2 1.5H8.9a2 2 0 0 1-2-1.6z" fill="currentColor" fill-opacity=".28" stroke="none"/><circle cx="9.5" cy="20" r="1.7" fill="currentColor"/><circle cx="17.5" cy="20" r="1.7" fill="currentColor"/>',
  box:'<path d="M12 2.5 20.5 7v10L12 21.5 3.5 17V7z" fill="currentColor" fill-opacity=".28"/><path d="M3.5 7 12 11.5 20.5 7M12 11.5v10M7.6 4.8l8.5 4.5"/>',
  users:'<circle cx="9" cy="8" r="3.5" fill="currentColor" fill-opacity=".28"/><path d="M2.5 20v-1.5A4.5 4.5 0 0 1 7 14h4a4.5 4.5 0 0 1 4.5 4.5V20z" fill="currentColor" fill-opacity=".28"/><circle cx="17.5" cy="8.5" r="2.8"/><path d="M18 14a4 4 0 0 1 3.5 4v2"/>',
  chart:'<rect x="3" y="3" width="18" height="18" rx="3.5" fill="currentColor" fill-opacity=".18"/><rect x="6.6" y="12" width="2.7" height="6" rx=".9" fill="currentColor" stroke="none"/><rect x="10.7" y="8" width="2.7" height="10" rx=".9" fill="currentColor" stroke="none"/><rect x="14.8" y="5.5" width="2.7" height="12.5" rx=".9" fill="currentColor" stroke="none"/>',
  gear:'<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z" fill="currentColor" fill-opacity=".28"/><circle cx="12" cy="12" r="3.2"/>',
  camera:'<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" fill="currentColor" fill-opacity=".28"/><circle cx="12" cy="13" r="4"/>',
  bell:'<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9z" fill="currentColor" fill-opacity=".28"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="currentColor" fill-opacity=".28"/>',
  sun:'<circle cx="12" cy="12" r="5" fill="currentColor" fill-opacity=".28"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>'
};
const ico=(n,z)=>`<svg viewBox="0 0 24 24" width="${z||22}" height="${z||22}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[n]}</svg>`;
function tone(v,alert){const x=Math.round(v*100);return alert?(x>0?'bad':''):(x>0?'ok':x<0?'bad':'')}
const GR=[['cart','Vender',['out'],'#10b981'],['box','Estoque',['prod','in','aes','lst','cat'],'#f59e0b'],['users','Clientes',['cli'],'#3b82f6'],['chart','Relatórios',['pan','his','vnd','avs'],'#8b5cf6'],['gear','Gestão',['ges','cad','aj','bk','pl'],'#94a3b8']];
const LBL={out:'Vender',in:'Entrada',prod:'Produtos',cat:'Categorias',pan:'Painel',his:'Histórico',vnd:'Vendas',lst:'Lista de compras',aes:'Ajuste de estoque',avs:'Avisos',ges:'Resultado',cad:'Cadastros',aj:'Ajustes',bk:'Backup',pl:'Plano'};

/* ---------- câmera ---------- */
let ac=null,bt=null,stream=null,tm=null,zr=null,onCode=null,trk=null,zt=null,zi=0,tqOn=false,lastC='',lastT=0,lastN=0,skipC='',skipT=0;
const BC=['ean_13','ean_8','upc_a','code_128'],ZL=[2,3,1.5,4];
const zxFmt=r=>ZXing.BarcodeFormat[r.getBarcodeFormat()].toLowerCase();
function eanOk(c){const d=c.split('').map(Number),k=d.pop();return (10-d.reverse().reduce((t,x,i)=>t+x*(i%2?1:3),0)%10)%10===k}
function codeOk(c,f){if(f==='code_128')return c.length>=4;return /^\d+$/.test(c)&&c.length===({ean_13:13,ean_8:8,upc_a:12}[f]||0)&&eanOk(c)}
function camRead(c,f){
  const n=Date.now();
  if(!codeOk(c,f)||(c===skipC&&n-skipT<4000))return false;
  lastN=c===lastC&&n-lastT<1500?lastN+1:1;lastC=c;lastT=n;
  if(lastN<2)return false;
  got(c);return true;
}
function zxHints(){const m=new Map();m.set(ZXing.DecodeHintType.POSSIBLE_FORMATS,BC.map(k=>ZXing.BarcodeFormat[k.toUpperCase()]));m.set(ZXing.DecodeHintType.TRY_HARDER,true);return m}
function audioInit(){try{const A=window.AudioContext||window.webkitAudioContext;if(!ac&&A)ac=new A();if(ac&&ac.state==='suspended')ac.resume()}catch(e){}}
function beep(){
  if(!db.s.snd)return;audioInit();if(!ac)return;
  try{const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=1200;g.gain.value=.06;o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.09)}catch(e){}
}
function feedback(){beep();if(db.s.vib&&navigator.vibrate)navigator.vibrate(80)}
function banner(t,sub){const e=$('ban');e.innerHTML='<div>✓ '+esc(t)+'</div>'+(sub?'<small>'+esc(sub)+'</small>':'');e.style.display='block';clearTimeout(bt);bt=setTimeout(()=>{e.style.display='none'},2200)}
function camFail(){closeCam();toast('Câmera indisponível. Digite o código ou tire uma foto.')}
function camZoom(v){const z=$('zm'),c=Math.min(Math.max(v,+z.min),+z.max);z.value=c;if(trk)trk.applyConstraints({advanced:[{zoom:c}]}).catch(()=>{})}
function camTorch(){tqOn=!tqOn;if(trk)trk.applyConstraints({advanced:[{torch:tqOn}]}).catch(()=>{})}
async function camTune(){
  trk=stream.getVideoTracks()[0];
  const cp=(trk.getCapabilities&&trk.getCapabilities())||{};
  try{if(cp.focusMode&&cp.focusMode.includes('continuous'))await trk.applyConstraints({advanced:[{focusMode:'continuous'}]})}catch(e){}
  if(cp.zoom){const z=$('zm');z.min=cp.zoom.min;z.max=cp.zoom.max;z.step=cp.zoom.step||0.1;z.hidden=false;z.oninput=()=>{clearInterval(zt);camZoom(+z.value)};camZoom(ZL[0])}
  $('tq').hidden=!cp.torch;
}
async function openCam(cb){
  onCode=cb;lastC='';lastN=0;$('cam').hidden=false;audioInit();
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}}});
    const v=$('vid');v.srcObject=stream;await v.play();await camTune();
    zi=0;zt=setInterval(()=>{if(!$('zm').hidden){zi=(zi+1)%ZL.length;camZoom(ZL[zi])}},2500);
    if('BarcodeDetector' in window){
      const det=new BarcodeDetector({formats:BC});
      const loop=async()=>{if(!stream)return;try{const r=await det.detect(v);if(r.some(b=>camRead(b.rawValue,b.format)))return;}catch(e){}tm=setTimeout(loop,150)};
      loop();
    }else if(window.ZXing){
      zr=new ZXing.BrowserMultiFormatReader(zxHints());
      zr.decodeFromStream(stream,v,r=>{if(r)camRead(r.getText(),zxFmt(r))}).catch(camFail);
    }else throw 0;
  }catch(e){camFail()}
}
function closeCam(){
  clearTimeout(tm);clearInterval(zt);zt=null;tqOn=false;trk=null;
  if(stream){stream.getTracks().forEach(t=>t.stop());stream=null}
  if(zr){try{zr.reset()}catch(e){}zr=null}
  $('zm').hidden=true;$('tq').hidden=true;$('cam').hidden=true;
}
async function readCanvas(cv){
  try{
    if('BarcodeDetector' in window){const b=(await new BarcodeDetector({formats:BC}).detect(cv)).find(x=>codeOk(x.rawValue,x.format));return b?b.rawValue:''}
    if(window.ZXing){const r=await new ZXing.BrowserMultiFormatReader(zxHints()).decodeFromImageUrl(cv.toDataURL('image/jpeg',0.95));return codeOk(r.getText(),zxFmt(r))?r.getText():''}
  }catch(e){}
  return '';
}
async function decodeImg(f){
  const bm=await createImageBitmap(f),W=bm.width,H=bm.height;
  const tries=[[0,0,W,H,'none'],[0,0,W,H,'grayscale(1) contrast(1.8)'],[W*.1,H*.25,W*.8,H*.5,'grayscale(1) contrast(1.8)']];
  for(const [x,y,w,h,fl] of tries){
    const sc=Math.min(1,2000/Math.max(w,h)),cv=document.createElement('canvas');
    cv.width=Math.round(w*sc);cv.height=Math.round(h*sc);
    const cx=cv.getContext('2d');cx.filter=fl;cx.drawImage(bm,x,y,w,h,0,0,cv.width,cv.height);
    const c=await readCanvas(cv);if(c)return c;
  }
  return '';
}
async function camPhoto(inp){
  const f=inp.files[0];inp.value='';if(!f)return;
  toast('Lendo a foto...');
  const c=await decodeImg(f);
  if(c)got(c);else toast('Não consegui ler o código na foto. Chegue mais perto, com mais luz, ou digite o número.');
}
function got(c){closeCam();skipC=c;skipT=Date.now();feedback();if(onCode)onCode(c)}

/* ---------- navegação ---------- */
function go(t){
  // Sem conta: só a aba 'pl' é acessível.
  if(!PL.token&&t!=='pl'){tab='pl';render();setTimeout(()=>toast('Crie sua conta grátis para continuar — é rápido e gratuito!'),100);return;}
  tab=t;sel=null;list=[];notfound=false;q='';edit=null;cf='';rc='';gx=null;gd='';kv='';kx=null;rcp='';lq='';lcs=null;ax='';aq='';jm=pg();dv=null;bkPw='';pq='';pm=pg();cq='';cm=pg();vf='';vd='';vm=pg();lg=null;scrollTo(0,0);render();
}
function render(){
  const g=GR.find(x=>x[2].includes(tab));
  $('nav').innerHTML=GR.map(x=>`<button class="${x===g?'on':''}" onclick="go('${x[2][0]}')"><b style="color:${x[3]}">${ico(x[0],28)}</b>${x[1]}</button>`).join('');
  $('sub').innerHTML=g[2].length>1?g[2].map(t=>`<button class="${tab===t?'on':''}" onclick="go('${t}')">${LBL[t]}</button>`).join(''):'';
  $('app').innerHTML=tab==='out'||tab==='in'?viewMov(tab):tab==='prod'?viewProd():tab==='cat'?viewCat():tab==='cli'?viewCli():tab==='lst'?viewLst():tab==='aes'?viewAes():tab==='avs'?viewAvs():tab==='pan'?viewPan():tab==='his'?viewHis():tab==='vnd'?viewVnd():tab==='ges'?viewGes():tab==='cad'?viewCad():tab==='aj'?viewAj():tab==='pl'?viewPl():viewBk();
  {const pb=planBanner();if(pb)$('app').insertAdjacentHTML('afterbegin',pb)}
  const n=avCount();$('bn').textContent=n;$('bell').style.display=n?'inline-block':'none';
  if(lg)lgDraw();
  if(lcs&&lcs.k==='rec')lcVar();
  if(ax&&tab==='aes')ajVar();
  renderHead();
  uiSave();
  const f=$('q');if(f&&matchMedia('(pointer:fine)').matches)f.focus();
}

/* ---------- venda / entrada ---------- */
function viewMov(mode){
  const last=lastMov();
  let h=`${mode==='out'&&rcp?recHTML(rcp):''}<section class="card"><h2>${mode==='out'?'Registrar venda':'Registrar entrada'}</h2>
  <button class="btn pri wide" style="display:flex;align-items:center;justify-content:center;gap:10px;padding:16px;font-size:17px" onclick="openCam(buscar)">${ico('camera',24)} Escanear com a câmera</button>
  <div class="row"><input id="q" placeholder="Código ou nome do produto" value="${esc(q)}" onkeydown="if(event.key==='Enter')buscar()"><button class="btn" onclick="buscar()">Buscar</button></div>
  <select onchange="catPick(this.value)"><option value="">Ver produtos por categoria...</option>${cats().map(c=>`<option value="${esc(c)}" ${cf===c?'selected':''}>${esc(c)}</option>`).join('')}</select>${mode==='out'?`<label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" style="width:auto;margin:0" ${qk?'checked':''} onchange="qk=this.checked;render()"> Escanear já adiciona 1 unidade ao carrinho</label>`:''}`;
  if(notfound)h+=`<p class="bad">Produto não cadastrado.</p><button class="btn wide" onclick="newProd('${esc(q).replace(/'/g,'')}')">Cadastrar este produto</button>`;
  list.forEach(p=>h+=`<button class="item" data-c="${esc(p.code)}" onclick="pick(this.dataset.c)"><b>${esc(p.name)}</b><br><small>Estoque: ${p.stock} · ${money(p.price)}</small></button>`);
  if(sel&&db.p[sel]){
    const p=db.p[sel];
    h+=`<div class="item"><b>${esc(p.name)}</b><br><small>Código ${esc(p.code)} · Estoque: ${p.stock} · Custo ${money(p.cost)} · Venda ${money(p.price)}</small></div>
    <label>Quantidade</label><input id="qt" type="number" min="1" value="${mode==='in'&&buy(p)?buy(p):1}" inputmode="numeric">
    <label>${mode==='out'?'Preço de venda (unidade)':'Custo de compra (unidade)'}</label>
    <input id="pr" type="number" step="0.01" value="${mode==='out'?p.price:p.cost}" inputmode="decimal">
    <button class="btn pri wide" onclick="confirmMov('${mode}')">${mode==='out'?'Adicionar ao carrinho':'Confirmar entrada'}</button>`;
  }
  h+=`</section>`;
  if(mode==='out'&&cart.length)h+=cartHTML();
  else if(mode==='out'&&!rcp)h+=vazioHTML();
  if(last){const p=db.p[last.c];h+=`<section class="card"><small>Última movimentação: ${last.ty==='out'?'venda':'entrada'} de ${last.q} × ${esc(p?p.name:last.c)}</small><br><button class="btn del" onclick="undo()">Desfazer última</button></section>`}
  if(mode==='out'&&db.v.length)h+=`<button class="btn wide" onclick="go('vnd')">Últimas vendas e comprovantes</button>`;
  return h;
}
function lookup(c){
  const v=[c,'0'+c,c.replace(/^0+/,'')];
  return v.find(k=>db.p[k])||(Object.values(db.p).find(p=>(p.alt||[]).some(a=>v.includes(a)))||{}).code;
}
const mkProd=o=>({code:o.code,name:o.name,cat:o.cat||'',cost:o.cost||0,price:o.price||0,stock:o.stock||0,min:o.min||0,max:o.max||0,alt:o.alt||[],t:o.t==null?Date.now():o.t});
function codeTaken(c,except){return Object.values(db.p).find(p=>p.code!==except&&(p.code===c||(p.alt||[]).includes(c)))}
function buscar(c){
  q=String(c!==undefined?c:($('q')?$('q').value:q)).trim();if(!q)return;
  sel=null;list=[];notfound=false;
  cf='';const k=lookup(q);
  if(k&&tab==='out'&&qk){quickAdd(k,c!==undefined);return}
  if(k)sel=k;
  else{list=Object.values(db.p).filter(p=>p.name.toLowerCase().includes(q.toLowerCase())).sort(byName).slice(0,6);notfound=!list.length}
  render();
}
function pick(c){sel=c;list=[];render()}
function catPick(v){cf=v;sel=null;notfound=false;q='';list=v?Object.values(db.p).filter(p=>p.cat===v).sort(byName):[];render()}
function confirmMov(mode){
  const p=db.p[sel];if(!p)return;
  const n=parseInt($('qt').value),u=parseFloat($('pr').value);
  if(!(n>0)||!(u>=0))return toast('Confira quantidade e valor');
  if(mode==='out')return addCart(p,n,u);
  entrada(p,n,u);
  save();toast('Entrada registrada');sel=null;q='';list=[];if(cf)catPick(cf);else render();
}
function undo(){
  const m=lastMov();if(!m)return;
  if(m.s&&db.rt.some(r=>r.sale===m.s))return toast('Esta venda tem devolução. Não dá para desfazer.');
  if(m.s&&db.a.some(a=>a.sale===m.s&&a.pd))return toast('Há parcela paga desta venda. Não dá para desfazer.');
  const ids=m.s?db.m.filter(x=>x.s===m.s):[m];
  ids.forEach(x=>{const p=db.p[x.c];if(p)p.stock+=x.ty==='out'?x.q:-x.q;if(x.ty==='in'){const h=db.ph[x.c];if(h)h.pop();db.pr=db.pr.filter(y=>y.c!==x.c)}});
  db.m=db.m.filter(x=>!ids.includes(x));
  if(m.s){db.v=db.v.filter(v=>v.id!==m.s);db.a=db.a.filter(a=>a.sale!==m.s)}
  save();toast('Movimentação desfeita');render();
}

/* ---------- produtos ---------- */
function newProd(code){pre=code||'';tab='prod';edit='new';render()}
function viewProd(){
  if(edit){
    const n=edit==='new',p=n?{code:pre,name:'',cat:pfc,cost:'',price:'',stock:0,min:0,max:0,alt:[]}:db.p[edit];
    return `<section class="card"><h2>${n?'Novo produto':'Editar produto'}</h2>
    <label>Código de barras</label><div class="row"><input id="pc" value="${esc(p.code)}" ${n?'':'disabled'} inputmode="numeric">
    ${n?`<button class="btn" onclick="openCam(c=>{$('pc').value=c})">${ico('camera',20)}</button>`:''}</div>
    ${n?`<button class="btn wide" onclick="$('pc').value='INT'+Date.now().toString(36).toUpperCase().slice(-6)">Gerar código interno (sem código de barras)</button>`:''}
    <label>Códigos alternativos (se o código de barras mudar)</label><input id="pa" value="${esc((p.alt||[]).join(', '))}" placeholder="Separe por vírgula">
    <label>Nome</label><input id="pn" value="${esc(p.name)}">
    <label>Categoria</label><select id="pk"><option value="">Sem categoria</option>${cats().map(c=>`<option value="${esc(c)}" ${p.cat===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
    <div class="row"><input id="pcn" placeholder="Nova categoria (ex.: Bebidas)" onkeydown="if(event.key==='Enter'){event.preventDefault();prodCatNew()}"><button class="btn" onclick="prodCatNew()">+ Criar</button></div>
    <div class="grid"><div><label>Preço de compra</label><input id="pcost" type="number" step="0.01" value="${p.cost}" inputmode="decimal"></div>
    <div><label>Preço de venda</label><input id="ppr" type="number" step="0.01" value="${p.price}" inputmode="decimal"></div>
    <div><label>Estoque</label><input id="pst" type="number" value="${p.stock}" inputmode="numeric" ${n?'':'disabled'}></div>
    <div><label>Avisar quando chegar a</label><input id="pmin" type="number" value="${p.min}" inputmode="numeric"></div>
    <div><label>Estoque ideal (quanto quero ter)</label><input id="pmax" type="number" value="${p.max||0}" inputmode="numeric"></div></div>
    <p class="mu" style="margin:0 0 10px"><small>Exemplo: ideal 100 e aviso em 50. Ao chegar em 50, o app manda comprar 50.</small></p>
    ${n?'':`<button class="btn wide" data-c="${esc(p.code)}" onclick="ajOpen(this.dataset.c)">Ajustar estoque (contagem, perda, quebra)</button>`}
    ${!n&&(db.ph[p.code]||[]).length?`<h3>Últimas compras</h3>${(db.ph[p.code]||[]).slice(-5).reverse().map(h=>`<div class="rl"><span>${fd(h.t)} · ${h.q} un.</span><span>${money(h.u)}</span></div>`).join('')}`:''}
    ${n?'':`<div class="row">${del2('p'+edit,'delProd',[])}</div>`}
    <div class="bar"><button class="btn pri" style="flex:1" onclick="saveProd()">Salvar</button><button class="btn" style="flex:1" onclick="go('prod')">Cancelar</button></div></section>`;
  }
  const ps=Object.values(db.p).filter(p=>(!pfc||p.cat===pfc)&&(!pq||(p.name+' '+p.code).toLowerCase().includes(pq.toLowerCase()))).sort(PSORT[po][1]);
  return `<section class="card"><h2>Produtos (${ps.length})</h2>
  <button class="btn pri wide" onclick="newProd('')">+ Cadastrar produto</button>
  <input placeholder="Buscar por nome ou código" value="${esc(pq)}" onchange="pq=this.value;pm=pg();render()">
  ${sortSel(PSORT,po,'po=this.value;pm=pg();render()')}
  <div class="chips"><button class="chip ${pfc?'':'on'}" onclick="pfc='';render()">Todas</button>${cats().map(c=>`<button class="chip ${pfc===c?'on':''}" data-c="${esc(c)}" onclick="pfc=this.dataset.c;render()">${esc(c)}</button>`).join('')}</div>
  ${ps.slice(0,pm).map(p=>`<button class="item" data-c="${esc(p.code)}" onclick="edit=this.dataset.c;render()"><b>${esc(p.name)}</b> <small>${esc(p.cat)}</small><br><small>Estoque: <span class="${p.stock<=p.min?'bad':''}">${p.stock}</span> · Custo ${money(p.cost)} · Venda ${money(p.price)}</small></button>`).join('')||'<p class="mu">Nenhum produto ainda. Cadastre o primeiro.</p>'}${ps.length>pm?`<button class="btn wide" onclick="pm+=pg();render()">Ver mais (${ps.length-pm})</button>`:''}</section>`;
}
function saveProd(){
  const code=$('pc').value.trim(),name=$('pn').value.trim();
  if(!code||!name)return toast('Informe código e nome');
  if(edit==='new'&&codeTaken(code))return toast('Este código já está em uso por outro produto');
  if(edit==='new'&&!planGate('p'))return;
  const alt=[...new Set($('pa').value.split(/[\s,;]+/).filter(Boolean))].filter(a=>a!==code);
  const bad=alt.find(a=>codeTaken(a,code));if(bad)return toast('O código '+bad+' já pertence a outro produto.');
  db.p[code]=mkProd({code:code,name:name,cat:$('pk').value.trim(),cost:parseFloat($('pcost').value)||0,price:parseFloat($('ppr').value)||0,stock:edit==='new'?(parseInt($('pst').value)||0):db.p[code].stock,min:parseInt($('pmin').value)||0,max:parseInt($('pmax').value)||0,alt:alt,t:edit==='new'?Date.now():(db.p[code].t||0)});
  save();toast('Produto salvo');go('prod');
}
function delProd(){const pn=(db.p[edit]||{}).name;if(pn)db.m.forEach(m=>{if(m.c===edit&&!m.n)m.n=pn});delete db.p[edit];delete db.ph[edit];db.pr=db.pr.filter(x=>x.c!==edit);save();go('prod')}

/* ---------- categorias ---------- */
function viewCat(){
  const cnt=c=>Object.values(db.p).filter(p=>p.cat===c).length;
  const act=c=>rc===c?`<div class="row" style="margin:8px 0 0"><input id="rn" value="${esc(c)}"><button class="btn pri" data-c="${esc(c)}" onclick="renCat(this.dataset.c)">Salvar</button></div>`
    :`<div class="row" style="margin:8px 0 0">${gd==='c'+c?'':`<button class="btn" style="flex:1" data-c="${esc(c)}" onclick="rc=this.dataset.c;render()">Renomear</button>`}${del2('c'+c,'delCat',[c])}</div>`;
  return `<section class="card"><h2>Categorias</h2>
  <div class="row"><input id="nc" placeholder="Nova categoria (ex.: Brinquedos para criança)" onkeydown="if(event.key==='Enter')addCat()"><button class="btn pri" onclick="addCat()">Criar</button></div>
  ${cats().map(c=>`<div class="item"><b>${esc(c)}</b> <small>· ${cnt(c)} produtos</small>${act(c)}</div>`).join('')||'<p class="mu">Nenhuma categoria ainda. Crie a primeira.</p>'}</section>`;
}
function addCat(){
  const n=$('nc').value.trim();if(!n)return;
  if(db.c.some(c=>c.toLowerCase()===n.toLowerCase()))return toast('Esta categoria já existe');
  db.c.push(n);save();toast('Categoria criada');render();
}
function prodCatNew(){
  const i=$('pcn'),n=i.value.trim();if(!n)return;
  const ex=db.c.find(c=>c.toLowerCase()===n.toLowerCase()),nome=ex||n;
  if(!ex){db.c.push(n);save()}
  const s=$('pk');let o=[...s.options].find(x=>x.value===nome);
  if(!o){o=document.createElement('option');o.value=nome;o.textContent=nome;s.appendChild(o)}
  s.value=nome;i.value='';
  toast(ex?'Esta categoria já existia. Selecionada.':'Categoria criada e selecionada');
}
function renCat(c){
  const n=$('rn').value.trim();if(!n)return;
  if(n!==c&&db.c.some(x=>x.toLowerCase()===n.toLowerCase()))return toast('Já existe uma categoria com esse nome');
  db.c[db.c.indexOf(c)]=n;Object.values(db.p).forEach(p=>{if(p.cat===c)p.cat=n});
  if(pfc===c)pfc=n;rc='';save();render();
}
function delCat(c){
  db.c=db.c.filter(x=>x!==c);Object.values(db.p).forEach(p=>{if(p.cat===c)p.cat=''});
  if(pfc===c)pfc='';gd='';save();toast('Categoria excluída');render();
}

/* ---------- painel ---------- */
function start(p){
  const d=new Date();d.setHours(0,0,0,0);
  if(p==='w')d.setDate(d.getDate()-((d.getDay()+6)%7));
  if(p==='m')d.setDate(1);
  if(p==='y'){d.setMonth(0);d.setDate(1)}
  return d.getTime();
}
function setPlan(k,v){db.s[k]=parseFloat(v)||0;save();render()}
function viewPan(){
  const out=salesFrom(start(per)),{rev,lucro,itens}=totals(out);
  const by={};out.forEach(m=>by[m.c]=(by[m.c]||0)+m.q);
  const top=Object.entries(by).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const ps=Object.values(db.p);
  const lim=Date.now()-30*864e5;
  const idle=ps.filter(p=>p.stock>0&&!db.m.some(m=>m.ty==='out'&&m.q>0&&m.c===p.code&&m.t>lim));
  const vEst=ps.reduce((a,p)=>a+p.stock*p.cost,0);
  return `<section class="card">${perBar()}
  <div class="grid"><div class="kpi"><small>Faturamento</small><b>${money(rev)}</b></div>
  <div class="kpi ${tone(lucro)}"><small>Lucro</small><b class="${tone(lucro)}">${money(lucro)}</b></div>
  <div class="kpi"><small>Itens vendidos</small><b>${itens}</b></div>
  <div class="kpi"><small>Dinheiro em estoque (custo)</small><b>${money(vEst)}</b></div>
  <div class="kpi"><small>A receber de clientes</small><b>${money(owed())}</b></div>
  <div class="kpi ${tone(late(),1)}"><small>Em atraso</small><b class="${tone(late(),1)}">${money(late())}</b></div></div></section>
  ${dt('pmv','Mais vendidos')}${top.map(t=>`<div>${esc(db.p[t[0]]?db.p[t[0]].name:t[0])} <small>· ${t[1]} un.</small></div>`).join('')||'<p class="mu">Sem vendas no período.</p>'}</details>
  ${dt('ppa','Parados há 30 dias ou mais ('+idle.length+')')}${idle.slice(0,10).map(p=>`<div>${esc(p.name)} <small>· ${p.stock} un.</small></div>`).join('')||'<p class="mu">Nenhum.</p>'}</details>`;
}

/* ---------- gestão ---------- */
const SUG=['Aluguel','Luz','Água','Internet','Contador','Pró-labore','Embalagens e sacolas','Propaganda','Manutenção','Frete de compra'];
function perBar(){return `<div class="row">${[['d','Hoje'],['w','Semana'],['m','Mês'],['y','Ano']].map(x=>`<button class="btn ${per===x[0]?'pri':''}" style="flex:1" onclick="per='${x[0]}';render()">${x[1]}</button>`).join('')}</div>`}
function salesFrom(s){return db.m.filter(m=>m.ty==='out'&&m.t>=s)}
function totals(out){const rev=out.reduce((a,m)=>a+m.q*m.u,0),cost=out.reduce((a,m)=>a+m.q*(m.cu||0),0);return{rev:rev,cost:cost,lucro:rev-cost,itens:out.reduce((a,m)=>a+m.q,0)}}
function factor(p){return p==='d'?12/365:p==='w'?12/52:p==='m'?1:new Date().getMonth()+1}
function result(p){
  const s=start(p),t=totals(salesFrom(s)),k=factor(p),tx=db.s.tx;
  const folha=db.f.reduce((a,f)=>a+f.v,0)*k;
  const fixas=db.e.filter(e=>e.r).reduce((a,e)=>a+e.v,0)*k;
  const avul=db.e.filter(e=>!e.r&&e.t>=s).reduce((a,e)=>a+e.v,0);
  const imp=tx.m==='pct'?t.rev*tx.v/100:tx.v*k;
  const taxa=db.v.filter(v=>v.t>=s).reduce((a,v)=>a+(v.fee||0),0);
  const perda=Math.max(0,-db.aj.filter(x=>x.t>=s&&x.mot!=='erro').reduce((a,x)=>a+x.dif*x.cost,0));
  const desp=folha+fixas+avul+imp+taxa+perda;
  return Object.assign({},t,{folha:folha,fixas:fixas,avul:avul,imp:imp,taxa:taxa,perda:perda,desp:desp,liq:t.lucro-desp});
}
const ld=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function setTx(k,v){db.s.tx[k]=k==='v'?(parseFloat(v)||0):v;save();render()}
function gEdit(k,id){gx={k:k,id:id};render()}
function gRemove(k,id){db[k]=db[k].filter(x=>x.id!==id);gd='';save();toast('Excluído');render()}
function gSave(){
  const k=gx.k,id=gx.id||('x'+Date.now().toString(36));
  const name=$('g_n').value.trim(),v=parseFloat($('g_v').value);
  if(!name||!(v>=0))return toast('Informe nome e valor');
  if(!gx.id&&(k==='f'||k==='e')&&!planGate(k))return;
  let o;
  if(k==='f')o={id:id,name:name,v:v,days:$('g_days').value.trim(),h1:$('g_h1').value,h2:$('g_h2').value};
  else{const fix=$('g_t').value==='m',d=$('g_dt').value;o={id:id,name:name,v:v,r:fix,t:fix?0:(d?new Date(d+'T12:00:00').getTime():Date.now())}}
  const i=db[k].findIndex(x=>x.id===id);
  if(i<0)db[k].push(o);else db[k][i]=o;
  save();toast('Salvo');gx=null;render();
}
function gItem(k,o){
  const sub=k==='f'?[o.days,(o.h1||o.h2)?(o.h1||'')+'–'+(o.h2||''):''].filter(Boolean).join(' · '):(o.r?'Fixa mensal':'Avulsa em '+fd(o.t));
  const key=k+o.id,acts=(gd===key?'':`<button class="btn" style="flex:1" data-k="${k}" data-i="${o.id}" onclick="gEdit(this.dataset.k,this.dataset.i)">Editar</button>`)+del2(key,'gRemove',[k,o.id]);
  return `<div class="item"><b>${esc(o.name)}</b> <small>· ${money(o.v)}${k==='f'||o.r?'/mês':''}</small><br><small>${esc(sub)}</small><div class="row" style="margin:8px 0 0">${acts}</div></div>`;
}
function gForm(){
  const k=gx.k,isF=k==='f',o=gx.id?db[k].find(x=>x.id===gx.id):{};
  return `<section class="card"><h2>${gx.id?'Editar':'Novo'} ${isF?'funcionário':'despesa'}</h2>
  ${!isF&&!gx.id?`<div class="chips">${SUG.map(s=>`<button class="chip" data-n="${s}" onclick="$('g_n').value=this.dataset.n">${s}</button>`).join('')}</div>`:''}
  <label>Nome</label><input id="g_n" value="${esc(o.name||'')}">
  <label>Valor (R$)${isF?' por mês':''}</label><input id="g_v" type="number" step="0.01" inputmode="decimal" value="${o.v==null?'':o.v}">
  ${isF?`<label>Dias de trabalho</label><input id="g_days" value="${esc(o.days||'')}" placeholder="Ex.: Seg a Sáb">
  <div class="grid"><div><label>Entrada</label><input id="g_h1" type="time" value="${o.h1||''}"></div><div><label>Saída</label><input id="g_h2" type="time" value="${o.h2||''}"></div></div>`
  :`<label>Tipo</label><select id="g_t" onchange="$('g_dtw').style.display=this.value==='m'?'none':'block'"><option value="m" ${o.r!==false?'selected':''}>Fixa (todo mês)</option><option value="u" ${o.r===false?'selected':''}>Avulsa (uma vez)</option></select>
  <div id="g_dtw" style="display:${o.r===false?'block':'none'}"><label>Data</label><input id="g_dt" type="date" value="${ld(o.r===false?o.t:Date.now())}"></div>`}
  <div class="bar"><button class="btn pri" style="flex:1" onclick="gSave()">Salvar</button><button class="btn" style="flex:1" onclick="gx=null;render()">Cancelar</button></div></section>`;
}
function viewGes(){
  const r=result(per),S=db.s,pl=k=>money(Math.max(r.liq,0)*S[k]/100),soma=(+S.r||0)+(+S.c||0)+(+S.i||0);
  return `<section class="card"><h2>Resultado da loja</h2>${perBar()}
  <div class="grid"><div class="kpi"><small>Faturamento</small><b>${money(r.rev)}</b></div>
  <div class="kpi"><small>Custo dos produtos</small><b>${money(r.cost)}</b></div>
  <div class="kpi"><small>Lucro bruto</small><b>${money(r.lucro)}</b></div>
  <div class="kpi"><small>Despesas</small><b>${money(r.desp)}</b></div></div>
  <div class="kpi ${tone(r.liq)}" style="margin-top:8px"><small>Sobra da loja (resultado)</small><b class="${tone(r.liq)}">${money(r.liq)}</b></div>
  <div style="margin-top:10px">${[['Funcionários',r.folha],['Despesas fixas',r.fixas],['Despesas avulsas',r.avul],['Imposto',r.imp],['Taxas de cartão',r.taxa],['Perdas e quebras',r.perda]].map(x=>`<div class="rl"><span>${x[0]}</span><span>${money(x[1])}</span></div>`).join('')}<p class="mu" style="margin:6px 0 0"><small>Funcionários e despesas fixas são rateados pelo período.</small></p></div>
  ${adv()?`<h3>Divisão da sobra</h3>
  <div class="g3"><div><label>Reposição %</label><input type="number" value="${S.r}" onchange="setPlan('r',this.value)"></div>
  <div><label>Caixa e reserva %</label><input type="number" value="${S.c}" onchange="setPlan('c',this.value)"></div>
  <div><label>Investir %</label><input type="number" value="${S.i}" onchange="setPlan('i',this.value)"></div></div>
  <div class="g3"><div class="kpi"><b>${pl('r')}</b></div><div class="kpi"><b>${pl('c')}</b></div><div class="kpi"><b>${pl('i')}</b></div></div>
  ${soma===100?'':`<p class="bad"><small>Os percentuais somam ${soma}%. O ideal é 100%.</small></p>`}
  <p class="mu"><small>Apoio de organização, não é recomendação financeira.</small></p>`:''}
  <button class="btn wide" style="margin-top:10px" onclick="go('cad')">Cadastrar funcionários, despesas e imposto</button></section>`;
}

/* ---------- carrinho e crediário ---------- */
function ckNew(){return{pay:'v',cli:'',cs:'',n:1,per:'m',due:'',fee:null,rep:false,band:'',dk:'%',dv:null,en:0}}
function ckSet(k,v){
  if(k==='n')ck.n=Math.max(1,Math.floor(parseFloat(v))||1);
  else if(k==='fee'||k==='dv'||k==='en')ck[k]=v===''?null:(parseFloat(v)||0);
  else ck[k]=v;
  if(k==='dk'&&ck.dv==null)ck.dv=0;
  if(k==='n'||k==='band')ck.fee=null;
  render();
}
function cartDisc(T){const S=db.s;const d=ck.dv==null?(ck.pay==='v'?T*(S.dv||0)/100:0):(ck.dk==='%'?T*ck.dv/100:ck.dv);return Math.min(Math.max(d,0),T)}
function defRate(){const m=db.s.mq;if(m.mode==='tab'){const b=m.b.find(x=>x.n===ck.band);return b?(b.r[Math.max(1,Math.floor(ck.n)||1)-1]||0):0}return m.u||0}
function ckRate(){return ck.fee!=null?ck.fee:defRate()}
function inCart(c){return cart.filter(i=>i.c===c).reduce((a,i)=>a+i.q,0)}
function stockOk(p,n){const h=inCart(p.code);if(h+n<=p.stock)return true;toast('Estoque insuficiente: há '+p.stock+(h?' (já no carrinho: '+h+')':'')+'.');return false}
function quickAdd(k,cam){
  const p=db.p[k];q='';
  if(!stockOk(p,1)){render();return}
  const it=cart.find(i=>i.c===k);
  if(it)it.q+=1;else cart.push({c:k,q:1,u:p.price});
  if(!cam)feedback();
  banner(p.name,'No carrinho: '+inCart(k)+' un.');render();
  if(cam)setTimeout(()=>{if(tab==='out'&&qk&&$('cam').hidden)openCam(buscar)},1200);
}
function cartQty(i,d){const it=cart[i],p=db.p[it.c];if(d>0&&p&&!stockOk(p,1))return;it.q+=d;if(it.q<1)cart.splice(i,1);render()}
function cartTotal(){return cart.reduce((a,i)=>a+i.q*i.u,0)}
function firstDue(){const d=new Date();if(ck.per==='w')d.setDate(d.getDate()+7);else d.setMonth(d.getMonth()+1);return d.getTime()}
function payInfo(){
  const T=cartTotal(),dc=cartDisc(T),N=T-dc,n=Math.max(1,Math.floor(ck.n)||1),rate=ckRate();
  const en=ck.pay==='a'?Math.min(Math.max(ck.en||0,0),N):0;
  const o={T:T,dc:dc,N:N,en:en,fin:N-en,n:n,ch:N,exp:0,rate:0};
  if(ck.pay==='c'&&rate>0&&rate<100){o.rate=rate;o.ch=ck.rep?N/(1-rate/100):N;o.exp=ck.rep?0:N*rate/100}
  return o;
}
function owed(cid){return db.a.filter(a=>!a.pd&&(!cid||a.cli===cid)).reduce((x,a)=>x+a.v,0)}
function overdue(){const n=Date.now();return db.a.filter(a=>!a.pd&&a.due<n)}
function late(id){return overdue().filter(a=>!id||a.cli===id).reduce((x,a)=>x+a.v,0)}
function addCart(p,n,u){
  if(!stockOk(p,n))return;
  cart.push({c:p.code,q:n,u:u});
  toast('Adicionado ao carrinho');sel=null;q='';list=[];if(cf)catPick(cf);else render();
}
function cartDel(i){cart.splice(i,1);render()}
function cartClear(){cart=[];ck=ckNew();render()}
function vazioHTML(){
  const d=start('d'),n=db.v.filter(v=>v.t>=d).length;
  return `<section class="card" style="text-align:center"><div style="color:var(--mu);margin-bottom:6px">${ico('cart',32)}</div><b>Carrinho vazio</b><p class="mu" style="margin:4px 0 12px"><small>Escaneie um produto para começar a venda.</small></p><div class="kpi"><small>Vendido hoje (${n} ${n===1?'venda':'vendas'})</small><b>${money(totals(salesFrom(d)).rev)}</b></div></section>`;
}
function cartHTML(){
  const P=payInfo(),lab=ck.per==='w'?'semanal':'mensal';
  const rows=cart.map((i,x)=>{const p=db.p[i.c];return `<div class="item"><b>${esc(p?p.name:i.c)}</b> <small>· ${money(i.u)} un. = ${money(i.q*i.u)}</small><div class="row" style="margin:6px 0 0"><button class="btn" onclick="cartQty(${x},-1)">−</button><button class="btn" style="flex:1" disabled>${i.q}</button><button class="btn" onclick="cartQty(${x},1)">+</button><button class="btn del" onclick="cartDel(${x})">Remover</button></div></div>`}).join('');
  let ex='';
  if(ck.pay==='c')ex=`${db.s.mq.mode==='tab'&&db.s.mq.b.length?`<label>Bandeira</label><select onchange="ckSet('band',this.value)"><option value="">Escolha</option>${db.s.mq.b.map(b=>`<option ${ck.band===b.n?'selected':''}>${esc(b.n)}</option>`).join('')}</select>`:''}<div class="grid"><div><label>Parcelas</label><input type="number" min="1" max="12" inputmode="numeric" value="${ck.n}" onchange="ckSet('n',this.value)"></div><div><label>Taxa (%)</label><input type="number" step="0.01" inputmode="decimal" value="${ckRate()}" onchange="ckSet('fee',this.value)"></div></div>
  <label style="display:flex;gap:8px;align-items:center"><input type="checkbox" style="width:auto;margin:0" ${ck.rep?'checked':''} onchange="ckSet('rep',this.checked)"> Repassar a taxa ao cliente</label>
  <p class="mu"><small>Cliente paga ${money(P.ch)} em ${P.n}× de ${money(P.ch/P.n)}${P.exp?` · taxa absorvida ${money(P.exp)} (entra como despesa)`:''}</small></p>`;
  if(ck.pay==='a')ex=`<label>Cliente</label><input placeholder="Buscar pelo nome" value="${esc(ck.cs||'')}" onchange="ckSet('cs',this.value)"><select onchange="ckSet('cli',this.value)"><option value="">Escolha o cliente</option>${db.k.filter(c=>ck.cli===c.id||c.name.toLowerCase().includes((ck.cs||'').toLowerCase())).sort(byName).map(c=>`<option value="${c.id}" ${ck.cli===c.id?'selected':''}>${esc(c.name)}${owed(c.id)?' (deve '+money(owed(c.id))+')':''}</option>`).join('')}</select>${ckNewCliHTML()}
  <div class="grid"><div><label>Parcelas</label><input type="number" min="1" inputmode="numeric" value="${ck.n}" onchange="ckSet('n',this.value)"></div><div><label>Periodicidade</label><select onchange="ckSet('per',this.value)"><option value="m" ${ck.per==='m'?'selected':''}>Mensal</option><option value="w" ${ck.per==='w'?'selected':''}>Semanal</option></select></div></div>
  <label>Primeiro vencimento</label><input type="date" value="${ck.due||ld(firstDue())}" onchange="ckSet('due',this.value)">
  <label>Entrada paga agora (R$)</label><input type="number" step="0.01" inputmode="decimal" value="${ck.en||''}" onchange="ckSet('en',this.value)">
  <p class="mu"><small>${P.n}× de ${money(P.fin/P.n)} (${lab})${P.en?' · entrada '+money(P.en):''}</small></p>`;
  return `<section class="card"><h2>Carrinho</h2>${rows}<div class="kpi"><small>Subtotal</small><b>${money(P.T)}</b></div>
  <div class="grid" style="margin-top:8px"><div><label>Desconto</label><input type="number" step="0.01" inputmode="decimal" value="${ck.dv==null?(ck.pay==='v'&&db.s.dv?db.s.dv:''):ck.dv}" onchange="ckSet('dv',this.value)"></div><div><label>Tipo</label><select onchange="ckSet('dk',this.value)"><option value="%" ${ck.dk==='%'?'selected':''}>%</option><option value="$" ${ck.dk==='$'?'selected':''}>R$</option></select></div></div>
  <div class="kpi"><small>Total a pagar${P.dc>0?' (desconto de '+money(P.dc)+')':''}</small><b>${money(P.N)}</b></div>
  <label style="margin-top:8px">Forma de pagamento</label><select onchange="ckSet('pay',this.value)"><option value="v" ${ck.pay==='v'?'selected':''}>À vista (dinheiro, Pix, débito)</option><option value="c" ${ck.pay==='c'?'selected':''}>Cartão de crédito</option><option value="a" ${ck.pay==='a'?'selected':''}>Crediário (talão)</option></select>${ex}
  <button class="btn pri wide" onclick="checkout()">Finalizar venda</button><button class="btn wide" onclick="cartClear()">Esvaziar carrinho</button></section>`;
}
function ckNewCliHTML(){
  if(!ck.nc){
    const t=(ck.cs||'').trim(),achou=t&&db.k.some(c=>c.name.toLowerCase().includes(t.toLowerCase()));
    return `<button class="btn wide" onclick="ckNewCli(true)">${t&&!achou?'+ Cadastrar “'+esc(t)+'”':'+ Novo cliente'}</button>`;
  }
  return `<div class="item"><b>Novo cliente</b><label>Nome</label><input id="nc_n" value="${esc(ck.cs||'')}"><label>Telefone</label><input id="nc_t" type="tel" inputmode="tel"><label>Limite de crédito (R$, opcional)</label><input id="nc_l" type="number" step="0.01" inputmode="decimal"><div class="row" style="margin-top:8px"><button class="btn pri" style="flex:1" onclick="ckSaveCli()">Salvar e usar</button><button class="btn" style="flex:1" onclick="ckNewCli(false)">Cancelar</button></div></div>`;
}
function ckNewCli(on){ck.nc=!!on;render()}
function ckSaveCli(){
  const name=$('nc_n').value.trim();if(!name)return toast('Informe o nome do cliente');
  const dup=db.k.find(c=>c.name.toLowerCase()===name.toLowerCase());
  if(dup){ck.cli=dup.id;ck.nc=false;ck.cs='';toast('Este cliente já existia. Selecionado.');render();return}
  if(!planGate('k'))return;
  const o={id:'k'+Date.now().toString(36),name:name,tel:$('nc_t').value.trim(),lim:parseFloat($('nc_l').value)||0};
  db.k.push(o);save();ck.cli=o.id;ck.nc=false;ck.cs='';toast('Cliente cadastrado');render();
}
function checkout(){
  if(!cart.length)return;
  const P=payInfo();
  for(const c of new Set(cart.map(i=>i.c))){const p=db.p[c];if(!p||inCart(c)>p.stock)return toast('Estoque insuficiente: '+(p?p.name:c))}
  let cli='';
  if(ck.pay==='a'){
    cli=ck.cli;if(!cli)return toast('Escolha o cliente');
    const cl=cliBy(cli);
    if(cl&&cl.lim>0&&owed(cli)+P.fin>cl.lim)return toast('Passa do limite do cliente ('+money(cl.lim)+'). Deve '+money(owed(cli))+'.');
    if(P.fin>0&&!planGate('cred',cli))return;
  }
  const id='v'+Date.now().toString(36),now=Date.now();
  const f=P.T>0?P.N/P.T:1;
  cart.forEach(i=>{const p=db.p[i.c];p.stock-=i.q;db.m.push({t:now,c:i.c,ty:'out',q:i.q,u:Math.round(i.u*f*10000)/10000,cu:p.cost,s:id})});
  db.v.push({id:id,t:now,sub:P.T,dc:P.dc,total:P.N,ch:P.ch,en:P.en,pay:ck.pay,cli:cli,fee:P.exp,n:P.n,rate:P.rate,band:ck.band,items:cart.map(i=>({n:(db.p[i.c]||{}).name||i.c,q:i.q,u:i.u}))});
  if(ck.pay==='a'&&P.fin>0){
    const a=(ck.due||ld(firstDue())).split('-').map(Number),n=P.n,each=Math.round(P.fin/n*100)/100;
    for(let i=0;i<n;i++){
      const t=new Date(a[0],a[1]-1,a[2],23,59,59);
      if(ck.per==='w')t.setDate(t.getDate()+7*i);else t.setMonth(t.getMonth()+i);
      db.a.push({id:id+'_'+i,sale:id,cli:cli,i:i+1,of:n,due:t.getTime(),v:i===n-1?Math.round((P.fin-each*(n-1))*100)/100:each,pd:0});
    }
  }
  save();toast('Venda registrada');rcp=id;cart=[];ck=ckNew();q='';sel=null;list=[];if(cf)catPick(cf);else render();
}

/* ---------- clientes ---------- */
function payInst(id,on){const a=db.a.find(x=>x.id===id);if(!a)return;a.pd=on?Date.now():0;save();render()}
const AZ=(a,b)=>a.localeCompare(b,'pt-BR',{sensitivity:'base',numeric:true});
const byName=(a,b)=>AZ(a.name,b.name);
const cats=()=>db.c.slice().sort(AZ);
const kdate=c=>parseInt(c.id.slice(1),36)||0;
const PSORT={nome:['Nome (A–Z)',byName],recente:['Mais recentes',(a,b)=>b.t-a.t||byName(a,b)],estoque:['Estoque (menor primeiro)',(a,b)=>a.stock-b.stock||byName(a,b)]};
const CSORT={nome:['Nome (A–Z)',byName],deve:['Quem deve mais',(a,b)=>owed(b.id)-owed(a.id)||byName(a,b)],recente:['Mais recentes',(a,b)=>kdate(b)-kdate(a)]};
function pg(){return db.s.pg||10}
function adv(){return !!db.s.av}
function sortSel(M,cur,js){return `<select onchange="${js}">${Object.entries(M).map(([k,v])=>`<option value="${k}" ${cur===k?'selected':''}>${v[0]}</option>`).join('')}</select>`}
function cliBy(id){return db.k.find(c=>c.id===id)}
function viewCli(){
  if(kx)return cliForm();
  if(kv&&cliBy(kv))return cliDetail(kv);
  const cl=db.k.filter(c=>!cq||c.name.toLowerCase().includes(cq.toLowerCase())).sort(CSORT[co][1]);
  return `<section class="card"><h2>Clientes (${cl.length})</h2>
  <div class="grid"><div class="kpi"><small>A receber</small><b>${money(owed())}</b></div><div class="kpi ${tone(late(),1)}"><small>Em atraso</small><b class="${tone(late(),1)}">${money(late())}</b></div></div>
  <button class="btn pri wide" style="margin-top:10px" onclick="kx={id:''};render()">+ Cadastrar cliente</button>
  <input placeholder="Buscar cliente" value="${esc(cq)}" onchange="cq=this.value;cm=pg();render()">
  ${sortSel(CSORT,co,'co=this.value;cm=pg();render()')}
  ${cl.slice(0,cm).map(c=>`<button class="item" data-i="${c.id}" onclick="kv=this.dataset.i;render()"><b>${esc(c.name)}</b> <small>${esc(c.tel||'')}</small><br><small>Deve ${money(owed(c.id))}${overdue().some(a=>a.cli===c.id)?' · <span class="bad">parcela em atraso</span>':soon().some(a=>a.cli===c.id)?' · vence em breve':''}</small></button>`).join('')||'<p class="mu">Nenhum cliente cadastrado.</p>'}${cl.length>cm?`<button class="btn wide" onclick="cm+=pg();render()">Ver mais (${cl.length-cm})</button>`:''}</section>`;
}
function cliForm(){
  const o=kx.id?cliBy(kx.id):{};
  return `<section class="card"><h2>${kx.id?'Editar':'Novo'} cliente</h2>
  <label>Nome</label><input id="k_n" value="${esc(o.name||'')}">
  <label>Telefone</label><input id="k_t" type="tel" inputmode="tel" value="${esc(o.tel||'')}">
  <label>Limite de crédito (R$, opcional)</label><input id="k_l" type="number" step="0.01" inputmode="decimal" value="${o.lim||''}">
  <div class="bar"><button class="btn pri" style="flex:1" onclick="cliSave()">Salvar</button><button class="btn" style="flex:1" onclick="kx=null;render()">Cancelar</button></div></section>`;
}
function cliSave(){
  const name=$('k_n').value.trim();if(!name)return toast('Informe o nome');
  if(!kx.id&&!planGate('k'))return;
  const o={id:kx.id||('k'+Date.now().toString(36)),name:name,tel:$('k_t').value.trim(),lim:parseFloat($('k_l').value)||0};
  const i=db.k.findIndex(c=>c.id===o.id);
  if(i<0)db.k.push(o);else db.k[i]=o;
  save();toast('Salvo');kx=null;render();
}
function cliDel(id){
  if(owed(id))return toast('Cliente ainda deve. Receba as parcelas antes.');
  db.k=db.k.filter(c=>c.id!==id);db.a=db.a.filter(a=>a.cli!==id);gd='';kv='';save();toast('Cliente excluído');render();
}
function extText(id){
  const c=cliBy(id);
  const L=['EXTRATO - '+c.name,'Deve: '+money(owed(id)),'','PARCELAS'];
  db.a.filter(a=>a.cli===id).sort((a,b)=>a.due-b.due).forEach(a=>L.push(a.i+'/'+a.of+' - '+money(a.v)+' - vence '+fd(a.due)+' - '+(a.pd?'paga em '+fd(a.pd):'em aberto')));
  L.push('','COMPRAS');
  db.v.filter(v=>v.cli===id).sort((a,b)=>a.t-b.t).forEach(v=>L.push(fd(v.t)+' - '+money(v.total)+' - '+v.items.map(i=>i.q+'x '+i.n).join(', ')));
  return L.join('\n');
}
function cliCopy(){const x=$('k_x');if(x)x.select();copyTxt(extText(kv),'Extrato copiado')}
function cliDetail(id){
  const c=cliBy(id),now=Date.now();
  const st=a=>a.pd?`<span class="ok">paga em ${fd(a.pd)}</span>`:(a.due<now?'<span class="bad">em atraso</span>':'em aberto');
  const rows=db.a.filter(a=>a.cli===id).sort((a,b)=>a.due-b.due).map(a=>`<div class="item"><b>Parcela ${a.i}/${a.of}</b> · ${money(a.v)}<br><small>Vence ${fd(a.due)} · ${st(a)}</small><div class="row np" style="margin:8px 0 0"><button class="btn ${a.pd?'':'pri'}" style="flex:1" data-i="${a.id}" onclick="payInst(this.dataset.i,${a.pd?'false':'true'})">${a.pd?'Desfazer pagamento':'Receber'}</button></div></div>`).join('')||'<p class="mu">Sem parcelas.</p>';
  const buys=db.v.filter(v=>v.cli===id).sort((a,b)=>b.t-a.t).map(v=>`<div class="item"><b>${fd(v.t)}</b> · ${money(v.total)}<br><small>${itx(v)}</small><div class="np"><button class="btn" style="margin-top:6px" data-i="${v.id}" onclick="showRec(this.dataset.i)">Comprovante</button></div></div>`).join('')||'<p class="mu">Sem compras.</p>';
  return `<section class="card np"><button class="btn" onclick="kv='';render()">← Clientes</button></section>
  <section class="card"><h2>${esc(c.name)}</h2><small>${esc(c.tel||'')}${c.lim?' · limite '+money(c.lim):''}</small>
  <div class="grid" style="margin-top:8px"><div class="kpi"><small>Deve</small><b>${money(owed(id))}</b></div><div class="kpi ${tone(late(id),1)}"><small>Em atraso</small><b class="${tone(late(id),1)}">${money(late(id))}</b></div></div>
  <div class="np"><div class="row" style="margin-top:10px"><button class="btn" style="flex:1" onclick="window.print()">Imprimir / PDF</button><button class="btn" style="flex:1" onclick="cliCopy()">Copiar extrato</button></div>
  <div class="row"><button class="btn" style="flex:1" data-i="${id}" onclick="extWa(this.dataset.i)">Enviar extrato</button><button class="btn" style="flex:1" data-i="${id}" onclick="cobWa(this.dataset.i)">Cobrar pelo WhatsApp</button></div>
  <textarea id="k_x" rows="5" readonly>${esc(extText(id))}</textarea>
  <div class="row"><button class="btn" style="flex:1" data-i="${id}" onclick="kx={id:this.dataset.i};render()">Editar</button>${del2('k'+id,'cliDel',[id])}</div></div></section>
  <section class="card"><h2>Parcelas</h2>${rows}</section>
  <section class="card"><h2>Compras</h2>${buys}</section>`;
}

/* ---------- histórico e decisão de compra ---------- */
const MES=['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez'];
function buckets(g){
  const out=[],d=new Date();
  for(let i=11;i>=0;i--){
    let s,e,lab;
    if(g==='m'){s=new Date(d.getFullYear(),d.getMonth()-i,1);e=new Date(d.getFullYear(),d.getMonth()-i+1,1);lab=MES[s.getMonth()]}
    else if(g==='w'){s=new Date(d.getFullYear(),d.getMonth(),d.getDate()-((d.getDay()+6)%7)-7*i);e=new Date(s.getFullYear(),s.getMonth(),s.getDate()+7);lab=String(s.getDate()).padStart(2,'0')+'/'+String(s.getMonth()+1).padStart(2,'0')}
    else{if(i>4)continue;s=new Date(d.getFullYear()-i,0,1);e=new Date(d.getFullYear()-i+1,0,1);lab=String(s.getFullYear())}
    out.push({lab:lab,s:s.getTime(),e:e.getTime()});
  }
  return out;
}
function bars(labs,A,B){
  const W=320,H=150,n=labs.length,mx=Math.max(1,...A,...B),bw=W/n;
  let s=`<svg viewBox="0 0 ${W} ${H+18}" style="width:100%;height:auto">`;
  labs.forEach((l,i)=>{
    const ha=A[i]/mx*H,hb=Math.max(B[i],0)/mx*H,w=bw*0.38,x=i*bw+bw*0.1;
    s+=`<rect x="${x}" y="${H-ha}" width="${w}" height="${ha}" rx="2" fill="var(--ac)"/><rect x="${x+w+1}" y="${H-hb}" width="${w}" height="${hb}" rx="2" fill="var(--mu)"/><text x="${i*bw+bw/2}" y="${H+13}" font-size="9" text-anchor="middle" fill="var(--mu)">${l}</text>`;
  });
  return s+'</svg>';
}
function viewHis(){
  const bk=buckets(hg),all=salesFrom(bk[0].s),A=[],B=[];
  bk.forEach(b=>{const t=totals(db.m.filter(m=>m.ty==='out'&&m.t>=b.s&&m.t<b.e)),a=arIn(b.s,b.e);A.push(t.rev+a.reduce((x,y)=>x+y.rev,0));B.push(t.lucro+a.reduce((x,y)=>x+y.rev-y.cost,0))});
  const mo=Array(12).fill(0);
  db.m.filter(m=>m.ty==='out').forEach(m=>{mo[new Date(m.t).getMonth()]+=m.q*m.u});
  db.ar.forEach(a=>{mo[+a.ym.slice(5)-1]+=a.rev});
  const mxm=Math.max(...mo),best=mo.indexOf(mxm);
  const by={};
  all.forEach(m=>{const r=by[m.c]||(by[m.c]={q:0,l:0,r:0});r.q+=m.q;r.l+=m.q*(m.u-(m.cu||0));r.r+=m.q*m.u});
  const byAll=JSON.parse(JSON.stringify(by));
  arIn(bk[0].s,Date.now()).forEach(a=>Object.entries(a.by).forEach(([c,r])=>{const x=byAll[c]||(byAll[c]={q:0,l:0,r:0});x.q+=r.q;x.l+=r.l;x.r+=r.r;if(r.n&&!x.n)x.n=r.n}));
  const nm=c=>db.p[c]?db.p[c].name:(byAll[c]&&byAll[c].n)||c,rk=k=>Object.entries(byAll).sort((a,b)=>b[1][k]-a[1][k]).slice(0,5);
  const li=(arr,f)=>arr.map(x=>`<div>${f(x)}</div>`).join('')||'<p class="mu">Sem vendas no período.</p>';
  const days=Math.max(7,(Date.now()-all.reduce((a,m)=>Math.min(a,m.t),Date.now()))/864e5);
  const urgent=Object.entries(by).map(([c,r])=>{const p=db.p[c];return p?{p:p,d:p.stock/(r.q/days)}:null}).filter(x=>x&&x.d<15).sort((a,b)=>a.d-b.d).slice(0,6);
  const d=new Date(),nx=(d.getMonth()+1)%12,ny=d.getFullYear()-1+(d.getMonth()===11?1:0);
  const ns=new Date(ny,nx,1).getTime(),ne=new Date(ny,nx+1,1).getTime(),em={};
  db.m.filter(m=>m.ty==='out'&&m.t>=ns&&m.t<ne).forEach(m=>{em[m.c]=(em[m.c]||0)+m.q});
  arIn(ns,ne).forEach(a=>Object.entries(a.by).forEach(([c,r])=>{em[c]=(em[c]||0)+r.q}));
  const ep=Object.entries(em).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const tx=db.s.tx,fixM=db.f.reduce((a,f)=>a+f.v,0)+db.e.filter(e=>e.r).reduce((a,e)=>a+e.v,0)+(tx.m==='fix'?tx.v:0);
  const tt=totals(all),mg=(tt.rev>0?tt.lucro/tt.rev:0)-(tx.m==='pct'?tx.v/100:0),be=mg>0?fixM/mg:0;
  const lw={w:'12 semanas',m:'12 meses',y:'5 anos'}[hg];
  return `<section class="card"><h2>Histórico de vendas</h2>
  <div class="row">${[['w','Semanas'],['m','Meses'],['y','Anos']].map(x=>`<button class="btn ${hg===x[0]?'pri':''}" style="flex:1" onclick="hg='${x[0]}';render()">${x[1]}</button>`).join('')}</div>
  ${bars(bk.map(b=>b.lab),A,B)}
  <small><span style="color:var(--ac)">■</span> Faturamento <span style="color:var(--mu)">■</span> Lucro bruto (últimas ${lw}). As despesas usam os valores atuais, por isso o resultado completo fica na aba Gestão.</small></section>
  ${adv()?`${dt('hep','Época do ano')}${bars(MES,mo,mo.map(()=>0))}
  <small>${mxm>0?'Melhor mês até agora: '+MES[best]+' ('+money(mxm)+')':'Ainda sem vendas registradas.'}</small></details>`:''}
  <section class="card"><h2>Mais vendidos</h2>${li(rk('q'),x=>esc(nm(x[0]))+' <small>· '+x[1].q+' un.</small>')}
  <h3>Mais lucrativos</h3>${li(rk('l'),x=>esc(nm(x[0]))+' <small>· '+money(x[1].l)+(x[1].r>0?' · margem '+Math.round(x[1].l/x[1].r*100)+'%':'')+'</small>')}</section>
  ${dt('hoi','Onde investir')}<h3>Vai acabar logo (pelo ritmo de vendas)</h3>
  ${urgent.map(x=>`<div>${esc(x.p.name)} <small class="bad">· estoque ${x.p.stock} · acaba em ~${Math.max(Math.round(x.d),0)} dias</small></div>`).join('')||'<p class="mu">Nenhum produto em risco.</p>'}
  <h3>Prepare para ${MES[nx]}: vendas de ${MES[nx]}/${ny}</h3>
  ${ep.map(x=>{const p=db.p[x[0]],st=p?p.stock:0;return `<div>${esc(nm(x[0]))} <small>· vendeu ${x[1]} un. · estoque ${st}${x[1]>st?' · comprar ~'+(x[1]-st)+' un.':''}</small></div>`}).join('')||'<p class="mu">Sem vendas registradas nesse mês no ano passado. Esta lista passa a funcionar com o histórico de um ano.</p>'}</details>
  ${adv()?`${dt('hmt','Metas')}
  <div>Despesas fixas por mês: <b>${money(fixM)}</b></div>
  <div>Para pagar as despesas, fature por mês: <b>${be>0?money(be):'registre vendas para calcular'}</b></div>
  <div>Reserva de 3 meses de despesas: <b>${money(fixM*3)}</b></div>
  <p class="mu"><small>Estimativas de apoio, usando a margem das vendas do período do gráfico.</small></p></details>`:''}`;
}

/* ---------- comprovante, WhatsApp e ajustes ---------- */
function soon(){const n=Date.now();return db.a.filter(a=>!a.pd&&a.due>=n&&a.due<n+2*864e5)}
function cobHTML(){
  const L=overdue().sort((a,b)=>a.due-b.due).map(a=>[a,1]).concat(soon().sort((a,b)=>a.due-b.due).map(a=>[a,0]));
  if(!L.length)return '';
  return `<section class="card"><h2>Cobrar</h2>${L.map(([a,l])=>{const c=cliBy(a.cli);return `<button class="item" data-i="${a.cli}" onclick="openCli(this.dataset.i)"><b>${esc(c?c.name:'Cliente')}</b> · ${money(a.v)}<br><small class="${l?'bad':''}">${l?'Atrasada desde ':'Vence em '}${fd(a.due)}</small></button>`}).join('')}</section>`;
}
function cobText(id){
  const c=cliBy(id);
  const L=['Olá, '+c.name+'! Passando para lembrar das parcelas em aberto:',''];
  db.a.filter(a=>a.cli===id&&!a.pd).sort((a,b)=>a.due-b.due).forEach(a=>L.push('Parcela '+a.i+'/'+a.of+' - '+money(a.v)+' - vence '+fd(a.due)));
  L.push('','Total em aberto: '+money(owed(id)),'Obrigado!');
  return L.join('\n');
}
async function waSend(text,tel){
  const d=(tel||'').replace(/\D/g,''),to=d?(d.length<=11?'55'+d:d):'';
  if(!to&&navigator.share){try{await navigator.share({text:text});return}catch(e){if(e.name==='AbortError')return}}
  const w=window.open('https://wa.me/'+to+'?text='+encodeURIComponent(text),'_blank');
  if(!w)copyTxt(text,'WhatsApp indisponível aqui. Texto copiado, cole na conversa.');
}
const UI='estoque_ui_v1';
function uiSave(){try{sessionStorage.setItem(UI,JSON.stringify({tab,q,sel,per,hg,pfc,vf,vd,pq,cq,qk,rcp,kv,cart,ck,op}))}catch(e){}}
function uiLoad(){
  try{
    const u=JSON.parse(sessionStorage.getItem(UI));if(!u)return;
    if(GR.some(g=>g[2].includes(u.tab)))tab=u.tab;
    q=u.q||'';sel=db.p[u.sel]?u.sel:null;per=u.per||per;hg=u.hg||hg;pfc=db.c.includes(u.pfc)?u.pfc:'';
    vf=cliBy(u.vf)?u.vf:'';vd=u.vd||'';pq=u.pq||'';cq=u.cq||'';qk=u.qk!==false;
    rcp=u.rcp==='demo'||db.v.some(v=>v.id===u.rcp)?u.rcp:'';kv=cliBy(u.kv)?u.kv:'';
    cart=(u.cart||[]).filter(i=>db.p[i.c]);ck=Object.assign(ckNew(),u.ck);op=u.op||{};
  }catch(e){}
}
function recText(v){
  const r=recInfo(v),L=[r.nome];
  [r.end,r.tel&&'Tel: '+r.tel,r.doc].forEach(x=>{if(x)L.push(x)});
  L.push('','COMPROVANTE DE COMPRA Nº '+r.num,r.data);
  if(r.cli)L.push('Cliente: '+r.cli);
  L.push('','ITENS ('+r.un+' un. / '+r.np+' produtos)');
  r.it.forEach(i=>L.push(i.q+'x '+i.n+' - '+money(i.u)+' = '+money(i.q*i.u)));
  L.push('','Subtotal: '+money(r.sub));
  if(r.dc>0)L.push('Desconto: -'+money(r.dc));
  L.push('TOTAL: '+money(r.total),'Pagamento: '+r.pay);
  if(r.card)L.push(r.card.n+'x de '+money(r.card.each)+(r.card.ch>r.total+0.005?' (total '+money(r.card.ch)+')':''));
  if(r.en>0)L.push('Entrada: '+money(r.en));
  r.par.forEach(a=>L.push('Parcela '+a.i+'/'+a.of+': '+money(a.v)+' - vence '+fd(a.due)));
  if(r.dev.length){L.push('','DEVOLUÇÕES');r.dev.forEach(d=>L.push(fd(d.t)+' - '+d.items.map(i=>i.q+'x '+i.n).join(', ')+' = -'+money(d.val)));L.push('Líquido: '+money(r.total-r.dev.reduce((a,d)=>a+d.val,0)))}
  L.push('','Documento sem valor fiscal. Obrigado pela preferência!');if(planMarca())L.push(planMarca());
  return L.join('\n');
}
function recHTML(id){
  const v=id==='demo'?demoSale():db.v.find(x=>x.id===id);if(!v)return '';
  const r=recInfo(v),S=db.s,ln=(a,b)=>`<div class="rl"><span>${a}</span><span>${b}</span></div>`;
  return `<section class="card" id="recbox"><div class="rec">
  ${S.logo&&planCan('logo')?`<img class="rlogo" src="${S.logo}" style="height:${S.lz}px" alt="">`:''}
  <div class="rn">${esc(r.nome)}</div>
  ${[r.end,r.tel&&'Tel: '+r.tel,r.doc].filter(Boolean).map(x=>`<div class="rs">${esc(x)}</div>`).join('')}
  <div class="rt">COMPROVANTE DE COMPRA</div>
  <div class="rm"><span>Nº ${r.num}</span><span>${r.data}</span></div>
  ${r.cli?`<div class="rm"><span>Cliente: ${esc(r.cli)}</span></div>`:''}
  <table><thead><tr><th>Qtd</th><th>Produto</th><th class="rr">Unit.</th><th class="rr">Total</th></tr></thead><tbody>${r.it.map(i=>`<tr><td>${i.q}</td><td>${esc(i.n)}</td><td class="rr">${money(i.u)}</td><td class="rr">${money(i.q*i.u)}</td></tr>`).join('')}</tbody></table>
  <div class="rs">${r.un} ${r.un===1?'item':'itens'} · ${r.np} ${r.np===1?'produto':'produtos'}</div>
  ${ln('Subtotal',money(r.sub))}${r.dc>0?ln('Desconto','-'+money(r.dc)):''}
  <div class="rl tot"><span>TOTAL</span><span>${money(r.total)}</span></div>
  ${ln('Pagamento',r.pay)}${r.card?ln(r.card.n+'x de',money(r.card.each)):''}${r.en>0?ln('Entrada',money(r.en)):''}
  ${r.par.length?`<table><thead><tr><th>Parcela</th><th>Vencimento</th><th class="rr">Valor</th></tr></thead><tbody>${r.par.map(a=>`<tr><td>${a.i}/${a.of}</td><td>${fd(a.due)}</td><td class="rr">${money(a.v)}</td></tr>`).join('')}</tbody></table>`:''}
  ${r.dev.length?`<div class="rt">DEVOLUÇÕES</div>${r.dev.map(d=>`<div class="rl"><span>${fd(d.t)} · ${d.items.map(i=>i.q+'× '+esc(i.n)).join(', ')}</span><span>-${money(d.val)}</span></div>`).join('')}<div class="rl tot"><span>LÍQUIDO</span><span>${money(r.total-r.dev.reduce((a,d)=>a+d.val,0))}</span></div>`:''}
  <div class="rs" style="margin-top:10px">Documento sem valor fiscal. Obrigado pela preferência!</div>${planMarca()?'<div class="rs">'+esc(planMarca())+'</div>':''}</div>
  <div class="np"><div class="row" style="margin-top:12px"><button class="btn" style="flex:1" onclick="window.print()">Imprimir / PDF</button><button class="btn" style="flex:1" data-i="${id}" onclick="recCopy(this.dataset.i)">Copiar</button></div>
  <button class="btn pri wide" data-i="${id}" onclick="recWa(this.dataset.i)">Enviar pelo WhatsApp</button>${id!=='demo'?`<button class="btn wide" data-i="${id}" onclick="devOpen(this.dataset.i)">Devolver / cancelar venda</button>`:''}<button class="btn wide" onclick="rcp='';render()">Fechar</button></div></section>`;
}
function recCopy(id){const v=db.v.find(x=>x.id===id);if(v)copyTxt(recText(v),'Comprovante copiado')}
function recWa(id){const v=db.v.find(x=>x.id===id);if(!v)return;const c=cliBy(v.cli);waSend(recText(v),c&&c.tel)}
function extWa(id){const c=cliBy(id);if(c)waSend(extText(id),c.tel)}
function cobWa(id){const c=cliBy(id);if(c)waSend(cobText(id),c.tel)}
function setMq(k,v){db.s.mq[k]=k==='mode'?v:(parseFloat(v)||0);save();render()}
const TXT=['sn','sa','st','sc'];
function setS(k,v){
  db.s[k]=TXT.includes(k)?v.trim():(parseFloat(v)||0);
  if(k==='pg'){db.s.pg=Math.min(50,Math.max(3,Math.round(db.s.pg)||10));pm=cm=vm=pg()}
  save();if(TXT.includes(k))renderHead();else render();
}
function renderHead(){$('ht').innerHTML=(db.s.logo?`<img src="${db.s.logo}" alt="">`:'')+`<span>${esc(db.s.sn||'Estoque da Loja')}</span>`;$('bi').innerHTML=ico('bell',20)}
function addBand(){
  const n=$('a_b').value.trim();if(!n)return;
  if(db.s.mq.b.some(b=>b.n.toLowerCase()===n.toLowerCase()))return toast('Esta bandeira já existe');
  if(!planGate('b'))return;
  db.s.mq.b.push({n:n,r:Array(12).fill(0)});save();render();
}
function setBand(i,j,v){db.s.mq.b[i].r[j]=parseFloat(v)||0;save()}
function delBand(i){db.s.mq.b.splice(i,1);gd='';save();render()}
function setFlag(k,v){db.s[k]=!!v;save()}
function logoPick(inp){
  const f=inp.files[0];inp.value='';if(!f)return;
  if(!planCan('logo')){toast('Logotipo no comprovante faz parte dos planos pagos. Veja Gestão > Plano.');return}
  const im=new Image();
  im.onload=()=>{lg={im:im,ar:1,z:1,x:.5,y:.5};render();scrollTo(0,0)};
  im.onerror=()=>toast('Não foi possível abrir essa imagem.');
  im.src=URL.createObjectURL(f);
}
function lgDraw(){
  const c=$('lgc');if(!c||!lg)return;
  const im=lg.im,a=lg.ar||im.width/im.height,OW=a>=1?480:Math.round(480*a),OH=Math.round(OW/a);
  const bw=Math.min(im.width,im.height*a),bh=bw/a,sw=bw/lg.z,sh=bh/lg.z;
  c.width=OW;c.height=OH;
  c.getContext('2d').drawImage(im,(im.width-sw)*lg.x,(im.height-sh)*lg.y,sw,sh,0,0,OW,OH);
}
function lgSet(k,v){lg[k]=+v;lgDraw()}
function lgSave(){db.s.logo=$('lgc').toDataURL('image/png');lg=null;save();toast('Logotipo salvo');render()}
function logoDel(){db.s.logo='';save();toast('Logotipo removido');render()}
function lgHTML(){
  const sl=(k,l,mn,mx,st)=>`<label>${l}</label><input type="range" min="${mn}" max="${mx}" step="${st}" value="${lg[k]}" oninput="lgSet('${k}',this.value)">`;
  return `<section class="card"><h2>Recortar logotipo</h2>
  <canvas id="lgc" style="width:100%;max-width:320px;display:block;margin:0 auto 10px;border:1px dashed var(--bd);background:#fff"></canvas>
  <label>Formato</label><select oninput="lgSet('ar',this.value)">${[[1,'Quadrado'],[2,'Horizontal 2:1'],[3,'Horizontal 3:1'],[0,'Imagem inteira']].map(x=>`<option value="${x[0]}" ${lg.ar===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select>
  ${sl('z','Zoom',1,4,0.05)}${sl('x','Posição horizontal',0,1,0.01)}${sl('y','Posição vertical',0,1,0.01)}
  <div class="bar"><button class="btn pri" style="flex:1" onclick="lgSave()">Usar este recorte</button><button class="btn" style="flex:1" onclick="lg=null;render()">Cancelar</button></div></section>`;
}
function curTheme(){const t=db.s.theme;return t==='dark'||t==='light'?t:(matchMedia('(prefers-color-scheme:dark)').matches?'dark':'light')}
function applyTheme(){const t=db.s.theme,r=document.documentElement;if(t==='dark'||t==='light')r.dataset.theme=t;else delete r.dataset.theme;$('thm').innerHTML=ico(curTheme()==='dark'?'sun':'moon',20)}
function setTheme(v){db.s.theme=v;save();applyTheme();if(tab==='aj')render()}
function demoSale(){return{id:'vDEMO01',t:Date.now(),sub:99.9,dc:0,total:99.9,pay:'v',items:[{n:'Produto de exemplo A',q:2,u:25},{n:'Produto de exemplo B',q:1,u:49.9}]}}
function recInfo(v){
  const S=db.s,c=cliBy(v.cli);
  return{nome:S.sn||'Minha loja',end:S.sa,tel:S.st,doc:S.sc,num:v.id.slice(-6).toUpperCase(),data:ft(v.t),cli:c?c.name:'',pay:PAY[v.pay]||'',
    un:v.items.reduce((a,i)=>a+i.q,0),np:v.items.length,it:v.items,sub:v.sub||v.total,dc:v.dc||0,total:v.total,
    card:v.pay==='c'&&v.n?{n:v.n,each:(v.ch||v.total)/v.n,ch:v.ch||v.total}:null,en:v.en||0,
    par:v.pay==='a'?db.a.filter(a=>a.sale===v.id).sort((a,b)=>a.i-b.i):[],dev:db.rt.filter(r=>r.sale===v.id)};
}
function entrada(p,n,u){
  const oc=p.cost,tot=p.stock*p.cost+n*u;p.stock+=n;
  p.cost=Math.round((tot/p.stock)*10000)/10000;
  db.m.push({t:Date.now(),c:p.code,ty:'in',q:n,u:u});
  db.ph[p.code]=(db.ph[p.code]||[]).concat({t:Date.now(),q:n,u:u}).slice(-20);
  if(p.price>0&&oc>0&&u>oc+0.005)db.pr=db.pr.filter(x=>x.c!==p.code).concat({c:p.code,oc:oc,u:u,t:Date.now()});
}
function avisos(){
  const d=new Date(),ult=new Date(d.getFullYear(),d.getMonth()+1,0).getDate(),fk=d.getFullYear()+'-'+(d.getMonth()+1);
  const tem=Object.keys(db.p).length>0||db.v.length>0;
  return{cob:overdue().length+soon().length,rep:need().length,pr:db.pr.filter(x=>db.p[x.c]).length,fim:d.getDate()>ult-3&&db.s.fm!==fk?fk:'',bk:db.s.bf>0&&tem&&Date.now()-db.s.bl>=db.s.bf*864e5,arm:stor().pct>=70,sy:planSyncDue(),pe:planAviso()};
}
function avCount(){const a=avisos();return a.cob+a.rep+(a.pr?1:0)+(a.fim?1:0)+(a.bk?1:0)+(a.arm?1:0)+(a.sy?1:0)+(a.pe?1:0)}
function viewAvs(){
  const a=avisos();
  const rep=a.rep?`<section class="card"><h2>Repor estoque (${a.rep})</h2><p style="margin:0 0 10px">Investimento previsto: <b>${money(lcInfo().total)}</b></p><button class="btn pri wide" onclick="go('lst')">Abrir lista de compras</button></section>`:'';
  const prc=a.pr?`<section class="card"><h2>Revisar preços de venda (${a.pr})</h2><p class="mu" style="margin:0 0 10px">O custo subiu em compras recentes e a margem caiu.</p><button class="btn pri wide" onclick="go('lst')">Ver sugestões de preço</button></section>`:'';
  const arm=a.arm?`<section class="card" style="border-left:4px solid var(--bad)"><h2>Armazenamento quase cheio (${Math.round(stor().pct)}%)</h2><p class="mu" style="margin:0 0 10px">Quando encher, o app para de salvar. Faça o backup e arquive as vendas antigas.</p><button class="btn pri wide" onclick="go('bk')">Liberar espaço</button></section>`:'';
  const fim=a.fim?`<section class="card"><h2>Fechamento do mês</h2><p class="mu" style="margin:0 0 10px">Os últimos dias do mês chegaram. Confira o resultado e aproveite para fazer o backup.</p><div class="row"><button class="btn" style="flex:1" onclick="per='m';go('ges')">Ver resultado</button><button class="btn pri" style="flex:1" onclick="db.s.fm='${a.fim}';save();render()">Feito</button></div></section>`:'';
  const bk=a.bk?`<section class="card"><h2>Backup</h2><p class="mu" style="margin:0 0 10px">${db.s.bl?'Último backup: '+ft(db.s.bl)+'.':'Você ainda não fez backup.'} Seus dados ficam só neste aparelho.</p><button class="btn pri wide" onclick="go('bk')">Fazer backup agora</button></section>`:'';
  return cobHTML()+arm+rep+prc+bk+fim+planAvisoCard()+(a.sy?planSyncCard():'')||`<section class="card" style="text-align:center"><b>Tudo em dia</b><p class="mu" style="margin:4px 0 0"><small>Nenhum aviso pendente.</small></p></section>`;
}
function lcInfo(){
  Object.keys(db.lc).forEach(c=>{const p=db.p[c];if(!p||(!db.lc[c].man&&p.stock>p.min))delete db.lc[c]});
  const rows=need().slice();
  Object.keys(db.lc).forEach(c=>{if(!rows.includes(db.p[c]))rows.push(db.p[c])});
  const it=rows.map(p=>{const e=db.lc[p.code]||{},q=e.q!=null?e.q:buy(p),u=e.u!=null?e.u:p.cost;return{p:p,q:q,u:u,ok:!!e.ok,man:!!e.man,line:q*u}}).sort((a,b)=>byName(a.p,b.p));
  return{it:it,total:it.filter(i=>!i.ok).reduce((t,i)=>t+i.line,0),done:it.filter(i=>i.ok).reduce((t,i)=>t+i.line,0),ref:it.filter(i=>i.ok).reduce((t,i)=>t+i.q*i.p.cost,0)};
}
function lcSet(c,k,v){
  const e=db.lc[c]||(db.lc[c]={man:false,q:null,u:null,ok:false});
  e[k]=k==='ok'?!!v:(v===''?null:Math.max(0,parseFloat(v)||0));
  save();render();
}
function lcAdd(c){db.lc[c]={man:true,q:Math.max(buy(db.p[c]),1),u:null,ok:false};lq='';save();render()}
function lcDel(c){delete db.lc[c];save();render()}
function lcReceive(){
  const ok=lcInfo().it.filter(i=>i.ok&&i.q>0);
  if(!ok.length)return toast('Marque os itens que você comprou.');
  ok.forEach(i=>{entrada(i.p,i.q,i.u);delete db.lc[i.p.code]});
  save();toast(ok.length+(ok.length>1?' itens entraram no estoque':' item entrou no estoque'));render();
}
function lcText(){
  const L=lcInfo();
  return [(db.s.sn||'Loja')+' - LISTA DE COMPRAS',fd(Date.now()),'',...L.it.filter(i=>!i.ok&&i.q>0).map(i=>i.q+'x '+i.p.name+' - '+money(i.u)+' = '+money(i.line)),'','Total: '+money(L.total)].join('\n');
}
function lcRow(i){
  const c=esc(i.p.code),r2=x=>Math.round(x*100)/100;
  return `<div class="item"><label style="display:flex;gap:8px;align-items:center;color:var(--tx);font-size:15px;margin:0"><input type="checkbox" style="width:auto;margin:0" data-c="${c}" ${i.ok?'checked':''} onchange="lcSet(this.dataset.c,'ok',this.checked)"><b style="${i.ok?'text-decoration:line-through;opacity:.6':''}">${esc(i.p.name)}</b></label>
  <div class="grid" style="margin-top:6px"><div><label>Quantidade</label><input type="number" min="0" inputmode="numeric" data-c="${c}" value="${i.q}" onchange="lcSet(this.dataset.c,'q',this.value)"></div>
  <div><label>Preço de compra (un.)</label><input type="number" min="0" step="0.01" inputmode="decimal" data-c="${c}" value="${r2(i.u)}" onchange="lcSet(this.dataset.c,'u',this.value)"></div></div>
  <div class="rl"><small>Estoque ${i.p.stock}${i.p.max?' · ideal '+i.p.max:''}${i.q?'':' · <span class="bad">defina a quantidade</span>'}</small><b>${money(i.line)}</b></div>
  ${i.man?`<div class="np"><button class="btn del" style="margin-top:6px" data-c="${c}" onclick="lcDel(this.dataset.c)">Remover da lista</button></div>`:''}</div>`;
}
const pct=v=>(Math.round(v*10)/10).toString().replace('.',',')+'%';
function lastPaid(p){const h=db.ph[p.code];return h&&h.length?h[h.length-1]:null}
function lcVar(){
  const e=$('r_v');if(!e||!lcs)return;
  const p=db.p[lcs.c],l=lastPaid(p),r=l?l.u:p.cost,u=parseFloat($('r_u').value)||0;
  if(!r||!u){e.textContent='';return}
  const d=(u-r)/r*100;
  e.className=d>0.5?'bad':d<-0.5?'ok':'mu';
  e.textContent=Math.abs(d)<0.5?'Mesmo preço da última compra':(d>0?'↑ ':'↓ ')+pct(Math.abs(d))+(d>0?' acima':' abaixo')+' do '+(l?'último preço pago':'custo atual')+' ('+money(r)+')';
}
function prRow(x){
  const p=db.p[x.c];if(!p)return '';
  const m0=(p.price-x.oc)/p.price*100,m1=(p.price-x.u)/p.price*100,sug=m0>0&&m0<100?Math.ceil(x.u/(1-m0/100)*10)/10:0;
  return `<div class="item"><b>${esc(p.name)}</b>
  <div class="rl"><small>Custo ${money(x.oc)} → ${money(x.u)} (+${pct((x.u/x.oc-1)*100)})</small></div>
  <div class="rl"><small>Venda ${money(p.price)} · margem ${pct(m0)} → <b class="bad">${pct(m1)}</b></small></div>
  <div class="row" style="margin-top:6px">${sug>p.price?`<button class="btn pri" style="flex:1" data-c="${esc(p.code)}" data-p="${sug}" onclick="prApply(this.dataset.c,this.dataset.p)">Aplicar ${money(sug)}</button>`:''}<button class="btn" style="flex:1" data-c="${esc(p.code)}" onclick="prKeep(this.dataset.c)">Manter</button></div></div>`;
}
function prCard(){
  db.pr=db.pr.filter(x=>db.p[x.c]);
  if(!db.pr.length)return '';
  return `<section class="card np" style="border-left:4px solid #f59e0b"><h2>Revisar preços de venda (${db.pr.length})</h2><p class="mu" style="margin:0 0 8px"><small>O custo subiu nesta compra. Veja a margem e atualize o preço de venda se quiser.</small></p>${db.pr.map(prRow).join('')}</section>`;
}
function prApply(c,v){db.p[c].price=parseFloat(v);db.pr=db.pr.filter(x=>x.c!==c);save();toast('Preço de venda atualizado');render()}
function prKeep(c){db.pr=db.pr.filter(x=>x.c!==c);save();render()}
function lcRec(c){
  const p=db.p[c],i=lcInfo().it.find(x=>x.p===p);
  lcs={k:'rec',c:c,q:i&&i.q>0?i.q:Math.max(buy(p),1),u:i?i.u:p.cost};
  render();
}
function lcScan(code){
  const k=lookup(code);
  if(k){banner(db.p[k].name,'Confira a quantidade e o preço');lcRec(k)}
  else{lcs={k:'ask',code:code};render()}
}
function lcRecOk(){
  const c=lcs.c,q=Math.max(0,parseFloat($('r_q').value)||0),u=Math.max(0,parseFloat($('r_u').value)||0);
  if(!(q>0))return toast('Informe a quantidade comprada.');
  db.lc[c]={man:!need().includes(db.p[c]),q:q,u:u,ok:true};
  lcs=null;save();banner(db.p[c].name,q+' un. a '+money(u));render();
}
function lcLink(code,c){
  if(codeTaken(code))return toast('Este código já está em uso.');
  db.p[c].alt.push(code);save();lcRec(c);
}
function lcNewSave(){
  const c=lcs.code,name=$('n_n').value.trim(),num=id=>parseFloat($(id).value)||0;
  if(!name)return toast('Informe o nome do produto.');
  if(!planGate('p'))return;
  if(codeTaken(c))return toast('Este código já está em uso.');
  const q=Math.max(1,Math.floor(num('n_q')));
  db.p[c]=mkProd({code:c,name:name,cat:$('n_k').value,cost:num('n_c'),price:num('n_v'),min:Math.floor(num('n_m')),max:Math.floor(num('n_i'))});
  db.lc[c]={man:true,q:q,u:num('n_c'),ok:true};
  lcs=null;save();banner(name,'Cadastrado e marcado como comprado');render();
}
function lcCard(){
  if(!lcs)return '';
  const cancel='<button class="btn" style="flex:1" onclick="lcs=null;render()">Cancelar</button>';
  if(lcs.k==='rec'){
    const p=db.p[lcs.c];
    return `<section class="card np" style="border-left:4px solid var(--ac)"><h2>${esc(p.name)}</h2><p class="mu" style="margin:0 0 8px"><small>Estoque atual: ${p.stock} · Custo atual: ${money(p.cost)}${(l=>l?' · Última compra: '+money(l.u)+' em '+fd(l.t):'')(lastPaid(p))}</small></p>
    <div class="grid"><div><label>Quantidade comprada</label><input id="r_q" type="number" min="1" inputmode="numeric" value="${lcs.q}"></div><div><label>Preço de compra (un.)</label><input id="r_u" type="number" min="0" step="0.01" inputmode="decimal" value="${Math.round(lcs.u*100)/100}" oninput="lcVar()"></div></div>
    <div id="r_v" style="margin:6px 0 8px;font-size:13px"></div>
    <div class="row"><button class="btn pri" style="flex:1" onclick="lcRecOk()">Confirmar</button>${cancel}</div></section>`;
  }
  if(lcs.k==='ask')return `<section class="card np" style="border-left:4px solid #f59e0b"><h2>Código não cadastrado</h2><p class="mu" style="margin:0 0 10px">${esc(lcs.code)}</p>
    <button class="btn pri wide" onclick="lcs.k='new';render()">Produto novo</button>
    <button class="btn wide" onclick="lcs.k='link';lcs.s='';render()">Já tenho este produto (o código mudou)</button>
    <button class="btn wide" onclick="lcs=null;render()">Cancelar</button></section>`;
  if(lcs.k==='new')return `<section class="card np" style="border-left:4px solid var(--ac)"><h2>Produto novo</h2><p class="mu" style="margin:0 0 8px"><small>Código ${esc(lcs.code)}</small></p>
    <label>Nome</label><input id="n_n" autocomplete="off">
    <label>Categoria</label><select id="n_k"><option value="">Sem categoria</option>${cats().map(c=>`<option value="${esc(c)}" ${pfc===c?'selected':''}>${esc(c)}</option>`).join('')}</select>
    <div class="grid"><div><label>Preço de compra</label><input id="n_c" type="number" min="0" step="0.01" inputmode="decimal"></div><div><label>Preço de venda</label><input id="n_v" type="number" min="0" step="0.01" inputmode="decimal"></div>
    <div><label>Quantidade comprada</label><input id="n_q" type="number" min="1" inputmode="numeric" value="1"></div><div><label>Estoque mínimo</label><input id="n_m" type="number" min="0" inputmode="numeric" value="0"></div><div><label>Estoque ideal</label><input id="n_i" type="number" min="0" inputmode="numeric" value="0"></div></div>
    <div class="row"><button class="btn pri" style="flex:1" onclick="lcNewSave()">Cadastrar</button>${cancel}</div></section>`;
  const k=(lcs.s||'').trim().toLowerCase(),res=k?Object.values(db.p).filter(p=>(p.name+' '+p.code+' '+(p.alt||[]).join(' ')).toLowerCase().includes(k)).sort(byName).slice(0,6):[];
  return `<section class="card np" style="border-left:4px solid #f59e0b"><h2>Qual produto é este?</h2><p class="mu" style="margin:0 0 8px"><small>O código ${esc(lcs.code)} será guardado como alternativo. O código antigo continua valendo.</small></p>
    <input placeholder="Buscar pelo nome" value="${esc(lcs.s||'')}" onchange="lcs.s=this.value;render()">
    ${res.map(p=>`<button class="item" data-n="${esc(lcs.code)}" data-c="${esc(p.code)}" onclick="lcLink(this.dataset.n,this.dataset.c)">${esc(p.name)} <small>· estoque ${p.stock}</small></button>`).join('')}
    <div class="row">${cancel}</div></section>`;
}
function viewLst(){
  const L=lcInfo(),k=lq.trim().toLowerCase();
  const res=k?Object.values(db.p).filter(p=>!L.it.some(i=>i.p===p)&&(p.name+' '+p.code).toLowerCase().includes(k)).sort(byName).slice(0,6):[];
  return `${prCard()}${lcCard()}<section class="card"><h2>Lista de compras (${L.it.length})</h2>
  <div class="grid"><div class="kpi"><small>Investimento previsto</small><b>${money(L.total)}</b></div><div class="kpi"><small>Já comprado</small><b>${money(L.done)}</b></div></div>
  ${L.done>0?`<p class="mu" style="margin:8px 0 0"><small>Comprados: real ${money(L.done)} · previsto ${money(L.ref)} · <b class="${tone(L.ref-L.done)}">${L.done>=L.ref?'+':'−'}${money(Math.abs(L.done-L.ref))}</b></small></p>`:''}
  <div class="np"><button class="btn pri wide" style="display:flex;align-items:center;justify-content:center;gap:10px;padding:14px;margin-top:10px" onclick="openCam(lcScan)">${ico('camera',22)} Escanear produto comprado</button><input placeholder="Adicionar produto à lista" value="${esc(lq)}" onchange="lq=this.value;render()">
  ${res.map(p=>`<button class="item" data-c="${esc(p.code)}" onclick="lcAdd(this.dataset.c)">+ ${esc(p.name)} <small>· estoque ${p.stock}</small></button>`).join('')}</div>
  ${L.it.map(lcRow).join('')||'<p class="mu">Nada para repor. Adicione produtos pela busca acima.</p>'}
  <div class="bar np"><button class="btn" style="flex:1" onclick="waSend(lcText(),'')">Enviar</button><button class="btn" style="flex:1" onclick="window.print()">Imprimir</button><button class="btn pri" style="flex:1" onclick="lcReceive()">Dar entrada</button></div></section>`;
}
function viewCad(){
  if(gx)return gForm();
  const tx=db.s.tx;
  return `${dt('fun','Funcionários ('+db.f.length+')',1)}<button class="btn pri wide" onclick="gx={k:'f',id:''};render()">+ Cadastrar funcionário</button>${db.f.slice().sort(byName).map(f=>gItem('f',f)).join('')||'<p class="mu">Nenhum funcionário cadastrado.</p>'}</details>
  ${dt('dsp','Despesas ('+db.e.length+')',1)}<button class="btn pri wide" onclick="gx={k:'e',id:''};render()">+ Cadastrar despesa</button>${db.e.slice().sort(byName).map(e=>gItem('e',e)).join('')||'<p class="mu">Nenhuma despesa cadastrada.</p>'}</details>
  ${dt('imp','Imposto',1)}<p class="mu" style="margin:0 0 8px"><small>Escolha como sua loja paga e confirme com seu contador.</small></p>
  <label>Forma de cobrança</label><select onchange="setTx('m',this.value)"><option value="pct" ${tx.m==='pct'?'selected':''}>Percentual sobre as vendas</option><option value="fix" ${tx.m==='fix'?'selected':''}>Valor fixo por mês</option></select>
  <label>${tx.m==='pct'?'Percentual (%)':'Valor por mês (R$)'}</label><input type="number" step="0.01" inputmode="decimal" value="${tx.v}" onchange="setTx('v',this.value)"></details>`;
}
function lastMov(){for(let i=db.m.length-1;i>=0;i--)if(!db.m[i].rt)return db.m[i]}
const DVM=['Defeito','Troca','Desistência do cliente','Erro de lançamento','Outro'];
const AJM=[['contagem','Contagem física (inventário)'],['perda','Perda'],['quebra','Quebra ou avaria'],['vencido','Vencido'],['furto','Furto ou extravio'],['erro','Erro de cadastro (não conta como perda)'],['outro','Outro']];
function devTag(v){const x=db.rt.filter(r=>r.sale===v.id).reduce((a,r)=>a+r.val,0);return x>0?` · <span class="bad">Devolvido ${money(x)}</span>`:''}
function devInfo(id){
  const v=db.v.find(x=>x.id===id);if(!v)return null;
  const mp={};
  db.m.filter(m=>m.s===id&&m.ty==='out'&&m.q>0).forEach(m=>{const k=m.c+'|'+m.u,x=mp[k]||(mp[k]={k:k,c:m.c,n:m.n||'',u:m.u,cu:m.cu||0,q:0});x.q+=m.q});
  const ret={};
  db.rt.filter(r=>r.sale===id).forEach(r=>r.items.forEach(i=>{const k=i.c+'|'+i.u;ret[k]=(ret[k]||0)+i.q}));
  return{v:v,lines:Object.values(mp).map(l=>({k:l.k,c:l.c,n:l.n,u:l.u,cu:l.cu,q:l.q,done:ret[l.k]||0,left:l.q-(ret[l.k]||0)}))};
}
function devOpen(id){
  const i=devInfo(id);
  if(!i||!i.lines.length)return toast('Esta venda foi arquivada. Não é possível devolver.');
  if(i.lines.every(l=>l.left<=0))return toast('Esta venda já foi totalmente devolvida.');
  dv={id:id,q:{},mot:DVM[0]};tab='vnd';scrollTo(0,0);render();
}
function devSet(k,v){const l=devInfo(dv.id).lines.find(x=>x.k===k);dv.q[k]=Math.max(0,Math.min(l.left,parseInt(v)||0));render()}
function devAll(){devInfo(dv.id).lines.forEach(l=>{dv.q[l.k]=l.left});render()}
function devCard(){
  const i=devInfo(dv.id),v=i.v,val=i.lines.reduce((a,l)=>a+(dv.q[l.k]||0)*l.u,0);
  return `<section class="card np" style="border-left:4px solid #f59e0b"><h2>Devolver ou cancelar venda</h2><p class="mu" style="margin:0 0 8px"><small>${ft(v.t)} · ${money(v.total)}</small></p>
  ${i.lines.map(l=>`<div class="item"><b>${esc(db.p[l.c]?db.p[l.c].name:(l.n||l.c))}</b> <small>· vendido ${l.q}${l.done?' · já devolvido '+l.done:''} · ${money(l.u)} cada</small>
  ${l.left>0?`<label>Quantidade a devolver (máx. ${l.left})</label><input type="number" min="0" max="${l.left}" inputmode="numeric" data-k="${esc(l.k)}" value="${dv.q[l.k]||0}" onchange="devSet(this.dataset.k,this.value)">`:'<p class="mu" style="margin:4px 0 0"><small>Tudo devolvido.</small></p>'}</div>`).join('')}
  <label>Motivo</label><select onchange="dv.mot=this.value">${DVM.map(m=>`<option ${dv.mot===m?'selected':''}>${m}</option>`).join('')}</select>
  <div class="kpi" style="margin:8px 0"><small>Valor da devolução</small><b>${money(val)}</b></div>
  ${v.pay==='a'?'<p class="mu" style="margin:0 0 8px"><small>O valor abate as parcelas em aberto do carnê. O que já foi pago deve ser devolvido ao cliente.</small></p>':''}
  <div class="row"><button class="btn" style="flex:1" onclick="devAll()">Devolver tudo</button><button class="btn pri" style="flex:1" onclick="devOk()">Confirmar</button></div>
  <button class="btn wide" style="margin-top:8px" onclick="dv=null;render()">Cancelar</button></section>`;
}
function devOk(){
  const i=devInfo(dv.id),v=i.v,id='r'+Date.now().toString(36),t=Date.now(),its=[];
  i.lines.forEach(l=>{const q=dv.q[l.k]||0;if(q>0)its.push({c:l.c,u:l.u,cu:l.cu,q:q,n:db.p[l.c]?db.p[l.c].name:(l.n||l.c)})});
  if(!its.length)return toast('Informe a quantidade a devolver.');
  let val=0;
  its.forEach(x=>{const p=db.p[x.c];if(p)p.stock+=x.q;db.m.push({t:t,c:x.c,ty:'out',q:-x.q,u:x.u,cu:x.cu,s:id,rt:1});val+=x.q*x.u});
  val=Math.round(val*100)/100;
  let rest=val;
  if(v.pay==='a')db.a.filter(a=>a.sale===v.id&&!a.pd).sort((a,b)=>b.due-a.due).forEach(a=>{const take=Math.min(a.v,rest);a.v=Math.round((a.v-take)*100)/100;rest=Math.round((rest-take)*100)/100});
  db.a=db.a.filter(a=>!(a.sale===v.id&&!a.pd&&a.v<=0));
  db.rt.push({id:id,t:t,sale:v.id,items:its.map(x=>({c:x.c,u:x.u,q:x.q,n:x.n})),val:val,mot:dv.mot,cred:Math.round((val-rest)*100)/100,cash:rest});
  dv=null;rcp=v.id;save();
  toast('Devolução registrada.'+(rest>0?' Devolver ao cliente: '+money(rest)+'.':''));render();
}
function ajOpen(c){go('aes');ax=c;render()}
function ajScan(code){const k=lookup(code);if(!k)return toast('Código não cadastrado.');ax=k;banner(db.p[k].name,'Informe o estoque contado');render()}
function ajVar(){
  const e=$('a_d'),p=db.p[ax];if(!e||!p)return;
  const n=parseInt($('a_q').value);
  if(isNaN(n)){e.textContent='';return}
  const d=n-p.stock;
  e.className=d<0?'bad':d>0?'ok':'mu';
  e.textContent=d?'Diferença: '+(d>0?'+':'')+d+' un. ('+money(Math.abs(d)*p.cost)+' em custo)':'Igual ao estoque do sistema';
}
function ajOk(){
  const p=db.p[ax],n=parseInt($('a_q').value),mot=$('a_m').value;
  if(!(n>=0))return toast('Informe o estoque contado.');
  const dif=n-p.stock;
  if(!dif)return toast('O estoque contado é igual ao do sistema.');
  db.aj.push({id:'j'+Date.now().toString(36),t:Date.now(),c:p.code,n:p.name,de:p.stock,para:n,dif:dif,cost:p.cost,mot:mot,obs:$('a_o').value.trim()});
  p.stock=n;ax='';save();toast('Estoque ajustado.');render();
}
function viewAes(){
  const k=aq.trim().toLowerCase(),p=ax?db.p[ax]:null;
  const res=!p&&k?Object.values(db.p).filter(x=>(x.name+' '+x.code+' '+(x.alt||[]).join(' ')).toLowerCase().includes(k)).sort(byName).slice(0,6):[];
  const hist=db.aj.slice().reverse();
  const row=x=>`<div class="item"><b>${esc(x.n)}</b> <small>· ${ft(x.t)}</small><br><small>${x.de} → ${x.para} (${x.dif>0?'+':''}${x.dif}) · ${AJM.find(m=>m[0]===x.mot)[1]}${x.obs?' · '+esc(x.obs):''}</small></div>`;
  return `${p?`<section class="card"><h2>${esc(p.name)}</h2><p class="mu" style="margin:0 0 8px"><small>Estoque no sistema: ${p.stock} · Custo ${money(p.cost)}</small></p>
  <label>Estoque contado (real)</label><input id="a_q" type="number" min="0" inputmode="numeric" value="${p.stock}" oninput="ajVar()">
  <div id="a_d" style="margin:-2px 0 8px;font-size:13px"></div>
  <label>Motivo</label><select id="a_m">${AJM.map(m=>`<option value="${m[0]}">${m[1]}</option>`).join('')}</select>
  <label>Observação (opcional)</label><input id="a_o" autocomplete="off">
  <div class="bar np"><button class="btn pri" style="flex:1" onclick="ajOk()">Confirmar ajuste</button><button class="btn" style="flex:1" onclick="ax='';render()">Cancelar</button></div></section>`
  :`<section class="card"><h2>Ajuste de estoque</h2><p class="mu" style="margin:0 0 8px"><small>Use para contagem física, perda, quebra, vencimento ou furto. Cada ajuste fica registrado.</small></p>
  <button class="btn pri wide" style="display:flex;align-items:center;justify-content:center;gap:10px;padding:14px" onclick="openCam(ajScan)">${ico('camera',22)} Escanear produto</button>
  <input placeholder="Buscar por nome ou código" value="${esc(aq)}" onchange="aq=this.value;render()">
  ${res.map(x=>`<button class="item" data-c="${esc(x.code)}" onclick="ax=this.dataset.c;aq='';render()">${esc(x.name)} <small>· estoque ${x.stock}</small></button>`).join('')}</section>`}
  <section class="card"><h2>Histórico de ajustes (${hist.length})</h2>${hist.slice(0,jm).map(row).join('')||'<p class="mu">Nenhum ajuste registrado.</p>'}${hist.length>jm?`<button class="btn wide" onclick="jm+=pg();render()">Ver mais (${hist.length-jm})</button>`:''}</section>`;
}
function viewAj(){
  const S=db.s,m=S.mq;
  const bands=m.b.map((b,i)=>`<div class="item"><b>${esc(b.n)}</b> <small>· taxa (%) por número de parcelas</small>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:6px">${b.r.map((r,j)=>`<div><label>${j+1}x</label><input type="number" step="0.01" inputmode="decimal" value="${r}" onchange="setBand(${i},${j},this.value)"></div>`).join('')}</div>
  <div class="row" style="margin:6px 0 0">${del2('b'+i,'delBand',[i],'Excluir bandeira')}</div></div>`).join('');
  return `${lg?lgHTML():''}<section class="card"><h2>Loja e comprovante</h2>
  ${S.logo?`<img src="${S.logo}" style="height:${S.lz}px;max-width:100%;object-fit:contain;display:block;margin-bottom:8px" alt="Logotipo">`:''}
  <div class="row"><label class="btn" style="flex:1;text-align:center;margin:0"><input type="file" accept="image/*" hidden onchange="logoPick(this)">${S.logo?'Trocar logotipo':'Escolher logotipo'}</label>${S.logo?`<button class="btn del" onclick="logoDel()">Remover</button>`:''}</div>
  ${S.logo?`<label>Tamanho do logotipo no comprovante: ${S.lz}px</label><input type="range" min="40" max="160" step="5" value="${S.lz}" onchange="setS('lz',this.value)">`:''}
  <label>Nome da loja</label><input value="${esc(S.sn)}" onchange="setS('sn',this.value)">
  <label>Endereço</label><input value="${esc(S.sa)}" onchange="setS('sa',this.value)">
  <label>Telefone</label><input type="tel" inputmode="tel" value="${esc(S.st)}" onchange="setS('st',this.value)">
  <label>CNPJ ou CPF (opcional)</label><input value="${esc(S.sc)}" onchange="setS('sc',this.value)">
  <button class="btn wide" onclick="showRec('demo')">Ver exemplo do comprovante</button></section>
  <section class="card"><h2>Preferências</h2><label>Tema</label><select onchange="setTheme(this.value)">${[['auto','Automático (segue o celular)'],['light','Claro'],['dark','Escuro']].map(x=>`<option value="${x[0]}" ${S.theme===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select>
  <label>Itens por tela nas listas (Produtos, Clientes e Vendas)</label><input type="number" min="3" max="50" inputmode="numeric" value="${S.pg}" onchange="setS('pg',this.value)">
  <label style="display:flex;gap:8px;align-items:center;margin-top:10px;color:var(--tx);font-size:15px"><input type="checkbox" style="width:auto;margin:0" ${S.snd?'checked':''} onchange="setFlag('snd',this.checked)"> Tocar um bip ao ler o código</label>
  <label style="display:flex;gap:8px;align-items:center;color:var(--tx);font-size:15px"><input type="checkbox" style="width:auto;margin:0" ${S.vib?'checked':''} onchange="setFlag('vib',this.checked)"> Vibrar ao ler o código</label>
  <label style="display:flex;gap:8px;align-items:center;color:var(--tx);font-size:15px"><input type="checkbox" style="width:auto;margin:0" ${S.av?'checked':''} onchange="setFlag('av',this.checked);render()"> Mostrar opções avançadas</label>
  <p class="mu" style="margin:0"><small>Divisão da sobra, metas, época do ano e tabela de maquininha por bandeira.</small></p></section>
  <section class="card"><h2>Vendas</h2><label>Desconto padrão para pagamento à vista (%)</label><input type="number" step="0.01" inputmode="decimal" value="${S.dv||0}" onchange="setS('dv',this.value)"></section>
  <section class="card"><h2>Maquininha</h2>
  <label>Como calcular a taxa do cartão de crédito</label><select onchange="setMq('mode',this.value)"><option value="uni" ${m.mode==='uni'?'selected':''}>Taxa única</option>${adv()||m.mode==='tab'?`<option value="tab" ${m.mode==='tab'?'selected':''}>Tabela por bandeira e parcelas</option>`:''}</select>
  ${m.mode==='uni'?`<label>Taxa única (%)</label><input type="number" step="0.01" inputmode="decimal" value="${m.u||0}" onchange="setMq('u',this.value)">`:`<div class="row"><input id="a_b" placeholder="Nova bandeira (ex.: Visa)"><button class="btn pri" onclick="addBand()">Adicionar</button></div>${bands||'<p class="mu">Nenhuma bandeira cadastrada.</p>'}`}
  <p class="mu"><small>Use as taxas do contrato da sua maquininha. Na venda, a taxa ainda pode ser alterada.</small></p></section>`;
}

/* ---------- navegação e utilidades ---------- */
const fd=t=>new Date(t).toLocaleDateString('pt-BR'),ft=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const PAY={v:'À vista',c:'Cartão de crédito',a:'Crediário'};
function itx(v){return v.items.map(i=>i.q+'× '+esc(i.n)).join(', ')}
function dt(k,t,o){return `<details class="card" ${(k in op?op[k]:o)?'open':''} ontoggle="op['${k}']=this.open"><summary>${t}</summary>`}
function del2(k,fn,a,lab){
  return gd===k
    ?`<button class="btn del" style="flex:1" data-a="${esc(JSON.stringify(a))}" onclick="${fn}(...JSON.parse(this.dataset.a))">Confirmar exclusão</button><button class="btn" style="flex:1" onclick="gd='';render()">Cancelar</button>`
    :`<button class="btn del" style="flex:1" data-k="${esc(k)}" onclick="gd=this.dataset.k;render()">${lab||'Excluir'}</button>`;
}
function copyTxt(t,ok){const f=()=>toast('Não foi possível copiar. Selecione o texto e copie.');try{navigator.clipboard.writeText(t).then(()=>toast(ok)).catch(f)}catch(e){f()}}
function showRec(id){tab='vnd';rcp=id;scrollTo(0,0);render()}
function openCli(id){tab='cli';kv=id;scrollTo(0,0);render()}
function viewVnd(){
  let L=db.v.slice().reverse();
  if(vf)L=L.filter(v=>v.cli===vf);
  if(vd){const s=new Date(vd+'T00:00:00').getTime();L=L.filter(v=>v.t>=s&&v.t<s+864e5)}
  return `${dv?devCard():''}${rcp?recHTML(rcp):''}<section class="card"><h2>Vendas (${L.length})</h2>
  <div class="grid"><div><label>Data</label><input type="date" value="${vd}" onchange="vd=this.value;vm=pg();render()"></div>
  <div><label>Cliente</label><select onchange="vf=this.value;vm=pg();render()"><option value="">Todos</option>${db.k.slice().sort(byName).map(c=>`<option value="${c.id}" ${vf===c.id?'selected':''}>${esc(c.name)}</option>`).join('')}</select></div></div>
  ${L.slice(0,vm).map(v=>{const c=cliBy(v.cli);return `<div class="item"><b>${ft(v.t)}</b> · ${money(v.total)}<br><small>${PAY[v.pay]||''}${c?' · '+esc(c.name):''} · ${itx(v)}${devTag(v)}</small><div class="row" style="margin:6px 0 0"><button class="btn" style="flex:1" data-i="${v.id}" onclick="showRec(this.dataset.i)">Comprovante</button><button class="btn" style="flex:1" data-i="${v.id}" onclick="devOpen(this.dataset.i)">Devolver</button></div></div>`}).join('')||'<p class="mu">Nenhuma venda encontrada.</p>'}
  ${L.length>vm?`<button class="btn wide" onclick="vm+=pg();render()">Ver mais (${L.length-vm})</button>`:''}</section>`;
}

/* ---------- backup ---------- */
const QUOTA=5e6;
function stor(){
  let u=0;
  try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);u+=k.length+(localStorage.getItem(k)||'').length}}catch(e){}
  return{used:u,pct:Math.min(100,u/QUOTA*100),left:Math.max(0,QUOTA-u)};
}
function salesLeft(){
  const sv=JSON.stringify(db.m).length+JSON.stringify(db.v).length,per=db.v.length?sv/db.v.length:480;
  return Math.floor(stor().left/Math.max(per,200));
}
function arIn(s,e){return db.ar.filter(a=>{const t=new Date(+a.ym.slice(0,4),+a.ym.slice(5)-1,1).getTime();return t>=s&&t<e})}
function arCutoff(){const d=new Date();return new Date(d.getFullYear(),d.getMonth()-db.s.am,1).getTime()}
function arquivar(){
  const c=arCutoff(),old=db.m.filter(m=>m.t<c);
  if(!old.length)return toast('Não há vendas antigas para arquivar.');
  if(Date.now()-db.s.bl>864e5)return toast('Faça o backup hoje antes de arquivar.');
  if(gd!=='arq'){gd='arq';render();return}
  const sale={};let nv=0;
  old.forEach(m=>{
    if(m.ty!=='out')return;
    const d=new Date(m.t),ym=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');
    let a=db.ar.find(x=>x.ym===ym);if(!a){a={ym:ym,n:0,rev:0,cost:0,itens:0,by:{}};db.ar.push(a)}
    a.rev+=m.q*m.u;a.cost+=m.q*(m.cu||0);a.itens+=m.q;
    const r=a.by[m.c]||(a.by[m.c]={n:db.p[m.c]?db.p[m.c].name:(m.n||''),q:0,l:0,r:0});r.q+=m.q;r.l+=m.q*(m.u-(m.cu||0));r.r+=m.q*m.u;
    if(m.s&&!m.rt&&!sale[m.s]){sale[m.s]=1;a.n++;nv++}
  });
  db.m=db.m.filter(m=>m.t>=c);
  db.v=db.v.filter(v=>v.t>=c||v.cli);
  db.aj=db.aj.filter(x=>x.t>=c);db.rt=db.rt.filter(x=>x.t>=c);
  db.ar.sort((x,y)=>x.ym<y.ym?-1:1);
  gd='';save();toast('Arquivadas '+nv+' vendas antigas.');render();
}
function viewBk(){
  const last=db.s.bl,dias=last?Math.floor((Date.now()-last)/864e5):0;
  const st=stor(),cut=arCutoff(),nOld=db.v.filter(v=>v.t<cut).length,feito=Date.now()-db.s.bl<=864e5;
  return `<section class="card"><h2>Armazenamento</h2>
  <div style="height:12px;border-radius:6px;background:var(--bd);overflow:hidden"><div style="height:100%;width:${Math.round(st.pct)}%;background:${st.pct>=90?'var(--bad)':st.pct>=70?'#f59e0b':'var(--ac)'}"></div></div>
  <p class="mu" style="margin:6px 0 0"><small>${pct(st.pct)} usado (${(st.used/1e6).toFixed(1).replace('.',',')} MB de cerca de 5 MB). Espaço para cerca de ${salesLeft().toLocaleString('pt-BR')} vendas.</small></p>
  <p class="mu" style="margin:0"><small>Vendas detalhadas: ${db.v.length} · Meses arquivados: ${db.ar.length}</small></p>
  <button class="btn wide" style="margin-top:10px" onclick="arquivar()">${gd==='arq'?'Toque de novo: o detalhe de '+nOld+' vendas será apagado':'Arquivar vendas com mais de '+db.s.am+' meses ('+nOld+')'}</button>
  <label style="margin-top:10px">Manter o detalhe das vendas dos últimos</label><select onchange="setS('am',this.value)">${[3,6,12,24].map(m=>`<option value="${m}" ${db.s.am===m?'selected':''}>${m} meses</option>`).join('')}</select>
  <p class="mu" style="margin:0"><small>Guarda faturamento, lucro e rankings de cada mês e apaga o detalhe de cada venda. Vendas de clientes com crediário continuam completas. ${feito?'Backup de hoje registrado.':'Exige um backup feito hoje.'}</small></p></section>
  <section class="card" style="border-left:4px solid #f59e0b"><h2>Importante</h2>
  <ul style="margin:0;padding-left:18px;line-height:1.5">
  <li><b>Seus dados ficam só neste aparelho.</b> Se o celular for perdido ou trocado, ou se o navegador for limpo, eles somem sem um backup.</li>
  <li><b>O app não faz backup sozinho.</b> Ele só lembra você quando o abre. Salve o arquivo no seu Google Drive ou e-mail.</li>
  <li><b>Arquivo sem senha pode ser lido por quem o receber:</b> clientes, telefones e vendas. Prefira proteger com senha.</li>
  <li><b>Esqueceu a senha, perdeu o backup.</b> Não existe senha mestra nem recuperação. Anote a senha em um lugar seguro.</li>
  <li>Guarde mais de uma cópia, por exemplo a última e a anterior.</li></ul></section>
  <section class="card"><h2>Backup</h2>
  <div class="kpi"><small>Último backup</small><b>${last?ft(last):'Nunca feito'}</b>${last?`<small>há ${dias} ${dias===1?'dia':'dias'}</small>`:''}</div>
  <button class="btn pri wide" style="margin-top:10px" onclick="bkShare()">Salvar ou compartilhar arquivo</button>
  <button class="btn wide" onclick="bkDone()">Já salvei (marcar como feito)</button>
  <label style="display:flex;gap:8px;align-items:center;color:var(--tx);font-size:15px;margin-top:10px"><input type="checkbox" style="width:auto;margin:0" ${db.s.bkp?'checked':''} onchange="setFlag('bkp',this.checked);render()"> Proteger o arquivo com senha</label>
  ${db.s.bkp?`<input type="password" id="bkpw" autocomplete="new-password" placeholder="Senha do backup (mínimo 6 caracteres)" value="${esc(bkPw)}" oninput="bkPw=this.value"><p class="mu"><small>Anote a senha em um lugar seguro. Não existe senha mestra nem recuperação: sem ela, o arquivo não abre.</small></p>`:''}
  <label>Lembrete de backup</label><select onchange="setS('bf',this.value)">${[[0,'Desligado'],[7,'Toda semana'],[14,'A cada 2 semanas'],[30,'Todo mês']].map(x=>`<option value="${x[0]}" ${db.s.bf===x[0]?'selected':''}>${x[1]}</option>`).join('')}</select>
  <p class="mu"><small>O arquivo guarda produtos, clientes, vendas, ajustes e o logotipo. No menu que abrir, escolha Google Drive, WhatsApp ou e-mail.</small></p></section>
  <section class="card"><h2>Outras opções</h2>
  <button class="btn wide" onclick="expBk()">Copiar texto do backup</button>
  <textarea id="bk" rows="5" placeholder="O backup aparece aqui. Para restaurar, escolha um arquivo ou cole o texto aqui."></textarea>
  <label class="btn" style="display:block;text-align:center;margin:0 0 8px"><input type="file" accept=".json,application/json,text/plain" hidden onchange="bkRead(this)">Escolher arquivo de backup</label>
  <input type="password" id="rpw" autocomplete="off" placeholder="Senha do arquivo (se for protegido)">
  <button id="bkb" class="btn wide" onclick="impBk()">Restaurar o backup acima</button></section>`;
}
const ENC='estoque-bk-enc';
function b64e(buf){let t='';const a=new Uint8Array(buf);for(let i=0;i<a.length;i+=8192)t+=String.fromCharCode.apply(null,a.subarray(i,i+8192));return btoa(t)}
function b64d(t){const r=atob(t),a=new Uint8Array(r.length);for(let i=0;i<r.length;i++)a[i]=r.charCodeAt(i);return a}
async function bkKey(pw,salt,it){
  const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:it,hash:'SHA-256'},k,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function bkEncrypt(txt,pw){
  const it=250000,salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
  const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},await bkKey(pw,salt,it),new TextEncoder().encode(txt));
  return JSON.stringify({fmt:ENC,v:1,it:it,salt:b64e(salt),iv:b64e(iv),data:b64e(ct)});
}
async function bkDecrypt(o,pw){
  if(!pw)throw new Error('vazia');
  try{
    const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:b64d(o.iv)},await bkKey(pw,b64d(o.salt),o.it||250000),b64d(o.data));
    return JSON.parse(new TextDecoder().decode(pt));
  }catch(e){throw new Error('senha')}
}
async function bkPayload(){
  const t=JSON.stringify(db);
  if(!db.s.bkp)return t;
  if(bkPw.length<6){toast('Digite a senha do backup (mínimo 6 caracteres).');return null}
  return bkEncrypt(t,bkPw);
}
function bkDone(){db.s.bl=Date.now();save();toast('Backup registrado');render()}
function bkDownload(f){
  const u=URL.createObjectURL(f),a=document.createElement('a');
  a.href=u;a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),2000);
  toast('Se o arquivo não foi salvo, use "Copiar texto do backup". Depois toque em "Já salvei".');
}
async function bkShare(){
  const t=await bkPayload();if(t==null)return;
  const f=new File([t],'backup-loja-'+ld(Date.now())+(db.s.bkp?'-protegido':'')+'.json',{type:'application/json'});
  try{
    if(navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'Backup da loja'});bkDone();return}
  }catch(e){if(e.name==='AbortError')return}
  bkDownload(f);
}
function bkRead(inp){
  const f=inp.files[0];inp.value='';if(!f)return;
  const r=new FileReader();
  r.onload=()=>{
    $('bk').value=r.result;
    let enc=false;try{enc=JSON.parse(r.result).fmt===ENC}catch(e){}
    toast(enc?'Arquivo protegido. Digite a senha e toque em "Restaurar o backup acima".':'Arquivo carregado. Toque em "Restaurar o backup acima" para confirmar.');
  };
  r.readAsText(f);
}
async function expBk(){
  const t=await bkPayload();if(t==null)return;
  $('bk').value=t;$('bk').select();copyTxt(t,'Backup copiado. Cole em um local seguro e toque em "Já salvei".');
}
async function impBk(){
  let d;
  try{
    d=JSON.parse($('bk').value);
    if(d&&d.fmt===ENC)d=await bkDecrypt(d,$('rpw').value);
    if(!d.p||!d.m)throw 0;
  }catch(e){return toast(e.message==='senha'?'Senha incorreta ou arquivo danificado.':e.message==='vazia'?'Digite a senha do arquivo.':'Backup inválido')}
  if(gd!=='bk'){gd='bk';$('bkb').textContent='Toque de novo para substituir TODOS os dados atuais';return}
  db=d;fixDb();gd='';save();toast('Backup restaurado');render();
}
pm=cm=vm=pg();uiLoad();applyTheme();matchMedia('(prefers-color-scheme:dark)').addEventListener('change',applyTheme);
planInit();render();
{const n=avCount();if(n)toast(n+(n>1?' avisos pendentes':' aviso pendente'))}