/* Conferência de ponto: cópia da tela de ponto do Metas da Loja (repo meta-lojas: ponto.js, estouro.js e fechamento.js), build 316.
   As contas, os textos e o visual são os de lá. O que é daqui:
   - as batidas vêm do arquivo AFD lido pelo afd.js e ficam em sector().ponto; quem bate no relógio e não está em nenhuma
     escala fica em pontoFora, no primeiro setor da conta;
   - a escala (folga, domingo, férias, horário) vem direto do app: não precisa lançar PDF;
   - "Corrigir" grava em sector().pontoAj e sector().pontoJust. Nada aqui muda a escala.
   Ao mudar uma regra no Metas, mude aqui também (e o contrário). */
(function(){
const PT = { jornada:440, jornada5x2:504, inicio5x2:'2026-12-16', almMax:120, almMin:110, cont:360, maxExtra:120, aviso:30, tol:10 /* só atraso e horas a menos; hora extra conta desde 1 min (build 362) */, jornAprendiz:240 };
const GUARDA_DIAS = 90;
const ESC_ST = { trabalho:'trabalha', folga:'folga', domingo:'domingo trabalhado', ferias:'férias / atestado', feriado_fechado:'feriado · loja fechada', feriado:'feriado' };

/* ---------- a tela (o que no Metas é o site em volta) ---------- */
const S = { ptModo:'dia' };
let casa=null; // elemento do pop-up; a tela fica no shadow root dele
const raiz = () => casa? casa.shadowRoot : document;
const $ = (s, r) => (r||raiz()).querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fD = iso => iso ? `${iso.slice(8)}/${iso.slice(5,7)}/${iso.slice(2,4)}` : '—';
const fimDoMes = m => new Date(Date.UTC(+m.slice(0,4), +m.slice(5,7), 0)).toISOString().slice(0,10);
const nomeLoja = () => 'Supermercados Bom Dia'+(typeof cidadeNome==='function' && cidadeNome()? ' · '+cidadeNome() : '');
function toast(msg, ms=2800){ if(!casa) return window.toast && window.toast(msg); const t=document.createElement('div'); t.className='toast'; t.textContent=msg; raiz().appendChild(t); setTimeout(()=>t.remove(), ms); }
function modal(html){ const r=$('#modalRoot'); r.innerHTML=`<div class="modal-bg"><div class="modal">${html}</div></div>`; return r.firstChild.firstChild; }
function closeModal(){ const r=$('#modalRoot'); if(r) r.innerHTML=''; }
function busy(msg){ modal(`<h2><span class="spin"></span> ${esc(msg)}</h2><p class="muted small">Isso pode levar alguns segundos.</p>`); }
function usarPdfFolha(){ return matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches || !!navigator.standalone; }
function carregarPdfLib(){
  if(window.PDFLib) return Promise.resolve();
  return new Promise((ok,erro)=>{ const sc=document.createElement('script'); sc.src='vendor/pdf-lib.min.js?v=1'; sc.onload=()=>ok(); sc.onerror=()=>erro(new Error('não consegui carregar o gerador de PDF')); document.head.appendChild(sc); });
}
function limpaCache(){ S._ptCache=null; S._ptMesCache=null; S._ptRep=null; }

/* escala 5x2 a partir de 16/12/2026: 42h na semana = 8h24 por dia (antes, 6x1 de 7h20) */
const ptJornada = dia => dia>=PT.inicio5x2? PT.jornada5x2 : PT.jornada;
const ptEh5x2 = dia => dia>=PT.inicio5x2;

const ptHm = x => `${String(Math.floor(x/60)).padStart(2,'0')}:${String(x%60).padStart(2,'0')}`;
const ptH  = x => { const s=x<0?'−':''; x=Math.abs(x); return `${s}${Math.floor(x/60)}h${String(x%60).padStart(2,'0')}`; };
const ptNorm = s => String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toUpperCase().replace(/\s+/g,' ').trim();
const ptNome = s => String(s||'').toLowerCase().split(' ').map(w=>/^(da|de|do|das|dos|e)$/.test(w)? w : w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
const ptIso = d => d.toISOString().slice(0,10);
const ptAddDia = (iso,k) => { const d=new Date(iso+'T12:00:00Z'); d.setUTCDate(d.getUTCDate()+k); return ptIso(d); };
function ptAgoraBR(){ const d=new Date(Date.now()-3*3600e3); return { dia:ptIso(d), min:d.getUTCHours()*60+d.getUTCMinutes() }; }

/* ---------- dados: tudo sai da conta aberta (state), nada é buscado na nuvem aqui ---------- */
const setores = () => window.afdConferir.setoresConta().filter(k=>state.sectors[k]);
/* quem bate no relógio e não está em nenhuma escala; conta presa a um setor não vê os outros */
const foraDaEscala = () => window.SETOR_TRAVADO? null : (state.sectors[setores()[0]]||{}).pontoFora || null;
const infoPonto = () => setores().map(k=>state.sectors[k].pontoInfo).filter(Boolean).sort((a,b)=>String(b.lido).localeCompare(String(a.lido)))[0] || null;
/* onde ficam as batidas e correções de cada pessoa: chave "setor|nome" ou "fora|pis" */
function lugarDe(pis){ const i=pis.indexOf('|'), k=pis.slice(0,i), n=pis.slice(i+1); return { k, n, o: k==='fora'? foraDaEscala() : state.sectors[k] }; }
function diasComPonto(){
  const ds=new Set(), f=foraDaEscala();
  [...setores().map(k=>state.sectors[k]), f].forEach(o=>{ if(o) Object.keys(o.ponto||{}).forEach(d=>{ if(Object.values(o.ponto[d]).some(v=>v.length)) ds.add(d); }); });
  return [...ds].sort().reverse();
}
/* fechamento da loja no dia (o maior entre os setores; feriado com horário especial vale) */
const fechaDoSetor = (k,dia) => window.afdConferir.como(k, ()=>{ const d=new Date(dia+'T12:00:00'), he=horarioEspecial(d); return he && he.fecha<1440? he.fecha : mins(d.getDay()===0? fechaDom() : fechaSem()); });
const fechaLoja = dia => { const ks=setores().filter(k=>Object.keys(state.sectors[k].ponto||{}).length); return Math.max(...(ks.length?ks:setores()).map(k=>fechaDoSetor(k,dia))); };

/* monta os dados do período: batidas do relógio + lançadas à mão − removidas, justificativas e escala */
function carregarPonto(dia, ini0){
  const ini=ini0||ptAddDia(dia,-10);
  const A={ nomes:{}, apr:{}, bat:{}, man:{}, rem:{}, just:{}, esc:{}, setor:{}, maxDia:'', semPar:[], naEscala:0, semNomes:window.afdConferir.semNomes(), visto:{}, saiu:{} };
  const poe=(o,p,d,v)=>{ (o[p]=o[p]||{})[d]=v; };
  /* build 319: a mesma pessoa conta uma vez só, mesmo com o nome guardado de outro jeito em dias antigos (maiúsculas, "Da", espaço a mais)
     ou em dois setores: a chave é o nome e o setor que estão na escala do dia; todas as batidas dela são somadas ali */
  const dono={}, chave=(k,n)=>{ const x=ptNorm(n); return dono[x]=dono[x]||k+'|'+n; };
  window.afdConferir.escalaDoDia(dia).forEach(e=>chave(e.k,e.nome));
  for(const k of setores()) for(const r of (state.roster?.[k]||[])) if(r&&r.name) chave(k,r.name);
  const soma={}; // pessoa → dia → batidas do relógio, lançadas e tiradas
  const junta=(o,chaveDe,nomeDe)=>{ if(!o) return;
    const dias=new Set([...Object.keys(o.ponto||{}), ...Object.keys(o.pontoAj||{})]);
    for(const d of dias){ if(d<ini || d>dia) continue; const P=o.ponto?.[d]||{}, J=o.pontoAj?.[d]||{};
      for(const n of new Set([...Object.keys(P), ...Object.keys(J)])){ const p=chaveDe(n), x=(soma[p]=soma[p]||{}), y=(x[d]=x[d]||{bat:[],mais:{},menos:{}});
        A.nomes[p]=nomeDe(n,p); y.bat.push(...(P[n]||[])); Object.assign(y.mais,J[n]?.mais); Object.assign(y.menos,J[n]?.menos); } }
    for(const d in (o.pontoJust||{})) if(d>=ini && d<=dia) for(const n in o.pontoJust[d]){ const p=chaveDe(n); poe(A.just,p,d,{j:o.pontoJust[d][n]}); A.nomes[p]=nomeDe(n,p); } };
  const comPonto=new Set(); // quem o relógio conhece: sem isso, nome não ligado viraria falta todo dia
  for(const k of setores()){ const o=state.sectors[k]; 
    for(const d in (o.ponto||{})) for(const n in o.ponto[d]) if(o.ponto[d][n].length){ const p=chave(k,n); comPonto.add(p); if(!(A.visto[p]>=d)) A.visto[p]=d; }
    for(const d in (o.pontoAj||{})) for(const n in o.pontoAj[d]) comPonto.add(chave(k,n));
    junta(o, n=>chave(k,n), (n,p)=>p.slice(p.indexOf('|')+1)); }
  const f=foraDaEscala(); if(f){ const eDe=n=>dono[ptNorm(f.nomes?.[n]||'')]; // build 325: já tem linha com o nome dela: soma ali, não abre outra
    for(const d in (f.ponto||{})) for(const n in f.ponto[d]){ const p=eDe(n); if(p && f.ponto[d][n].length){ comPonto.add(p); if(!(A.visto[p]>=d)) A.visto[p]=d; } }
    junta(f, n=>eDe(n)||'fora|'+n, (n,p)=>p.startsWith('fora|')? f.nomes?.[n]||`SEM NOME ${String(n).slice(-4)}` : p.slice(p.indexOf('|')+1)); for(const p in (f.apr||{})) A.apr['fora|'+p]=true; }
  for(const p in soma) for(const d in soma[p]){ const {bat,mais,menos}=soma[p][d];
    const v=[...new Set([...bat.filter(h=>!(h in menos)), ...Object.keys(mais).map(Number)])].sort((a,b)=>a-b);
    if(v.length){ poe(A.bat,p,d,v); if(d>A.maxDia) A.maxDia=d; }
    if(Object.keys(mais).length) poe(A.man,p,d,Object.fromEntries(Object.entries(mais).map(([h,m])=>[h,{motivo:m}])));
    if(Object.keys(menos).length) poe(A.rem,p,d,Object.fromEntries(Object.keys(menos).map(h=>[h,{motivo:'batida errada'}]))); }
  /* escala do app: folga, domingo, férias e horário de cada dia */
  /* build 322: vai 7 dias para a frente, para os alertas de amanhã e da semana (batidas continuam só até o dia) */
  for(let d=ini, ate=ptAddDia(dia,7); d<=ate; d=ptAddDia(d,1)) { const fech={}; for(const e of window.afdConferir.escalaDoDia(d)){ const p=chave(e.k,e.nome);
    if(!comPonto.has(p)) continue;
    const ja=A.esc[p]?.[d]; if(ja && !(ja.status==='folga' && e.status!=='folga')) continue; // está em dois setores: vale onde trabalha
    (A.esc[p]=A.esc[p]||{})[d]={...e, setor:SECTORS[e.k], fech:(fech[e.k]=fech[e.k]??fechaDoSetor(e.k,d)), nome_escala:e.nome}; A.nomes[p]=A.nomes[p]||e.nome; if(d<=dia||!A.setor[p]) A.setor[p]={setor:SECTORS[e.k], posto:e.posto}; } }
  for(const k of setores()) for(const r of (state.roster?.[k]||[])){ if(!r||!r.name) continue; const p=chave(k,r.name); if(r.aprendiz) A.apr[p]=true;
    if(A.nomes[p] && !A.setor[p]) A.setor[p]={setor:SECTORS[k], posto:''}; }
  /* pessoas da escala que o relógio não conhece (só setores com alguém de verdade) */
  for(const e of window.afdConferir.escalaDoDia(ptAgoraBR().dia)){ if(e.status==='ferias') continue; const semNome=/^colaboradora \d+$/i.test(e.nome);
    if(semNome && !setorEmUso(e.k)) continue; A.naEscala++; if(!comPonto.has(chave(e.k,e.nome)) && !(state.sectors[e.k].pontoInfo?.semBatida||[]).includes(e.nome)) A.semPar.push(e); }
  /* build 329: quem saiu da empresa (marcado no ✏️ corrigir) não gera mais alerta da data em diante;
     se bater ponto de novo nessa data ou depois, volta a aparecer. A escala não muda. */
  for(const k of setores()) for(const [n,d0] of Object.entries(state.sectors[k].pontoSaiu||{})){ const p=chave(k,n);
    if(Object.keys(A.bat[p]||{}).some(d=>d>=d0)) continue;
    A.saiu[p]=d0; for(const d in (A.esc[p]||{})) if(d>=d0) delete A.esc[p][d]; }
  const i=infoPonto(); if(i){ A.arquivo=i.arquivo||''; A.empresa=i.empresa; if(i.gerado) A.gerado=i.gerado; else if(i.lido && A.maxDia){ const u=ultimaBatida(A); A.gerado={dia:A.maxDia, min:u, ult:true}; } }
  return A;
}
const setorEmUso = k => (state.roster?.[k]||[]).some(r=>r&&r.name&&!/^colaboradora \d+$/i.test(r.name));
/* arquivo no formato novo (Portaria 671) não diz a hora em que foi gerado: vale a última batida */
const ultimaBatida = A => Math.max(0, ...Object.values(A.bat).flatMap(o=>o[A.maxDia]||[]));


/* corrigir o ponto de uma pessoa num dia: tirar batida errada, lançar batida que faltou, justificar o dia */
function corrigirPonto(pis, dia, A, depois){
  if(window.soVer()) return;
  const nome=ptNome(A.nomes[pis]||pis);
  const afd=new Set(); const man=A.man[pis]?.[dia]||{}; const rem=A.rem[pis]?.[dia]||{};
  (A.bat[pis]?.[dia]||[]).forEach(h=>{ if(!man[h]) afd.add(h); });
  const todas=[...new Set([...(A.bat[pis]?.[dia]||[]), ...Object.keys(rem).map(Number)])].sort((a,b)=>a-b);
  const j=A.just[pis]?.[dia]?.j;
  const m=modal(`<h2>✏️ Corrigir ponto</h2><p class="sub" style="margin:-4px 0 10px"><b>${esc(nome)}</b> · ${fD(dia)}</p>
    <div class="pp-l">${todas.map(h=>{ const ehMan=!!man[h], ehRem=!!rem[h];
      return `<div class="pp-i"><div class="pp-p"><b style="${ehRem?'text-decoration:line-through;color:var(--muted)':''}">${ptHm(h)}</b> <span class="small muted">${ehMan?'lançada à mão'+(man[h].motivo?' · '+esc(man[h].motivo):''):ehRem?'removida'+(rem[h].motivo?' · '+esc(rem[h].motivo):''):'do relógio'}</span></div>
        <div class="pp-n">${ehRem?`<button class="btn" data-pv="${h}">desfazer</button>`:`<button class="btn" data-px="${h}">✕ tirar</button>`}</div></div>`; }).join('')||'<div class="small muted">sem batidas neste dia</div>'}</div>
    <h3 style="margin:14px 0 6px">Lançar batida que faltou</h3>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
      <label class="f" style="margin:0">Horário<input type="time" id="pcH"></label>
      <label class="f" style="margin:0;flex:1;min-width:180px">Motivo<select id="pcM"><option>Esqueceu de bater</option><option>Relógio com problema</option><option>Trabalho externo</option><option>Ajuste combinado</option><option>Outro</option></select></label>
      <button class="btn p" id="pcAdd">＋ Lançar</button></div>
    <h3 style="margin:14px 0 6px">Justificar o dia</h3>
    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
      <label class="f" style="margin:0"><select id="pcJ"><option value="">— sem justificativa —</option>${[['folga','Folga'],['atestado','Atestado'],['ferias','Férias'],['dispensa','Dispensa'],['falta','Falta'],['outro','Outro']].map(([v,t])=>`<option value="${v}" ${j?.tipo===v?'selected':''}>${t}</option>`).join('')}</select></label>
      <label class="f" style="margin:0;flex:1;min-width:180px"><input id="pcO" placeholder="observação (opcional)" value="${esc(j?.obs||'')}"></label>
      <button class="btn" id="pcJs">Salvar justificativa</button></div>
    <label class="small" style="display:flex;gap:6px;align-items:center;margin-top:12px"><input type="checkbox" id="pcApr" ${A.apr[pis]?'checked':''}> É aprendiz de 4h (sem almoço e sem hora extra)</label>
    ${pis.startsWith('fora|')?'':`<label class="small" style="display:flex;gap:6px;align-items:center;margin-top:8px"><input type="checkbox" id="pcSaiu" ${A.saiu?.[pis]?'checked':''}> Saiu da empresa: parar os alertas dela a partir de ${fD(A.saiu?.[pis]||dia)} (se bater ponto de novo, volta a aparecer; a escala não muda)</label>`}
    <div class="note err hide" id="pcErr" style="margin-top:8px"></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="mN">Fechar</button></div>`);
  const err=t=>{ const e=$('#pcErr',m); e.textContent=t; e.classList.remove('hide'); };
  const { k, n, o } = lugarDe(pis);
  const grava=(campo, muda)=>{ const P=(o[campo]=o[campo]||{}), D=(P[dia]=P[dia]||{}); muda(D);
    if(!Object.keys(D).length) delete P[dia];
    const corte=ptAddDia(ptAgoraBR().dia,-GUARDA_DIAS); Object.keys(P).forEach(d=>{ if(d<corte) delete P[d]; }); };
  const ajusta=fn=>grava('pontoAj', D=>{ const x=D[n]||{}; x.mais=x.mais||{}; x.menos=x.menos||{}; fn(x); if(Object.keys(x.mais).length||Object.keys(x.menos).length) D[n]=x; else delete D[n]; });
  const fim=()=>{ closeModal(); limpaCache(); if(typeof save==='function') save(); toast('Ponto corrigido ✔'); depois&&depois(); };
  $('#mN',m).onclick=closeModal;
  m.querySelectorAll('[data-px]').forEach(b=>b.onclick=()=>{ const h=+b.dataset.px; ajusta(x=>{ if(man[h]) delete x.mais[h]; else x.menos[h]=1; }); fim(); });
  m.querySelectorAll('[data-pv]').forEach(b=>b.onclick=()=>{ ajusta(x=>{ delete x.menos[+b.dataset.pv]; }); fim(); });
  $('#pcAdd',m).onclick=()=>{ const v=$('#pcH',m).value; if(!v) return err('Informe o horário.'); const [hh,mm]=v.split(':').map(Number); const h=hh*60+mm;
    if((A.bat[pis]?.[dia]||[]).includes(h)) return err('Já existe batida nesse horário.');
    ajusta(x=>{ if(x.menos[h]) delete x.menos[h]; else x.mais[h]=$('#pcM',m).value; }); fim(); };
  $('#pcJs',m).onclick=()=>{ const t=$('#pcJ',m).value, obs=$('#pcO',m).value||''; grava('pontoJust', D=>{ if(t) D[n]={tipo:t, obs}; else delete D[n]; }); fim(); };
  const sx=$('#pcSaiu',m); if(sx) sx.onchange=e=>{ if(k==='fora') return;
    const S=(o.pontoSaiu=o.pontoSaiu||{}); if(e.target.checked) S[n]=A.saiu?.[pis]||dia; else delete S[n];
    if(!Object.keys(S).length) delete o.pontoSaiu; fim(); };
  $('#pcApr',m).onchange=e=>{ const sim=e.target.checked;
    if(k==='fora'){ o.apr=o.apr||{}; if(sim) o.apr[n]=1; else delete o.apr[n]; }
    else { const r=(state.roster?.[k]||[]).find(r=>r&&r.name===n); if(!r) return err('Essa pessoa não está mais no cadastro do setor.'); if(sim) r.aprendiz=true; else delete r.aprendiz; }
    fim(); };
}

/* analisa um dia: devolve pessoas, alertas, extras etc. */
function conferirDia(A, dia, NOW, passado){
  const dom = new Date(dia+'T12:00:00Z').getUTCDay()===0;
  const FECH_LOJA = fechaLoja(dia); // fechamento da loja; cada pessoa usa o do setor dela
  let ultima=-1; for(const p in A.bat) for(const x of (A.bat[p][dia]||[])) ultima=Math.max(ultima,x);
  const CORTE = (A.gerado && A.gerado.dia===dia)? A.gerado.min : (ultima>=0? ultima : NOW);
  const REF = ultima>=0? Math.min(NOW, Math.max(ultima, CORTE)) : NOW;
  const al=[], pessoas=[], extras=[];
  const add=(k,n,d,extra={})=>al.push({k,n,d,...extra});
  for(const pis in A.bat){
    const v=[...new Set(A.bat[pis][dia]||[])].sort((a,b)=>a-b); if(!v.length) continue;
    const n=ptNome(A.nomes[pis]), apr=!!A.apr[pis], E0=A.esc?.[pis]?.[dia], J = apr? PT.jornAprendiz : (!dom && E0?.carga) || ptJornada(dia), FECH = E0?.fech ?? FECH_LOJA;
    const pares=[]; for(let i=0;i+1<v.length;i+=2) pares.push([v[i],v[i+1]]);
    const trab=pares.reduce((a,[x,y])=>a+y-x,0), intervalos=[]; for(let i=1;i+1<v.length;i+=2) intervalos.push(v[i+1]-v[i]);
    const aberto=v.length%2===1;
    const P={pis,n,apr,v,trab,J,FECH,intervalos, man:Object.keys(A.man?.[pis]?.[dia]||{}).length, just:A.just?.[pis]?.[dia]?.j||null};
    // escala da semana: bateu ponto na folga / entrou depois do horário da escala
    const esc=A.esc?.[pis]?.[dia]; P.esc=esc||null;
    /* build 322: entrou longe do horário dela e em cima do horário de outro turno do mesmo posto */
    const longe=esc?.entrada!=null? Math.abs(v[0]-esc.entrada) : 0;
    const outro=!apr && longe>30? (esc.outros||[]).filter(o=>Math.abs(o.entrada-v[0])<=20).sort((a,b)=>Math.abs(a.entrada-v[0])-Math.abs(b.entrada-v[0]))[0] : null;
    if(esc && ['folga','ferias','feriado_fechado'].includes(esc.status)) add('TRABALHOU NA FOLGA',n,`pela escala era ${ESC_ST[esc.status]||esc.status}, mas bateu ponto às ${ptHm(v[0])}`,{tipo:'clt'});
    else if(esc && esc.entrada!=null && v[0]>esc.entrada+PT.tol) add('ATRASO NA ENTRADA',n,`entrou ${ptHm(v[0])} — pela escala era ${ptHm(esc.entrada)} (${ptH(v[0]-esc.entrada)} de atraso)`,{tipo:'perda',troca:!!outro}); // com troca de turno, na tela do dia vale só o aviso da troca
    if(outro) add('OUTRO TURNO',n,`entrou ${ptHm(v[0])}, horário do ${outro.nome} (${ptHm(outro.entrada)}), mas na escala está no ${esc.turno} (${ptHm(esc.entrada)}) — troca sem lançar?`,{m:Math.abs(v[0]-esc.entrada)});
    // almoço
    if(intervalos.length && !apr){ const alm=Math.max(...intervalos); P.alm=alm;
      if(alm>PT.almMax) add('ALMOÇO > 2h',n,`almoço de ${ptH(alm)} (${alm-PT.almMax} min a mais)`,{tipo:'alm',leve:alm-PT.almMax<=2});
      if(alm<PT.almMin) add('ALMOÇO < 1h50',n,`almoço de ${ptH(alm)} (${PT.almMin-alm} min a menos)`,{tipo:'alm',leve:PT.almMin-alm<=2});
      intervalos.forEach(x=>{ if(x!==alm) add('PAUSA EXTRA',n,`pausa a mais de ${ptH(x)}`,{tipo:'alm'}); });
    }
    for(const [x,y] of pares) if(y-x>PT.cont && !apr) add('MAIS DE 6h SEM PAUSA',n,`${ptHm(x)}–${ptHm(y)} = ${ptH(y-x)} seguidas`,{m:y-x});
    const tarde = v.length===2 && v[0]>=12*60 && trab>=3*60;      // turno só da tarde: 2 batidas = turno fechado
    if(!aberto){
      if(!apr && !tarde && v.length===2 && trab<J-60 && NOW-v[1]<4*60 && NOW<1440){
        const fora=Math.max(0,NOW-v[1]); P.st='intervalo'; P.volta=v[1]+PT.almMax;
        P.txt=`no intervalo desde ${ptHm(v[1])} (${ptH(fora)})`;
        if(fora>PT.almMax) add('ATRASO NA VOLTA DO ALMOÇO',n,`saiu ${ptHm(v[1])}, já são ${ptH(fora)} fora (devia voltar até ${ptHm(v[1]+PT.almMax)})`,{m:fora});
        else if(fora>PT.almMax-15) add('PERTO DE 2h DE ALMOÇO',n,`saiu ${ptHm(v[1])}, precisa voltar até ${ptHm(v[1]+PT.almMax)}`,{m:fora});
        P.prev = v[1]+PT.almMax + (J-trab);
        if(REF-v[1]>3*60) add('PERDA: NÃO VOLTOU / BATIDA FALTANDO',n,`saiu ${ptHm(v[1])} e não bateu mais — foi embora ou esqueceu de bater?`,{tipo:'perda'});
      } else {
        const ex=trab-J; P.st='saiu'; P.saida=v[v.length-1]; P.saldo=ex;
        P.txt=`saiu ${ptHm(P.saida)} · trabalhou ${ptH(trab)} · saldo ${ex>=0?'+':''}${ptH(ex)}`;
        if(apr){ if(ex>0) add('APRENDIZ PASSOU DE 4h',n,`trabalhou ${ptH(trab)} — ${ex} min acima das 4h (aprendiz não pode fazer extra)`,{m:ex}); }
        else {
          if(ex>0) extras.push({n,ex});
          if(ex>PT.maxExtra) add('MAIS DE 2h EXTRAS',n,`fez ${ptH(ex)} de extra`,{m:ex});
          if(trab>6*60 && !intervalos.length) add('SEM INTERVALO',n,`trabalhou ${ptH(trab)} sem intervalo`);
        }
        if(!dom && !apr && ex<-PT.tol && !(tarde && trab<=4*60+15)) add('PERDA: SAIU ANTES / HORAS A MENOS',n,`trabalhou ${ptH(trab)} — ${ptH(-ex)} abaixo da jornada (saída ${ptHm(P.saida)})`,{tipo:'perda'});
        if(apr && ex<-PT.tol && !dom) add('PERDA: SAIU ANTES / HORAS A MENOS',n,`aprendiz trabalhou ${ptH(trab)} — ${ptH(-ex)} abaixo das 4h`,{tipo:'perda'});
      }
    } else if(passado){
      // dia que já terminou: número ímpar de batidas = falta a batida de saída (não é hora extra)
      const ini=v[v.length-1]; P.st='aberto'; P.saida=ini; P.saldo=trab-J;
      P.txt=`sem a batida de saída · última batida ${ptHm(ini)} · ${ptH(trab)} contados`;
      add('PERDA: NÃO VOLTOU / BATIDA FALTANDO',n,`última batida ${ptHm(ini)} e não tem a saída: esqueceu de bater? Use ✏️ corrigir para lançar.`,{tipo:'perda'});
    } else {
      const ini=v[v.length-1], agoraTrab=trab+Math.max(0,NOW-ini), trecho=Math.max(0,NOW-ini);
      let prev=ini+(J-trab);
      /* ainda não teve intervalo e a jornada passaria de 6h seguidas:
         - domingo / turno que não cabe almoço → sai com 6h menos 10 min de folga (nunca passa das 6h)
         - dia normal → previsão já contando as 2h de almoço, e avisa até que horas precisa almoçar */
      if(!apr && !intervalos.length && prev-ini>PT.cont){
        const lim=ini+PT.cont-PT.tol;
        if(dom || FECH-ini < J+PT.almMin){ prev=Math.min(prev, lim); P.prevObs=`sem almoço: 6h menos ${PT.tol} min`; }
        else { prev=ini+(J-trab)+PT.almMax; P.prevObs=`com 2h de almoço · almoçar até ${ptHm(lim)}`; }
      }
      P.st='trab'; P.prev=prev; P.agoraTrab=agoraTrab;
      /* se ficar até o fechamento: quem ainda não almoçou (e tem jornada com almoço) vai tirar as 2h de almoço no meio */
      const almPend = (!apr && !intervalos.length && !dom && FECH-ini >= J+PT.almMin) ? PT.almMax : 0;
      P.saldoFech = trab+(FECH-ini)-almPend-J;
      P.txt=`trabalhando · ${ptH(agoraTrab)} no dia · ${ptH(trecho)} seguidas${!intervalos.length && !apr && J>PT.cont && agoraTrab<J?' · ainda não almoçou':''}`;
      if(apr){
        const ex=agoraTrab-J;
        if(ex>0) add('APRENDIZ PASSOU DE 4h',n,`completou 4h às ${ptHm(prev)} e não bateu a saída — já está com +${ex} min (aprendiz não pode fazer extra)${prev>CORTE?' · pode ter saído depois da geração do arquivo':''}`,{m:ex});
        else if(NOW>=prev-PT.aviso) add('APRENDIZ PERTO DE 4h',n,`completa 4h às ${ptHm(prev)} — tem que bater a saída até lá`,{m:agoraTrab});
      } else {
        const lim6=ini+PT.cont;
        if(trecho>PT.cont) add('MAIS DE 6h SEM PAUSA',n,`desde ${ptHm(ini)}, já são ${ptH(trecho)} seguidas`,{m:trecho});
        else if(NOW>=lim6-PT.aviso && prev>=lim6-PT.tol) add('PERTO DE 6h SEM PAUSA',n,`desde ${ptHm(ini)} — completa 6h às ${ptHm(lim6)}${P.prevObs&&!intervalos.length&&prev<lim6?` · sem almoço: bater a saída até ${ptHm(prev)}`:''}`,{m:trecho});
        else if(!intervalos.length && trab===0 && FECH-ini<=PT.cont+15 && ini+240<=NOW+PT.aviso && prev>ini+240)
          add('PAUSA DE 15 MIN',n,`entrou ${ptHm(ini)} sem intervalo; completa 4h às ${ptHm(ini+240)} → precisa de 15 min de pausa`,{m:trecho});
        const exAgora=agoraTrab-J, lim2=ini+(J+PT.maxExtra-trab);
        if(exAgora>PT.maxExtra) add('MAIS DE 2h EXTRAS',n,`já está com ${ptH(exAgora)} de extra (saída prevista era ${ptHm(prev)})`,{m:exAgora});
        else if(exAgora>0) add('PASSOU DA SAÍDA',n,`saída prevista ${ptHm(prev)} — se ainda estiver na loja já está com +${ptH(exAgora)}; passa de 2h extras às ${ptHm(lim2)}.${prev>CORTE?' A saída prevista é depois da geração do arquivo — pode já ter saído.':' Esqueceu de bater?'}`,{m:exAgora});
        else if(P.saldoFech>PT.maxExtra && prev>=FECH-90) add('RISCO DE +2h EXTRAS',n,`saída prevista ${ptHm(prev)}; se ficar até o fechamento (${ptHm(FECH)}) faz ${ptH(P.saldoFech)} de extra${almPend?' (já descontando as 2h de almoço)':''}`,{m:P.saldoFech});
      }
      if(REF-prev>3*60) add('PERDA: NÃO VOLTOU / BATIDA FALTANDO',n,`última batida ${ptHm(ini)}, sem saída há mais de 3h do previsto`,{tipo:'perda'});
    }
    // CLT: interjornada e dias seguidos (7+ dias sem folga só conta de 16/12 em diante, a pedido do gerente: na 6x1 o rodízio do domingo emendava dias)
    const ontem=ptAddDia(dia,-1), bo=A.bat[pis][ontem];
    if(bo && bo.length){ const fim=Math.max(...bo), desc=(1440-fim)+v[0]; if(desc<11*60) add('INTERJORNADA < 11h',n,`saiu ontem ${ptHm(fim)} e entrou hoje ${ptHm(v[0])} — descanso de ${ptH(desc)}`,{tipo:'clt'}); }
    /* build 322: 11h de descanso até a entrada de amanhã, antes de dar problema */
    const am11=A.esc?.[pis]?.[ptAddDia(dia,1)]?.entrada;
    if(!passado && am11!=null && P.st!=='aberto'){ // build 365: quem está no almoço também conta, pela saída prevista
      const lim=am11+1440-660, sai=P.st==='saiu'? P.saida : Math.max(NOW,P.prev);
      if(sai>lim) add('DESCANSO ATÉ AMANHÃ',n, P.st==='saiu'? `saiu ${ptHm(sai)}: amanhã só pode entrar a partir das ${ptHm(sai+660-1440)}, e a escala é ${ptHm(am11)}`
        : `amanhã entra às ${ptHm(am11)}: para ter 11h de descanso ${NOW>lim?'tinha':'tem'} que sair até ${ptHm(lim)}. Se sair às ${ptHm(sai)}, só pode entrar a partir das ${ptHm(sai+660-1440)}`,{tipo:'clt',m:sai-lim});
    }
    let seq=1, d=ontem; while(A.bat[pis][d]?.length){ seq++; d=ptAddDia(d,-1); }
    P.seq=seq; if(seq>=7 && dia>=PT.inicio5x2) add('7+ DIAS SEGUIDOS SEM FOLGA',n,`${seq}º dia seguido trabalhando`,{tipo:'clt'});
    if(ptEh5x2(dia)){ // 5x2: no máximo 5 dias seguidos e 2 folgas por semana (segunda a domingo); conta só a partir do início da 5x2
      let s5=1, d5=ontem; while(d5>=PT.inicio5x2 && A.bat[pis][d5]?.length){ s5++; d5=ptAddDia(d5,-1); }
      const am=A.esc?.[pis]?.[ptAddDia(dia,1)];
      if(!passado && s5>=5 && am && am.entrada!=null) add('AMANHÃ PRECISA FOLGAR',n,`hoje é o ${s5}º dia seguido e na 5x2 o máximo é 5, mas amanhã a escala manda trabalhar às ${ptHm(am.entrada)}`,{tipo:'clt',m:s5});
      if(s5>=6 && seq<7) add('5x2: 6º DIA SEGUIDO',n,`${s5}º dia seguido trabalhando — na 5x2 o máximo é 5`,{tipo:'clt'});
      const dw=(new Date(dia+'T12:00:00Z').getUTCDay()+6)%7; let trabSem=0;
      for(let k=0;k<=dw;k++){ const dd=ptAddDia(dia,-k); if(dd>=PT.inicio5x2 && A.bat[pis][dd]?.length) trabSem++; }
      if(trabSem>=6) add('5x2: SEM 2 FOLGAS NA SEMANA',n,`${trabSem}º dia trabalhado nesta semana (seg a dom) — não vai ter as 2 folgas`,{tipo:'clt'});
    }
    if(P.just) for(let i=al.length-1;i>=0;i--) if(al[i].n===n && al[i].tipo==='perda') al.splice(i,1); // dia justificado (atestado, folga…)
    pessoas.push(P);
  }
  /* build 322: trabalhou na folga nesta semana (domingo a sábado) e não ganhou outra no lugar.
     Conta as folgas da escala e os descansos de verdade: dia passado sem batida e folga que ainda vem. Dia passado só vale no sábado, com a semana fechada. */
  const dSem=new Date(dia+'T12:00:00Z').getUTCDay();
  if(!passado || dSem===6) for(const pis in (A.esc||{})){
    let folgas=0, descansos=0, ok=true; const trabFolga=[];
    for(let k=0;k<7 && ok;k++){ const d=ptAddDia(dia,k-dSem), e=A.esc[pis][d]; if(!e || e.status==='ferias'){ ok=false; break; }
      const folga=e.status==='folga', bateu=!!A.bat[pis]?.[d]?.length; if(folga) folgas++;
      if(d>dia){ if(folga) descansos++; continue; }
      if(folga && bateu) trabFolga.push(d);
      if(!bateu && e.status!=='feriado_fechado' && (folga || d<dia || passado)) descansos++; }
    if(!ok || !trabFolga.length || descansos>=folgas || (trabFolga.length===1 && trabFolga[0]===dia && !passado)) continue; // a de hoje já tem o aviso "Bateu ponto na folga"
    add('FOLGA SEM COMPENSAR',ptNome(A.nomes[pis]),`trabalhou na folga (${trabFolga.map(d=>fD(d).slice(0,5)).join(' e ')}) e não tem outra no lugar até sábado: a escala dá ${folgas} folga${folgas>1?'s':''} na semana e vai ficar com ${descansos}`,{tipo:'clt',m:folgas-descansos});
  }
  // quem trabalhou nos últimos 7 dias e não bateu neste dia
  // com a escala: folga não aparece como falta; dia de trabalho sem batida = FALTA (ou NÃO CHEGOU, hoje)
  const faltou=[], folgaEsc=[]; const temEsc=Object.values(A.esc||{}).some(x=>x[dia]);
  if(dia<=A.maxDia || dia===ptAgoraBR().dia){
    const cand=new Set([...Object.keys(A.bat), ...Object.keys(A.esc||{}).filter(p=>A.esc[p][dia])]);
    for(const pis of cand){ if(A.bat[pis]?.[dia]?.length) continue; if(A.saiu?.[pis] && dia>=A.saiu[pis]) continue;
      const e=A.esc?.[pis]?.[dia], n=ptNome(A.nomes[pis]||e?.nome_escala||pis), just=A.just?.[pis]?.[dia]?.j||null, apr=!!A.apr[pis];
      let ult=null; for(let k=1;k<=7;k++){ const d=ptAddDia(dia,-k); if(A.bat[pis]?.[d]?.length){ ult=d; break; } }
      if(e){
        if(['folga','ferias','feriado_fechado'].includes(e.status)){ folgaEsc.push({pis,n,st:e.status}); continue; }
        if(A.semNomes && !(A.visto[pis]>=dia)) continue; // build 323: arquivo sem os nomes, a batida dela pode estar só com o número
        const lim=(e.entrada??0)+30; let aguarda=false;
        if(!just){
          if(passado) add('FALTA',n,`pela escala trabalhava (${ptHm(e.entrada)}–${ptHm(e.saida)}) e não bateu ponto`,{tipo:'falta'});
          else if(Math.min(NOW,CORTE)>=lim) add('NÃO CHEGOU',n,`entrada pela escala ${ptHm(e.entrada)} — até ${ptHm(CORTE)} (último arquivo do relógio) não bateu ponto`,{tipo:'falta',m:CORTE-(e.entrada??CORTE)});
          else aguarda=true; }
        faltou.push({pis,n,ult,apr,just,esc:e,falta:!just&&!aguarda,aguarda});
      } else if(ult) faltou.push({pis,n,ult,apr,just});
    }
  }
  faltou.sort((a,b)=>(b.falta?1:0)-(a.falta?1:0) || String(b.ult||'').localeCompare(String(a.ult||'')) || a.n.localeCompare(b.n));
  return { dia, dom, FECH:FECH_LOJA, NOW, ultima, CORTE, pessoas, al, extras, faltou, folgaEsc, temEsc };
}

/* build 320: do mais perigoso para o menos (6h sem pausa e hora extra primeiro); dentro do mesmo problema, quem passou mais tempo vem antes */
const PT_ORDEM = ['MAIS DE 6h SEM PAUSA','MAIS DE 2h EXTRAS','APRENDIZ PASSOU DE 4h','ATRASO NA VOLTA DO ALMOÇO','TRABALHOU NA FOLGA','AMANHÃ PRECISA FOLGAR','DESCANSO ATÉ AMANHÃ','FOLGA SEM COMPENSAR','NÃO CHEGOU','FALTA','PASSOU DA SAÍDA','PERTO DE 6h SEM PAUSA',
  'RISCO DE +2h EXTRAS','APRENDIZ PERTO DE 4h','PAUSA DE 15 MIN','PERTO DE 2h DE ALMOÇO','OUTRO TURNO'];
const PT_GRAV = [...PT_ORDEM,'SEM INTERVALO','INTERJORNADA < 11h','7+ DIAS SEGUIDOS SEM FOLGA','5x2: 6º DIA SEGUIDO','5x2: SEM 2 FOLGAS NA SEMANA','PERDA: NÃO VOLTOU / BATIDA FALTANDO','PERDA: SAIU ANTES / HORAS A MENOS','ATRASO NA ENTRADA','ALMOÇO > 2h','ALMOÇO < 1h50','PAUSA EXTRA'];
const ptPeso = a => { const i=PT_GRAV.indexOf(a.k); return (i<0?1:PT_GRAV.length-i+1)*1e4 + Math.min(4999,Math.max(0,a.m||0)) - (a.leve?5e3:0); };
const PT_TIPOS = { '6h':['6h sem pausa',['MAIS DE 6h SEM PAUSA','PERTO DE 6h SEM PAUSA','PAUSA DE 15 MIN','SEM INTERVALO']],
  extra:['Hora extra',['MAIS DE 2h EXTRAS','PASSOU DA SAÍDA','RISCO DE +2h EXTRAS','APRENDIZ PASSOU DE 4h','APRENDIZ PERTO DE 4h']],
  almoco:['Almoço',['ATRASO NA VOLTA DO ALMOÇO','PERTO DE 2h DE ALMOÇO','ALMOÇO > 2h','ALMOÇO < 1h50','PAUSA EXTRA']],
  falta:['Falta',['FALTA','NÃO CHEGOU']],
  perda:['Perda de horas',['PERDA: NÃO VOLTOU / BATIDA FALTANDO','PERDA: SAIU ANTES / HORAS A MENOS','ATRASO NA ENTRADA']],
  folga:['Folga trabalhada',['TRABALHOU NA FOLGA','FOLGA SEM COMPENSAR']],
  amanha:['Amanhã',['AMANHÃ PRECISA FOLGAR','DESCANSO ATÉ AMANHÃ']],
  turno:['Outro turno',['OUTRO TURNO']],
  clt:['CLT',['INTERJORNADA < 11h','7+ DIAS SEGUIDOS SEM FOLGA','5x2: 6º DIA SEGUIDO','5x2: SEM 2 FOLGAS NA SEMANA']] };
const ptTipoDe = a => Object.keys(PT_TIPOS).find(t=>PT_TIPOS[t][1].includes(a.k)) || '';
/* cada lista (al = alertas, tab = batidas, est = quem estoura) guarda a sua ordem e o seu filtro */
const ptFiltro = (onde, ord0='mais') => { const F=(S.ptFiltros=S.ptFiltros||{}); return F[onde]=F[onde]||{ord:ord0,tipo:''}; };
/* conta = { tipo: quantos }; só aparecem os tipos que têm alguém (o escolhido fica, mesmo zerado, para dar para tirar) */
function ptBarra(onde, conta, total, ord0){
  const f=ptFiltro(onde,ord0), chip=(at,v,on,t)=>`<button class="chip ${on?'on':''}" data-${at}="${onde}:${v}" aria-pressed="${on}">${t}</button>`;
  const ords=[...(ord0==='saida'?[['saida','🕒 Hora de saída']]:[]),['mais','🔴 Mais perigoso primeiro'],['menos','🟢 Menos perigoso primeiro']];
  const tipos=Object.keys(PT_TIPOS).filter(t=>conta[t]||f.tipo===t);
  return `<div class="tl-chips" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 6px">${ords.map(([v,t])=>chip('ptord',v,f.ord===v,t)).join('')}</div>
    <div class="tl-chips" style="display:flex;gap:6px;flex-wrap:wrap;margin:0 0 8px">${chip('pttipo','',!f.tipo,`Todos (${total})`)}${tipos.map(t=>chip('pttipo',t,f.tipo===t,`${PT_TIPOS[t][0]} (${conta[t]||0})`)).join('')}</div>`;
}
const ptConta = listas => { const c={}; listas.forEach(l=>new Set(l).forEach(t=>{ if(t) c[t]=(c[t]||0)+1; })); return c; };
const PT_COR = { 'AMANHÃ PRECISA FOLGAR':'bad','DESCANSO ATÉ AMANHÃ':'bad','FOLGA SEM COMPENSAR':'warn','OUTRO TURNO':'warn','TRABALHOU NA FOLGA':'bad','FALTA':'bad','NÃO CHEGOU':'bad','MAIS DE 6h SEM PAUSA':'bad','APRENDIZ PASSOU DE 4h':'bad','MAIS DE 2h EXTRAS':'bad','ATRASO NA VOLTA DO ALMOÇO':'bad','PASSOU DA SAÍDA':'warn','APRENDIZ PERTO DE 4h':'warn','PERTO DE 6h SEM PAUSA':'warn','PAUSA DE 15 MIN':'warn','RISCO DE +2h EXTRAS':'warn','PERTO DE 2h DE ALMOÇO':'warn' };
const PT_ROT = { 'AMANHÃ PRECISA FOLGAR':'Amanhã precisa folgar','DESCANSO ATÉ AMANHÃ':'Descanso até amanhã','FOLGA SEM COMPENSAR':'Folga sem compensar','OUTRO TURNO':'Horário de outro turno','FALTA':'Falta (pela escala)','NÃO CHEGOU':'Não chegou','TRABALHOU NA FOLGA':'Bateu ponto na folga','ATRASO NA ENTRADA':'Atraso na entrada','MAIS DE 6h SEM PAUSA':'Mais de 6h sem pausa','APRENDIZ PASSOU DE 4h':'Aprendiz passou de 4h','MAIS DE 2h EXTRAS':'Mais de 2h extras','ATRASO NA VOLTA DO ALMOÇO':'Atrasou a volta do almoço','PASSOU DA SAÍDA':'Passou da saída','APRENDIZ PERTO DE 4h':'Aprendiz perto de 4h','PERTO DE 6h SEM PAUSA':'Perto de 6h sem pausa','PAUSA DE 15 MIN':'Pausa de 15 min','RISCO DE +2h EXTRAS':'Risco de +2h extras','PERTO DE 2h DE ALMOÇO':'Perto de 2h de almoço',
  'ALMOÇO > 2h':'Almoço acima de 2h','ALMOÇO < 1h50':'Almoço abaixo de 1h50','PAUSA EXTRA':'Pausa a mais','INTERJORNADA < 11h':'Interjornada menor que 11h','7+ DIAS SEGUIDOS SEM FOLGA':'7 ou mais dias sem folga','5x2: 6º DIA SEGUIDO':'5x2: 6º dia seguido','5x2: SEM 2 FOLGAS NA SEMANA':'5x2: sem as 2 folgas na semana',
  'PERDA: NÃO VOLTOU / BATIDA FALTANDO':'Não voltou / batida faltando','PERDA: SAIU ANTES / HORAS A MENOS':'Saiu antes / horas a menos','SEM INTERVALO':'Sem intervalo' };

const ptPes = n => `${n} pessoa${n===1?'':'s'}`;
async function renderPonto(app){
  if(S.ptModo==='mes') return renderPontoMes(app);
  const agora0=ptAgoraBR(), diasDb=diasComPonto();
  if(diasDb.length && !diasDb.includes(agora0.dia) && agora0.dia>diasDb[0]) diasDb.unshift(agora0.dia); // virou o dia: abre no dia de hoje
  if(!S.ptDia || !diasDb.includes(S.ptDia)) S.ptDia = diasDb.includes(agora0.dia)? agora0.dia : diasDb[0];
  let A=null;
  if(S.ptDia){ if(!S._ptCache || S._ptCache.dia!==S.ptDia) S._ptCache={dia:S.ptDia, A:carregarPonto(S.ptDia)};
    A=S._ptCache.A; }
  const topo=ptAbas()+`<div class="row" style="align-items:flex-end;margin-bottom:12px;gap:8px;flex-wrap:wrap"><div><h1>🕒 Conferência de ponto</h1>${A?'':`<p class="sub" style="margin:0">Abra o arquivo AFD do relógio: o app confere todo mundo e diz quem sai a que horas, quem passou, almoço, extras e regras da CLT.</p>`}</div><div class="sp"></div><button class="btn p" id="ptAbrir">📥 Abrir arquivo do ponto (AFD)</button>${A&&A.semPar.length?`<button class="btn" id="ptNomes" title="Liga o nome da escala ao nome do relógio">🔗 Ligar nomes da escala (${A.semPar.length})</button>`:''}</div>`;
  if(!A){
    app.innerHTML=topo+`<div class="card empty"><h2>Nenhum arquivo aberto ainda</h2>${window.soVer()?'<p>Esta loja ainda não importou o ponto. Quando ela importar, as batidas aparecem aqui.</p>':`<p>No Gerenciador Inner Rep, gere o <b>AFD</b> (arquivo <code>AFD…txt</code>, fica em Downloads) e abra aqui.<br>As batidas ficam guardadas na sua conta e cada arquivo novo completa os dias.</p>`}</div>`;
    ligarPonto(); return;
  }
  const agora=ptAgoraBR();
  const dias=diasDb;
  const hoje = S.ptDia===agora.dia;
  /* build 361: os alertas de hoje param na hora do arquivo do relógio. Contar até a hora real acusava quem já tinha
     voltado do almoço ou saído depois do arquivo. Hora digitada em "Conferir como se fossem" continua valendo. */
  const ateArq = hoje && S.ptAgora==null && A.gerado?.dia===agora.dia && A.gerado.min<=agora.min;
  const NOW = S.ptAgora!=null && hoje? S.ptAgora : (hoje? (ateArq? A.gerado.min : agora.min) : 1440);
  const R=conferirDia(A, S.ptDia, NOW, !hoje); R.al=R.al.filter(a=>!a.troca);
  const geradoTxt = A.gerado? `${fD(A.gerado.dia)} ${ptHm(A.gerado.min)}` : '—';
  const velho = hoje && (!A.gerado || A.gerado.dia!==agora.dia || agora.min-A.gerado.min>90);
  const nomeDia = d => new Date(d+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',timeZone:'UTC'}).replace('.','');
  const seletor=`<div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px">
      <label class="f" style="margin:0">Dia<select id="ptDia">${dias.slice(0,31).map(d=>`<option value="${d}" ${d===S.ptDia?'selected':''}>${nomeDia(d)}${d===agora.dia?' · hoje':''}</option>`).join('')}</select></label>
      ${hoje?`<label class="f" style="margin:0">Conferir como se fossem<input type="time" id="ptAgora" value="${ptHm(Math.min(NOW,1439))}"></label>${S.ptAgora!=null?'<button class="btn" id="ptAgoraJa">agora</button>':''}${campoEstouro()}`:''}
    </div>`;
  const buscaHtml=`<div class="row" style="gap:8px;align-items:center;margin:-2px 0 10px"><input id="ptBusca" type="search" placeholder="🔍 Pesquisar funcionário pelo nome…" value="${esc(S.ptBusca||'')}" style="flex:1;min-width:0;max-width:420px;box-sizing:border-box;padding:10px 12px;border:1px solid #ddd9d0;border-radius:10px;background:#fff;font:inherit"><span class="small muted" id="ptBuscaN"></span></div>`;
  const aviso = velho? `<div class="note warn" style="margin-bottom:10px">⚠️ O arquivo foi gerado em <b>${geradoTxt}</b>${A.gerado&&A.gerado.dia===agora.dia?` (há ${ptH(agora.min-A.gerado.min)})`:''}. Batidas depois disso não aparecem: saídas e voltas do almoço podem estar faltando.${window.soVer()?' Para ver mais, a loja precisa importar o arquivo de novo.':' Gere o AFD de novo no Gerenciador Inner Rep e abra aqui.'}</div>` : '';
  /* build 323: o arquivo veio sem os nomes: ligar nomes não resolve, tem que gerar de novo */
  const semN=A.semNomes;
  const avisoNomes = semN? `<div class="note warn" id="ptSemNomes" style="margin-bottom:10px">⚠️ O arquivo do relógio veio <b>sem os nomes de ${semN.n} de ${semN.total} pessoas</b>. Gere de novo no programa do relógio com data inicial <b>${window.afdConferir.DATA_ANTIGA}</b> e data final de hoje, e abra aqui. Até lá, o app não acusa falta de quem não foi reconhecido.</div>` : A.semPar.length && A.semPar.length>=A.naEscala/2? `<div class="note warn" style="margin-bottom:10px">⚠️ <b>${A.semPar.length} de ${A.naEscala}</b> pessoas da escala não foram achadas no relógio. Confira se o arquivo é desta loja${A.empresa?` (este é de ${esc(A.empresa)})`:''}. Se for, use <b>🔗 Ligar nomes da escala</b>: sem isso o app não sabe quem está de folga ou faltou.</div>` : '';
  const P=R.pessoas;
  const naLoja=P.filter(p=>p.st==='trab'), inter=P.filter(p=>p.st==='intervalo'), sairam=P.filter(p=>p.st==='saiu');
  const totEx=R.extras.reduce((a,x)=>a+x.ex,0);
  const agoraAl=R.al.filter(a=>PT_ORDEM.includes(a.k)).sort((a,b)=>ptPeso(b)-ptPeso(a) || a.n.localeCompare(b.n));
  const fAl=ptFiltro('al'), alVer=agoraAl.filter(a=>!fAl.tipo || ptTipoDe(a)===fAl.tipo); if(fAl.ord==='menos') alVer.reverse();
  const outros=(f)=>R.al.filter(f);
  const almoco=outros(a=>a.tipo==='alm'), perdas=outros(a=>a.tipo==='perda'), clt=outros(a=>a.tipo==='clt'), semInt=outros(a=>a.k==='SEM INTERVALO');
  const itAl=a=>`<div class="pp-i"><div class="pp-p"><b>${esc(a.n)}</b><div class="small">${esc(a.d)}</div></div><div class="pp-n"><span class="pp-v ${PT_COR[a.k]||(a.leve?'':'warn')}">${esc(PT_ROT[a.k]||a.k)}${a.leve?' · tolerância':''}</span></div></div>`;
  const lista=(arr,vazio)=>`<div class="pp-l">${arr.map(itAl).join('')||`<div class="small muted" style="padding:6px 0">${vazio||'nada por aqui ✔'}</div>`}</div>`;
  // parecer: quem sai a que horas
  const alDe=n=>R.al.filter(a=>a.n===n && PT_COR[a.k]).sort((a,b)=>ptPeso(b)-ptPeso(a));
  const situ=p=>{ const a=alDe(p.n);
    if(p.st==='aberto') return `<span class="pp-v bad">sem a batida de saída</span>`;
    if(p.st==='saiu') return `<span class="pp-v good">✔ saiu ${ptHm(p.saida)}</span>${a.some(x=>x.k==='TRABALHOU NA FOLGA')?' <span class="pp-v bad">Bateu ponto na folga</span>':''}`;
    if(p.st==='intervalo') return `<span class="pp-v ${a.length?PT_COR[a[0].k]:'warn'}">🍽 almoço · volta até ${ptHm(p.volta)}</span>`;
    if(a.length) return `<span class="pp-v ${PT_COR[a[0].k]}">${esc(PT_ROT[a[0].k])}</span>`;
    return `<span class="pp-v good">no horário</span>`; };
  /* gravidade de cada pessoa nas batidas: o pior problema dela; sem alerta, vale a hora extra que fez */
  const fTab=ptFiltro('tab','saida'), alsDe=new Map(); R.al.forEach(a=>{ if(!alsDe.has(a.n)) alsDe.set(a.n,[]); alsDe.get(a.n).push(a); });
  const fezExtra=p=>!p.apr && p.saldo>0, pesoP=p=>Math.max(0, fezExtra(p)?p.saldo:0, ...(alsDe.get(p.n)||[]).map(ptPeso));
  const tiposP=p=>[...(alsDe.get(p.n)||[]).map(ptTipoDe), ...(fezExtra(p)?['extra']:[])];
  const ordem=[...P.filter(p=>p.st==='aberto'), ...naLoja.sort((a,b)=>a.prev-b.prev), ...inter.sort((a,b)=>a.prev-b.prev), ...sairam.sort((a,b)=>a.saida-b.saida)];
  const contaTab=ptConta(ordem.map(tiposP)), tabVer=ordem.filter(p=>!fTab.tipo || tiposP(p).includes(fTab.tipo));
  if(fTab.ord!=='saida') tabVer.sort((a,b)=>(fTab.ord==='mais'?1:-1)*(pesoP(b)-pesoP(a)) || a.n.localeCompare(b.n));
  const JT={folga:'folga',atestado:'atestado',ferias:'férias',dispensa:'dispensa',falta:'falta',outro:'justificado'};
  const itF=f=>`<div class="pp-i"><div class="pp-p"><b>${esc(f.n)}</b>${f.apr?' <span class="pp-promo">aprendiz</span>':''}${f.just?` <span class="pp-promo">${JT[f.just.tipo]||f.just.tipo}</span>`:''}${f.falta?' <span class="pp-v bad">falta</span>':''}${f.esc?`<div class="small muted">escala: ${f.esc.entrada!=null?ptHm(f.esc.entrada):''}–${f.esc.saida!=null?ptHm(f.esc.saida):''}${f.esc.setor?' · '+esc(f.esc.setor):''}${f.aguarda?' · ainda não deu o horário':''}</div>`:''}</div><div class="pp-n">${f.ult?`<span class="small muted">último dia: ${fD(f.ult)}</span>`:''}${btCor(f.pis)}</div></div>`;
  const btCor=pis=>`<button class="btn" data-ptcor="${esc(pis)}" title="Corrigir o ponto" style="padding:3px 8px;font-size:12.5px;margin-top:4px">✏️ corrigir</button>`;
  const itP=p=>`<div class="pp-i"><div class="pp-p"><b>${esc(p.n)}</b>${p.apr?' <span class="pp-promo">aprendiz 4h</span>':''}${p.man?' <span class="pp-promo">corrigido</span>':''}${p.just?` <span class="pp-promo">${JT[p.just.tipo]||p.just.tipo}</span>`:''}<div class="small muted">batidas: ${p.v.map(ptHm).join(' · ')}</div><div class="small">${esc(p.txt)}</div>${situ(p)}</div>
      <div class="pp-n">${p.st==='aberto'?`<b style="color:var(--bad)">—</b><span class="small muted">sem saída</span>`:p.st==='saiu'?`<b>${ptHm(p.saida)}</b><span class="small muted">saiu</span>`:`<b style="font-size:18px">${ptHm(p.prev)}</b><span class="small muted">${p.st==='intervalo'?'sai (se voltar no limite)':'deve sair'}</span>${p.st==="trab"&&!p.apr&&p.saldoFech>0&&p.prev<p.FECH&&p.prev>=p.FECH-90?`<span class="small muted">se ficar até ${ptHm(p.FECH)}: +${ptH(p.saldoFech)}</span>`:''}`}${btCor(p.pis)}</div></div>`;
  // turno da noite
  const noite=naLoja.filter(p=>!p.apr && p.prev>=p.FECH-60).sort((a,b)=>a.prev-b.prev);
  const itN=p=>{ const d=p.prev-p.FECH; return `<div class="pp-i"><div class="pp-p"><b>${esc(p.n)}</b><div class="small">entrou ${ptHm(p.v[0])} · saída prevista ${ptHm(p.prev)}</div></div><div class="pp-n">${d>0?`<span class="pp-v warn">fecha ${ptH(d)} abaixo da jornada</span><span class="small muted">se sair no fechamento</span>`:d<0?`<span class="pp-v good">sai ${ptH(-d)} antes do fechamento</span>`:'<span class="pp-v good">sai no fechamento</span>'}</div></div>`; };
  /* parecer em tabela: uma coluna por batida, todas as colunas ordenáveis (clique no título) */
  const tabelaParecer=arr=>{
    const hm=m=>m==null?'':ptHm(m), sal=m=>m==null?'':`${m>0?'+':''}${ptH(m)}`;
    const quatro=p=>{ const v=p.v, n=v.length;
      if(n>=4) return [v[0],v[1],v[2],v[n-1]];
      if(n===3) return [v[0],v[1],v[2],null];
      if(n===2) return p.st==='intervalo'? [v[0],v[1],null,null] : [v[0],null,null,v[1]];
      return [v[0],null,null,null]; };
    const linha=p=>{ const [e,sa,va,sf]=quatro(p);
      const saida = sf!=null ? `<b>${hm(sf)}</b>` : p.st==='aberto' ? `<span style="color:var(--bad)">sem saída</span>` : p.prev!=null ? `<span class="muted">${hm(p.prev)}</span><div class="small muted">${p.st==='intervalo'?'prevista se voltar':'deve sair'}${p.prevObs?` · ${esc(p.prevObs)}`:''}</div>` : '';
      const trab = p.st==='trab'? p.agoraTrab : p.trab;
      const saldo = p.saldo!=null? p.saldo : null;
      const tags=`${p.apr?' <span class="pp-promo">aprendiz 4h</span>':''}${p.man?' <span class="pp-promo">corrigido</span>':''}${p.just?` <span class="pp-promo">${JT[p.just.tipo]||p.just.tipo}</span>`:''}`;
      const extra = p.v.length>4? `<div class="small muted">batidas: ${p.v.map(ptHm).join(' · ')}</div>` : '';
      return `<tr data-ptnome="${esc(p.n)}"><td><b>${esc(p.n)}</b>${tags}${extra}</td><td class="n" data-l="Entrada" data-v="${e??''}">${hm(e)}</td><td class="n" data-l="Saída almoço" data-v="${sa??''}">${hm(sa)}</td><td class="n" data-l="Volta almoço" data-v="${va??''}">${hm(va)}</td><td class="n" data-l="Saída" data-v="${sf??p.prev??''}">${saida}</td>
        <td class="n" data-l="Almoço" data-v="${p.alm||''}">${p.alm?`<span style="color:${p.alm>PT.almMax||p.alm<PT.almMin?'var(--bad)':'inherit'}">${ptH(p.alm)}</span>`:''}</td><td class="n" data-l="Trabalhou" data-v="${trab||''}">${trab?ptH(trab):''}</td>
        <td class="n" data-l="Saldo" data-v="${saldo??''}">${saldo==null?'':`<b style="color:${saldo<-PT.tol?'var(--bad)':saldo>0?'var(--warn,#b7791f)':'inherit'}">${sal(saldo)}</b>`}</td><td>${situ(p)}</td><td>${btCor(p.pis).replace('margin-top:4px','margin:0')}</td></tr>`; };
    return `<div class="fc-wrap" style="margin-top:8px;max-height:640px;overflow:auto"><table class="fc-t ord pt-tab pt-dia"><thead><tr><th>Funcionário</th><th class="n" data-num>Entrada</th><th class="n" data-num>Saída almoço</th><th class="n" data-num>Volta almoço</th><th class="n" data-num>Saída</th><th class="n" data-num>Almoço</th><th class="n" data-num>Trabalhou</th><th class="n" data-num>Saldo</th><th>Situação</th><th></th></tr></thead><tbody>${arr.map(linha).join('')||`<tr><td colspan="10" class="small muted">${fTab.tipo?'ninguém com esse problema neste dia ✔':'ninguém bateu ponto neste dia'}</td></tr>`}</tbody></table></div>`; };
  const mais=(arr,n,fn,id)=>`<div class="pp-l" id="${id}">${arr.slice(0,n).map(fn).join('')}</div>${arr.length>n?`<button class="btn" data-ptmais="${id}" style="margin-top:8px">Ver todos (${arr.length})</button>`:''}`;
  /* build 329: quem foi marcado como "saiu da empresa", com o botão para voltar a acompanhar */
  const saiuL=Object.entries(A.saiu||{}).sort((x,y)=>x[0].localeCompare(y[0]));
  const avisoSaiu = saiuL.length? `<div class="note" id="ptSaiu" style="margin-bottom:10px">🚪 <b>Saíram da empresa</b> (sem alertas): ${saiuL.map(([p,d])=>`${esc(ptNome(A.nomes[p]||p.slice(p.indexOf('|')+1)))} desde ${fD(d)} <button class="btn" data-ptvolta="${esc(p)}">voltar a acompanhar</button>`).join(' · ')}</div>` : '';
  /* build 341: cada quadro abre e fecha no título (no celular começam fechados); os que não têm nada viram uma linha só */
  const cel=matchMedia('(max-width:760px)').matches, dobras=S.ptDob=S.ptDob||{};
  const quadro=(k,tit,n,sub,corpo)=>({n,tit,html:`<details class="card pt-dob" data-ptdob="${k}" ${(dobras[k]??!cel)?'open':''}><summary><h2>${tit}</h2>${n?`<span class="pp-promo">${n}</span>`:''}</summary>${sub?`<p class="small muted">${sub}</p>`:''}${corpo}</details>`});
  const quadros=[
    quadro('almoco','🍽 Almoço',almoco.length+semInt.length,'Permitido entre 1h50 e 2h. "Tolerância" = só 1 ou 2 minutos.',`${almoco.length?lista(almoco):''}${semInt.length?lista(semInt):''}`),
    quadro('extras','⏱ Horas extras de hoje',R.extras.length,`De quem já saiu · total ${ptH(totEx)}, contando cada minuto. Aprendizes não entram.`,`<div class="pp-l">${R.extras.sort((a,b)=>b.ex-a.ex).map(x=>`<div class="pp-i"><div class="pp-p"><b>${esc(x.n)}</b></div><div class="pp-n"><b style="color:var(--bad)">+${ptH(x.ex)}</b></div></div>`).join('')}</div>`),
    quadro('perdas','📉 Perdas de horas',perdas.length,`Teve atestado, dispensa ou precisa lançar batida?${R.dom?' Domingo tem jornada menor: saldo negativo não conta como falta.':''}`,lista(perdas)),
    quadro('clt','⚖️ CLT e escala',clt.length,`Descanso mínimo de 11h entre um dia e outro, e folga dentro de 7 dias.${ptEh5x2(R.dia)?' Na 5x2: no máximo 5 dias seguidos e 2 folgas por semana (seg a dom).':''}`,lista(clt)),
    quadro('noite','🌙 Turno da noite',noite.length,`Quem sai perto do fechamento (${ptHm(R.FECH)}).`,`<div class="pp-l">${noite.map(itN).join('')}</div>`),
    quadro('falta',`❔ Não bateram ponto ${hoje?'hoje':'neste dia'}`,R.faltou.length,R.temEsc?'Pela escala da semana: <b>falta</b> = era dia de trabalho e não bateu.':'Trabalharam nos últimos 7 dias. Folga ou falta? <b>Ligue os nomes da escala</b> para o app separar folga de falta.',mais(R.faltou,10,itF,'ptFl')||'') ];
  const comGente=quadros.filter(q=>q.n), semNada=quadros.filter(q=>!q.n);
  const deFolga=R.folgaEsc.length?`<details class="pt-folga"><summary class="small muted">De folga pela escala: ${R.folgaEsc.length}</summary><div class="small" style="margin-top:4px">${R.folgaEsc.map(f=>`${esc(f.n)} <span class="muted">(${esc(ESC_ST[f.st]||f.st)})</span>`).join(' · ')}</div></details>`:'';
  const cartoes=`${comGente.length?`<div class="grid pt-quadros">${comGente.map(q=>q.html).join('')}</div>`:''}${semNada.length||deFolga?`<div class="card pt-nada">${semNada.length?`<p class="small muted">✔ Sem ninguém em: ${semNada.map(q=>`<b>${q.tit}</b>`).join(' · ')}</p>`:''}${deFolga}</div>`:''}`;
  app.innerHTML = topo + seletor + (hoje? cartaoEstouro(A, S.ptDia) : '') + buscaHtml + aviso + avisoNomes + avisoSaiu + `
    <div class="small muted" style="margin:-2px 0 10px">${esc(A.empresa||'')} · arquivo gerado ${geradoTxt} · última batida do dia ${R.ultima>=0?ptHm(R.ultima):'—'}${hoje?` · conferindo às ${ptHm(Math.min(NOW,1439))}`:''} · jornada ${ptH(ptJornada(R.dia))}${ptEh5x2(R.dia)?' (5x2)':''} · fechamento ${ptHm(R.FECH)}${R.dom?' (domingo)':''}</div>
    <div class="grid kpis">
      <div class="kpi hero"><div class="l">🚨 Alertas agora</div><div class="v" style="color:${agoraAl.length?'#ff8a8a':'#9be7b0'}">${agoraAl.length}</div><div class="d">${agoraAl.length?'veja abaixo quem precisa de atenção':'tudo em ordem neste momento'}</div></div>
      <div class="kpi"><div class="l">Na loja</div><div class="v">${naLoja.length}</div><div class="d">${inter.length} no intervalo · ${sairam.length} já saíram · ${P.length} bateram ponto</div></div>
      <div class="kpi"><div class="l">Horas extras de quem já saiu</div><div class="v">${ptH(totEx)}</div><div class="d">contando cada minuto · ${ptPes(R.extras.length)}</div></div>
      <div class="kpi"><div class="l">Perdas de horas</div><div class="v" style="color:${perdas.length?'var(--bad)':'var(--good)'}">${perdas.length}</div><div class="d">atraso, saída antes da hora ou batida faltando</div></div>
    </div>
    <div class="card" style="margin-top:12px"><h2>🚨 Alertas agora</h2>${ateArq?`<p class="small muted" id="ptAte" style="margin-top:-4px">Contados até <b>${ptHm(A.gerado.min)}</b>, ${A.gerado.ult?'a última batida do arquivo':'a hora em que o arquivo saiu do relógio'}. Quem bateu depois só aparece com um arquivo novo.</p>`:''}${agoraAl.length?ptBarra('al',ptConta(agoraAl.map(a=>[ptTipoDe(a)])),agoraAl.length):''}<div id="ptAlertas">${lista(alVer,agoraAl.length?'ninguém com esse problema agora ✔':'nenhum alerta neste momento ✔')}</div></div>
    <div class="card" style="margin-top:12px"><h2>🕒 Parecer: quem sai a que horas</h2><p class="small muted" style="margin-top:-4px">Pela jornada de ${ptH(ptJornada(R.dia))}${ptEh5x2(R.dia)?' da escala 5x2':''} (aprendiz 4h), com as batidas do dia. ${fTab.ord==='saida'?'Quem está trabalhando aparece primeiro, na ordem em que deve sair.':'Na ordem do pior problema de cada pessoa.'}<span class="so-pc"> Clique no título de uma coluna para ordenar (nome, entrada, almoço, saída…).</span></p>${ordem.length?ptBarra('tab',contaTab,ordem.length,'saida'):''}${tabelaParecer(tabVer)}</div>
    ${cartoes}
    <div class="card" style="margin-top:12px" id="ptRep">${cartaoRepete(S._ptRep?.k===chaveRepete()?S._ptRep.r:null)}</div>
    <p class="small muted" style="margin-top:12px">Último arquivo: ${esc(A.arquivo||'')} · as batidas ficam guardadas na sua conta. ✏️ corrige batida que faltou ou está errada e justifica o dia.</p>`;
  ligarPonto();
  const dados={ordem,R};
  $('#ptDia')?.addEventListener('change',e=>{ S.ptDia=e.target.value; S.ptAgora=null; renderPonto(app); });
  $('#ptAgora')?.addEventListener('change',e=>{ const [h,m]=(e.target.value||'').split(':').map(Number); if(isFinite(h)&&isFinite(m)){ S.ptAgora=h*60+m; renderPonto(app); } });
  if(S._ptRep?.k!==chaveRepete()) setTimeout(()=>{ const el=$('#ptRep'), k=chaveRepete(); if(!el || S.ptModo==='mes') return; if(S._ptRep?.k!==k) S._ptRep={k, r:quemRepete(k)}; el.innerHTML=cartaoRepete(S._ptRep.r); aplicaBusca(); },60);
  ligarEstouro(app, A, S.ptDia);
  app.querySelectorAll('details[data-ptdob]').forEach(d=>d.querySelector('summary').addEventListener('click',()=>{ dobras[d.dataset.ptdob]=!d.open; }));
  const ligaF=(at,campo)=>app.querySelectorAll(`[data-${at}]`).forEach(b=>b.onclick=()=>{ const [onde,v]=b.dataset[at].split(':'); ptFiltro(onde)[campo]=v; renderPonto(app);
    app.querySelector(`[data-${at}="${onde}:${v}"]`)?.focus({preventScroll:true}); });
  ligaF('ptord','ord'); ligaF('pttipo','tipo');
  $('#ptAgoraJa')?.addEventListener('click',()=>{ S.ptAgora=null; renderPonto(app); });
  // pesquisa por nome: abre as listas inteiras e esconde quem não bate com o nome digitado
  const normB=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  const aplicaBusca=()=>{ const t=normB(S.ptBusca).trim(); let n=0;
    if(t) app.querySelectorAll('[data-ptmais]').forEach(b=>b.click());
    app.querySelectorAll('details[data-ptdob]').forEach(d=>{ d.open = t ? true : (dobras[d.dataset.ptdob]??!cel); });
    app.querySelectorAll('tr[data-ptnome]').forEach(tr=>{ const ok=!t || t.split(/\s+/).every(p=>normB(tr.dataset.ptnome).includes(p)); tr.style.display=ok?'':'none'; if(ok&&t) n++; });
    app.querySelectorAll('.pp-l .pp-i').forEach(el=>{ const nome=normB(el.querySelector('.pp-p b')?.textContent); const ok=!t || t.split(/\s+/).every(p=>nome.includes(p)); el.style.display=ok?'':'none'; if(ok&&t) n++; });
    const lab=$('#ptBuscaN'); if(lab) lab.textContent = t ? (n? `${n} resultado(s)` : 'ninguém com esse nome neste dia') : ''; };
  $('#ptBusca')?.addEventListener('input',e=>{ S.ptBusca=e.target.value; aplicaBusca(); });
  setTimeout(aplicaBusca,0);
  const ligarCor=()=>app.querySelectorAll('[data-ptcor]').forEach(b=>b.onclick=()=>corrigirPonto(b.dataset.ptcor, S.ptDia, A, ()=>renderPonto(app))); ligarCor();
  app.querySelectorAll('[data-ptvolta]').forEach(x=>x.onclick=()=>{ const { o, n:nm } = lugarDe(x.dataset.ptvolta); if(o&&o.pontoSaiu){ delete o.pontoSaiu[nm]; if(!Object.keys(o.pontoSaiu).length) delete o.pontoSaiu; }
    limpaCache(); if(typeof save==='function') save(); toast(ptNome(nm)+' volta a ser acompanhada no ponto.'); renderPonto(app); });
  app.querySelectorAll('[data-ptmais]').forEach(b=>b.onclick=()=>{ const id=b.dataset.ptmais, arr= id==='ptLs'? dados.ordem : dados.R.faltou;
    $('#'+id).innerHTML = id==='ptLs'? arr.map(itP).join('') : arr.map(itF).join(''); b.remove(); ligarCor(); });
}
function ligarPonto(){
  const b=$('#ptAbrir'), n=$('#ptNomes');
  if(b) b.onclick=()=>document.getElementById('afdFile').click();
  if(n) n.onclick=ligarNomes;
}


/* ===================== Resumo do mês (dia 1 ao fim do mês) =====================
   Roda a mesma conferência de cada dia e soma por funcionário: horas, extras, horas a menos,
   faltas pela escala, folgas/justificativas, atrasos, batidas faltando e regras da CLT. */
function ptAbas(){
  const m=S.ptModo==='mes';
  return `<div class="tl-chips" style="display:flex;gap:6px;margin-bottom:10px"><button class="chip ${m?'':'on'}" data-ptmodo="dia">🕒 Dia a dia</button><button class="chip ${m?'on':''}" data-ptmodo="mes">📆 Resumo do mês</button></div>`;
}
/* build 322: quem repete no mês (3 ou mais atrasos, faltas ou batidas esquecidas), do dia 1 até ontem. Dia justificado não conta. */
const PT_REPETE = 3;
const chaveRepete = () => String(S.ptDia||'').slice(0,7)+'|'+ptAgoraBR().dia;
function quemRepete(chave){
  const [mes,hoje]=chave.split('|'), ult=fimDoMes(mes), ontem=ptAddDia(hoje,-1), fim=ult<ontem?ult:ontem, G={};
  const fora=[]; // dia em que 1 em cada 5 chegou "atrasado": a escala lançada não é a que valeu, então atraso e falta desse dia não contam
  if(fim<mes+'-01') return {L:[],fora};
  const A=carregarPonto(fim, mes+'-01'), g=n=>G[n]=G[n]||{n,atraso:0,falta:0,batida:0};
  for(let d=mes+'-01'; d<=fim; d=ptAddDia(d,1)){ const R=conferirDia(A,d,1440,true); if(!R.pessoas.length) continue; // dia sem arquivo não é falta de todo mundo
    const atr=R.al.filter(a=>a.k==='ATRASO NA ENTRADA').length, ruim=atr>=5 && atr>=R.pessoas.length/5; if(ruim) fora.push(d);
    R.al.forEach(a=>{ if(a.troca) return; if(a.k==='ATRASO NA ENTRADA'){ if(!ruim) g(a.n).atraso++; } else if(a.k==='FALTA'){ if(!ruim) g(a.n).falta++; } else if(a.k==='PERDA: NÃO VOLTOU / BATIDA FALTANDO') g(a.n).batida++; }); }
  const L=Object.values(G).filter(x=>Math.max(x.atraso,x.falta,x.batida)>=PT_REPETE), t=x=>x.falta*3+x.batida+x.atraso;
  return {L:L.sort((a,b)=>t(b)-t(a) || a.n.localeCompare(b.n)), fora};
}
function cartaoRepete(r){
  const L=r&&r.L, fora=r?r.fora:[];
  const p=(n,um,mais)=>n?`<span class="pp-v ${n>=PT_REPETE?'bad':''}">${n} ${n>1?mais:um}</span>`:'';
  const li=x=>`<div class="pp-i"><div class="pp-p"><b>${esc(x.n)}</b></div><div class="pp-n" style="flex-direction:row;gap:6px;flex-wrap:wrap;justify-content:flex-end">${p(x.falta,'falta','faltas')}${p(x.batida,'batida esquecida','batidas esquecidas')}${p(x.atraso,'atraso','atrasos')}</div></div>`;
  return `<h2>🔁 Quem repete muito no mês</h2><p class="small muted" style="margin-top:-4px">${PT_REPETE} ou mais atrasos, faltas ou batidas esquecidas, do dia 1 até ontem. Dia justificado não conta.${fora.length?` Atrasos e faltas de ${fora.map(d=>fD(d).slice(0,5)).join(', ')} ficaram de fora: gente demais fora do horário, a escala lançada não bate com o que foi feito.`:''}</p>`+
    (!L?'<div class="small muted" style="padding:6px 0"><span class="spin"></span> Conferindo o mês…</div>':
    !L.length?'<div class="small muted" style="padding:6px 0">ninguém chegou a 3 neste mês ✔</div>':
    `<div class="pp-l">${L.slice(0,8).map(li).join('')}</div>`+(L.length>8?`<details class="pt-mais"><summary>Ver mais ${L.length-8}</summary><div class="pp-l">${L.slice(8).map(li).join('')}</div></details>`:''));
}
const PT_CLT_K = ['MAIS DE 6h SEM PAUSA','SEM INTERVALO','INTERJORNADA < 11h','7+ DIAS SEGUIDOS SEM FOLGA','5x2: 6º DIA SEGUIDO','5x2: SEM 2 FOLGAS NA SEMANA','MAIS DE 2h EXTRAS','APRENDIZ PASSOU DE 4h','TRABALHOU NA FOLGA','PAUSA EXTRA'];
async function renderPontoMes(app){
  const hojeBR=ptAgoraBR().dia;
  const diasDb=diasComPonto();
  const banco=S.ptPer==='banco';
  const meses=[...new Set([hojeBR.slice(0,7), ...diasDb.map(x=>x.slice(0,7))])].sort().reverse();
  /* banco de horas fecha do dia 20 ao dia 19: o período "de dez/2026" vai de 20/11 a 19/12 */
  const mesBanco = hojeBR.slice(8)>='20'? ptAddDia(fimDoMes(hojeBR.slice(0,7)),1).slice(0,7) : hojeBR.slice(0,7);
  const opcoes = banco? [...new Set([mesBanco, ...meses])].sort().reverse() : meses;
  if(!S.ptMes || !opcoes.includes(S.ptMes)) S.ptMes=opcoes[0];
  const mes=S.ptMes, ontem=ptAddDia(hojeBR,-1);
  const perDe = m => banco? { ini: ptAddDia(m+'-01',-1).slice(0,7)+'-20', fim: m+'-19' } : { ini: m+'-01', fim: fimDoMes(m) };
  const ini=perDe(mes).ini, fimMes=perDe(mes).fim;
  const fim = fimMes<ontem? fimMes : ontem;   // o dia de hoje ainda está acontecendo: entra só até ontem
  const rotPer = m => { const p=perDe(m); return banco? `${fD(p.ini).slice(0,5)} a ${fD(p.fim).slice(0,5)}` : new Date(m+'-15T12:00:00Z').toLocaleDateString('pt-BR',{month:'long',year:'numeric',timeZone:'UTC'}); };
  const cab=ptAbas()+`<div class="row" style="align-items:flex-end;margin-bottom:12px;gap:8px;flex-wrap:wrap"><div><h1>${banco?'🏦 Banco de horas':'📆 Ponto do mês'}</h1><p class="sub" style="margin:0">${banco?'Fecha do dia 20 ao dia 19. ':''}De ${fD(ini)} a ${fD(fim<ini?ini:fim)}: horas, extras, horas a menos, faltas pela escala e regras da CLT, por funcionário.</p></div><div class="sp"></div>
    <div class="tl-chips" style="display:flex;gap:6px;align-items:center"><button class="chip ${banco?'':'on'}" data-ptper="mes">Mês (1 ao fim)</button><button class="chip ${banco?'on':''}" data-ptper="banco">Banco de horas (20 a 19)</button></div>
    <label class="f" style="margin:0">${banco?'Período':'Mês'}<select id="ptMesSel">${opcoes.map(m=>`<option value="${m}" ${m===mes?'selected':''}>${esc(rotPer(m))}</option>`).join('')}</select></label>
    <button class="btn p" id="pmPdf" title="Resumo e ocorrências de cada funcionário, para o RH">📄 PDF para o RH</button></div>`;
  if(fim<ini){ app.innerHTML=cab+`<div class="card empty">O mês começou hoje: o resumo aparece a partir de amanhã.</div>`; ligarMes(); return; }
  const chave=ini+'|'+fim;
  if(!S._ptMesCache || S._ptMesCache.k!==chave){
    app.innerHTML=cab+'<div class="empty"><span class="spin"></span> Conferindo o mês inteiro…</div>'; ligarMes();
    await new Promise(ok=>setTimeout(ok,30)); // deixa o aviso aparecer antes da conta
    if(!app.isConnected || S.ptModo!=='mes') return;
    S._ptMesCache={k:chave, A:carregarPonto(fim, ptAddDia(ini,-10))};
  }
  const A=S._ptMesCache.A;
  const setorDe=pis=>{ const x=A.setor[pis]; return x? x.setor.charAt(0)+x.setor.slice(1).toLowerCase() : 'Sem setor na escala'; };
  const dias=[]; for(let d=ini; d<=fim; d=ptAddDia(d,1)) dias.push(d);
  const G={}; // por pis
  const g=(pis,n)=> G[pis]=G[pis]||{pis,n,setor:setorDe(pis),posto:A.setor[pis]?.posto||'',apr:!!A.apr[pis],dias:0,trab:0,ext:0,menos:0,faltas:[],folgas:0,just:{},atrasos:0,batFalt:0,clt:{},alm:0,det:[]};
  const JT={folga:'folga',atestado:'atestado',ferias:'férias',dispensa:'dispensa',falta:'falta',outro:'justificado'};
  for(const dia of dias){
    const R=conferirDia(A, dia, 1440, true);
    const alDe=n=>R.al.filter(a=>a.n===n);
    for(const P of R.pessoas){
      const x=g(P.pis,P.n), als=alDe(P.n); x.dias++;
      const okSaldo = P.st==='saiu';
      if(okSaldo) x.trab+=P.trab; else x.trab+=P.trab;
      let ex=0, menos=0;
      if(okSaldo && !P.apr && P.saldo>0) ex=P.saldo;   // build 362: a empresa paga desde o primeiro minuto
      if(als.some(a=>a.k==='PERDA: SAIU ANTES / HORAS A MENOS') && !P.just) menos=-P.saldo;
      x.ext+=ex; x.menos+=menos;
      if(als.some(a=>a.k==='PERDA: NÃO VOLTOU / BATIDA FALTANDO')) x.batFalt++;
      if(als.some(a=>a.k==='ATRASO NA ENTRADA')) x.atrasos++;
      if(als.some(a=>(a.k==='ALMOÇO > 2h'||a.k==='ALMOÇO < 1h50') && !a.leve)) x.alm++;
      als.filter(a=>PT_CLT_K.includes(a.k)).forEach(a=>x.clt[a.k]=(x.clt[a.k]||0)+1);
      if(P.just){ const t=JT[P.just.tipo]||P.just.tipo; x.just[t]=(x.just[t]||0)+1; }
      x.det.push({dia, v:P.v, trab:P.trab, saldo:okSaldo?P.saldo:null, st:P.st, ex, menos, oc:als.filter(a=>!/^PERTO|RISCO|PASSOU DA SA|FOLGA SEM COMP/.test(a.k)).map(a=>PT_ROT[a.k]||a.k)});
    }
    for(const f of R.faltou){ if(!f.esc) continue; const x=g(f.pis,f.n);
      if(f.just){ const t=JT[f.just.tipo]||f.just.tipo; x.just[t]=(x.just[t]||0)+1; x.det.push({dia,v:[],oc:[`justificado: ${t}`]}); }
      else if(f.falta){ x.faltas.push(dia); x.det.push({dia,v:[],oc:['FALTA (trabalhava pela escala)']}); } }
    for(const f of (R.folgaEsc||[])){ const x=g(f.pis,f.n); x.folgas++; }
  }
  const L=Object.values(G).filter(x=>x.dias||x.faltas.length).map(x=>({...x, saldo:x.ext-x.menos, nclt:Object.values(x.clt).reduce((a,b)=>a+b,0)+x.alm}))
    .sort((a,b)=>(b.faltas.length-a.faltas.length)||((b.menos+b.batFalt*60)-(a.menos+a.batFalt*60))||a.n.localeCompare(b.n));
  const tot=k=>L.reduce((a,x)=>a+(typeof k==='function'?k(x):x[k]),0);
  const temEsc=Object.values(A.esc||{}).some(o=>Object.keys(o).some(d=>d>=ini&&d<=fim));
  /* filtro pelos quadros: clicar mostra só quem tem aquele problema */
  const FV={ext:x=>x.ext, menos:x=>x.menos, faltas:x=>x.faltas.length, batFalt:x=>x.batFalt, nclt:x=>x.nclt};
  const FN={ext:'com horas extras', menos:'com horas a menos', faltas:'com faltas', batFalt:'com batidas faltando', nclt:'com ocorrências da CLT'};
  const F=FV[S.ptMesF]? S.ptMesF : null;
  const SF=S.ptMesSet&&L.some(x=>x.setor===S.ptMesSet)? S.ptMesSet : null;
  const Lv = (F? L.filter(x=>FV[F](x)>0).sort((a,b)=>FV[F](b)-FV[F](a)) : L).filter(x=>!SF||x.setor===SF);
  /* ranking por setor */
  const SET={}; for(const x of L){ const t=SET[x.setor]=SET[x.setor]||{setor:x.setor,n:0,ext:0,menos:0,saldo:0,faltas:0,batFalt:0,nclt:0,atrasos:0}; t.n++; t.ext+=x.ext; t.menos+=x.menos; t.saldo+=x.saldo; t.faltas+=x.faltas.length; t.batFalt+=x.batFalt; t.nclt+=x.nclt; t.atrasos+=x.atrasos; }
  const setores=Object.values(SET).sort((a,b)=>(b.menos/b.n)-(a.menos/a.n));
  const cardSet=`<div class="card" style="margin-bottom:12px"><h2 style="margin:0 0 4px">🏷️ Por setor</h2><p class="small muted" style="margin:0 0 8px">Setor de cada pessoa pela escala. Ordenado pelas horas a menos por pessoa. Clique no setor para ver só as pessoas dele.</p>
    <div class="fc-wrap" style="overflow:auto"><table class="fc-t ord"><thead><tr><th>Setor</th><th class="n" data-num>Pessoas</th><th class="n" data-num>Horas a menos</th><th class="n" data-num>A menos / pessoa</th><th class="n" data-num>Extras</th><th class="n" data-num>${banco?'Banco':'Saldo'}</th><th class="n" data-num>Faltas</th><th class="n" data-num>Atrasos</th><th class="n" data-num>Bat. faltando</th><th class="n" data-num>CLT</th></tr></thead><tbody>
    ${setores.map(t=>`<tr data-pmset="${esc(t.setor)}" style="cursor:pointer;${SF===t.setor?'background:#fff4e5':''}"><td><b>${esc(t.setor)}</b></td><td class="n" data-v="${t.n}">${t.n}</td><td class="n" data-v="${t.menos}">${t.menos?`<b style="color:var(--bad)">${ptH(t.menos)}</b>`:'—'}</td><td class="n" data-v="${t.menos/t.n}">${t.menos?ptH(Math.round(t.menos/t.n)):'—'}</td><td class="n" data-v="${t.ext}">${t.ext?'+'+ptH(t.ext):'—'}</td><td class="n" data-v="${t.saldo}"><b style="color:${t.saldo<0?'var(--bad)':'inherit'}">${t.saldo>0?'+':''}${ptH(t.saldo)}</b></td><td class="n" data-v="${t.faltas}">${t.faltas||'—'}</td><td class="n" data-v="${t.atrasos}">${t.atrasos||'—'}</td><td class="n" data-v="${t.batFalt}">${t.batFalt||'—'}</td><td class="n" data-v="${t.nclt}">${t.nclt||'—'}</td></tr>`).join('')}</tbody></table></div></div>`;
  let kpN=0; const kfs=['ext','menos','faltas','batFalt','nclt'];
  const kp=(l,v,d,cor)=>{ const f=kfs[kpN++]; return `<div class="kpi" data-pmf="${f}" title="Clique para ver quem são" style="cursor:pointer;${F===f?'outline:2px solid var(--accent,#d71920);':''}"><div class="l">${l} ›</div><div class="v"${cor?` style="color:${cor}"`:''}>${v}</div><div class="d">${d}</div></div>`; };
  /* o que de fato compõe o total da CLT (antes era um texto fixo que citava regras sem nenhuma ocorrência) */
  const CT={}; for(const x of L){ for(const [k,v] of Object.entries(x.clt)) CT[k]=(CT[k]||0)+v; if(x.alm) CT['ALMOÇO FORA']=(CT['ALMOÇO FORA']||0)+x.alm; }
  const CT_R={'ALMOÇO FORA':'almoço fora','7+ DIAS SEGUIDOS SEM FOLGA':'7+ dias sem folga','MAIS DE 6h SEM PAUSA':'6h sem pausa','INTERJORNADA < 11h':'interjornada','5x2: 6º DIA SEGUIDO':'6º dia seguido','5x2: SEM 2 FOLGAS NA SEMANA':'sem 2 folgas','APRENDIZ PASSOU DE 4h':'aprendiz +4h','MAIS DE 2h EXTRAS':'+2h extras','TRABALHOU NA FOLGA':'ponto na folga','PAUSA EXTRA':'pausa a mais','SEM INTERVALO':'sem intervalo'};
  const cltResumo=Object.entries(CT).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`${CT_R[k]||k} ${v}`).join(' · ');
  const kpis=`<div class="grid kpis" style="margin-bottom:12px">${kp('Horas extras',ptH(tot('ext')),`${ptPes(L.filter(x=>x.ext>0).length)} · contando cada minuto`)}${kp('Horas a menos',ptH(tot('menos')),`saiu antes / chegou depois · ${ptPes(L.filter(x=>x.menos>0).length)}`,tot('menos')?'var(--bad)':'')}${kp('Faltas',String(tot(x=>x.faltas.length)),temEsc?`${ptPes(L.filter(x=>x.faltas.length).length)} · pela escala`:'ligue os nomes da escala para o app saber quem faltou',tot(x=>x.faltas.length)?'var(--bad)':'')}${kp('Batidas faltando',String(tot('batFalt')),'dias com ponto incompleto')}${kp('Regras da CLT',String(tot('nclt')),cltResumo||'nenhuma ocorrência')}</div>`;
  const tdN=(v,dv,txt)=>`<td class="n" data-v="${dv}">${txt}</td>`;
  const linha=(x,i)=>{ const js=Object.entries(x.just).map(([t,n])=>`${n} ${t}`).join(', ');
    const cl=[...Object.entries(x.clt).map(([k,n])=>`${n}× ${PT_ROT[k]||k}`), x.alm?`${x.alm}× almoço fora da regra`:''].filter(Boolean).join(' · ');
    return `<tr class="pm-l" data-pmi="${i}" data-ptnome="${esc(x.n)}" style="cursor:pointer"><td><b>${esc(x.n)}</b>${x.apr?' <span class="pp-promo">aprendiz</span>':''}<div class="small muted" style="font-size:11.5px">${esc(x.setor)}${x.posto?' · '+esc(x.posto):''}</div><div class="small muted pm-ab">▸ ver dia a dia</div></td>
      ${tdN(x.dias,x.dias,x.dias)}${tdN(x.trab,x.trab,ptH(x.trab))}${tdN(x.ext,x.ext,x.ext?`<b>+${ptH(x.ext)}</b>`:'—')}${tdN(x.menos,x.menos,x.menos?`<b style="color:var(--bad)">${ptH(x.menos)}</b>`:'—')}${tdN(x.saldo,x.saldo,`<b style="color:${x.saldo<-PT.tol?'var(--bad)':x.saldo>0?'var(--good)':'inherit'}">${x.saldo>0?'+':''}${ptH(x.saldo)}</b>`)}
      ${tdN(x.faltas.length,x.faltas.length,x.faltas.length?`<b style="color:var(--bad)">${x.faltas.length}</b><div class="small muted">${x.faltas.map(d=>d.slice(8)).join(', ')}</div>`:'—')}
      <td class="small" data-v="${x.folgas}">${x.folgas?`${x.folgas} folga${x.folgas===1?'':'s'}`:''}${js?`${x.folgas?'<br>':''}${esc(js)}`:''}${!x.folgas&&!js?'—':''}</td>
      ${tdN(x.atrasos,x.atrasos,x.atrasos||'—')}${tdN(x.batFalt,x.batFalt,x.batFalt?`<b style="color:var(--bad)">${x.batFalt}</b>`:'—')}<td class="small" data-v="${x.nclt}">${cl?esc(cl):'—'}</td></tr>
      <tr class="pm-d ord-filho hide" data-pmd="${i}"><td colspan="11" style="background:#faf8f4">${detalhe(x)}</td></tr>`; };
  const detalhe=x=>`<div style="max-height:360px;overflow:auto"><table class="fc-t" style="font-size:13px"><thead><tr><th>Dia</th><th>Batidas</th><th class="n">Trabalhou</th><th class="n">Saldo</th><th>Ocorrências</th></tr></thead><tbody>${x.det.sort((a,b)=>a.dia.localeCompare(b.dia)).map(d=>`<tr><td>${esc(new Date(d.dia+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',timeZone:'UTC'}))}</td><td>${d.v.length?d.v.map(ptHm).join(' · '):'<span class="muted">sem batida</span>'}</td><td class="n">${d.trab?ptH(d.trab):''}</td><td class="n">${d.saldo==null?'':`<span style="color:${d.saldo<-PT.tol?'var(--bad)':d.saldo>0?'var(--good)':'inherit'}">${d.saldo>0?'+':''}${ptH(d.saldo)}</span>`}</td><td class="small">${d.oc.length?d.oc.map(o=>`<span style="color:${/FALTA|menos|faltando|6h|Interjornada|dias|Mais de 2h/i.test(o)?'var(--bad)':'inherit'}">${esc(o)}</span>`).join(' · '):'<span class="muted">ok</span>'}</td></tr>`).join('')}</tbody></table></div>`;
  app.innerHTML=cab+kpis+cardSet+`<div class="card"><div class="row" style="gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap"><h2 style="margin:0" id="pmTab">Por funcionário${SF?` <span class="pp-promo">${esc(SF)}</span>`:''}${F||SF?` <span class="small muted" style="font-weight:400">· só ${Lv.length}${F?' '+FN[F]:''}</span> <button class="btn" id="pmTodos" style="font-size:12.5px;padding:4px 10px">✕ ver todos</button>`:''}</h2><div class="sp"></div><input id="ptBuscaM" type="search" placeholder="🔍 Pesquisar funcionário…" value="${esc(S.ptBusca||'')}" style="flex:0 1 300px;min-width:0;box-sizing:border-box;padding:10px 12px;border:1px solid #ddd9d0;border-radius:10px;background:#fff;font:inherit"></div>
    <p class="small muted" style="margin:-2px 0 8px">Clique no título de uma coluna para ordenar e na pessoa para ver o dia a dia. ${banco?'Banco':'Saldo'} = extras − horas a menos; a hora extra conta desde o primeiro minuto; faltando até ${PT.tol} min no dia, não conta como horas a menos. Dia com batida faltando fica fora da conta até ser corrigido. O dia de hoje entra amanhã.${temEsc?'':' <b>Sem escala neste mês:</b> faltas não são contadas.'}</p>
    <div class="fc-wrap" style="overflow:auto"><table class="fc-t ord pt-tab"><thead><tr><th>Funcionário</th><th class="n" data-num>Dias</th><th class="n" data-num>Horas trab.</th><th class="n" data-num>Extras</th><th class="n" data-num>Horas a menos</th><th class="n" data-num>${banco?'Banco':'Saldo'}</th><th class="n" data-num>Faltas</th><th data-num>Folgas / justif.</th><th class="n" data-num>Atrasos</th><th class="n" data-num>Batidas faltando</th><th data-num>CLT</th></tr></thead><tbody>${Lv.map(linha).join('')||'<tr><td colspan="11" class="small muted">ninguém</td></tr>'}</tbody></table></div></div>`;
  ligarMes();
  app.querySelectorAll('[data-pmf]').forEach(k=>k.onclick=()=>{ S.ptMesF = S.ptMesF===k.dataset.pmf? null : k.dataset.pmf; renderPontoMes(app).then(()=>$('#pmTab')?.scrollIntoView({behavior:'smooth',block:'start'})); });
  $('#pmTodos')?.addEventListener('click',()=>{ S.ptMesF=null; S.ptMesSet=null; renderPontoMes(app); });
  app.querySelectorAll('[data-pmset]').forEach(tr=>tr.onclick=()=>{ S.ptMesSet = S.ptMesSet===tr.dataset.pmset? null : tr.dataset.pmset; renderPontoMes(app).then(()=>$('#pmTab')?.scrollIntoView({behavior:'smooth',block:'start'})); });
  $('#pmPdf')?.addEventListener('click',()=>{
    const per=`${fD(ini)} a ${fD(fim)}`, sal=x=>`${x>0?'+':''}${ptH(x)}`;
    const quem = Lv;
    const secoes=[{ titulo:`Resumo por funcionário${SF?` · ${SF}`:''}${F?` (só ${FN[F]})`:''} — ${quem.length}`, cols:[['Funcionário',150,'l'],['Dias',26,'r'],['Horas trab.',46,'r'],['Extras',40,'r'],['A menos',42,'r'],[banco?'Banco':'Saldo',44,'r'],['Faltas',32,'r'],['Atrasos',34,'r'],['Bat. falt.',36,'r'],['CLT',0,'r']],
      rows:quem.map(x=>[x.n+(x.apr?' (aprendiz)':''), x.dias, ptH(x.trab), x.ext?'+'+ptH(x.ext):'-', x.menos?ptH(x.menos):'-', sal(x.saldo), x.faltas.length||'-', x.atrasos||'-', x.batFalt||'-', x.nclt||'-']) }];
    if(!SF) secoes.splice(0,0,{ titulo:'Por setor', cols:[['Setor',150,'l'],['Pessoas',40,'r'],['A menos',50,'r'],['Por pessoa',50,'r'],['Extras',50,'r'],[banco?'Banco':'Saldo',50,'r'],['Faltas',36,'r'],['Bat. falt.',40,'r'],['CLT',0,'r']],
      rows:setores.map(t=>[t.setor,t.n,t.menos?ptH(t.menos):'-',t.menos?ptH(Math.round(t.menos/t.n)):'-',t.ext?'+'+ptH(t.ext):'-',sal(t.saldo),t.faltas||'-',t.batFalt||'-',t.nclt||'-']) });
    for(const x of quem){ const ds=x.det.filter(d=>d.oc.length).sort((a,b)=>a.dia.localeCompare(b.dia)); if(!ds.length) continue;
      secoes.push({ titulo:`${x.n} — ${[x.faltas.length?`${x.faltas.length} falta(s)`:'', x.menos?`${ptH(x.menos)} a menos`:'', x.ext?`+${ptH(x.ext)} extras`:'', `${banco?'banco':'saldo'} ${sal(x.saldo)}`].filter(Boolean).join(' · ')}`,
        cols:[['Dia',62,'l'],['Batidas',140,'l'],['Trabalhou',48,'r'],['Saldo',44,'r'],['Ocorrências',0,'l']],
        rows:ds.map(d=>[new Date(d.dia+'T12:00:00Z').toLocaleDateString('pt-BR',{weekday:'short',day:'2-digit',month:'2-digit',timeZone:'UTC'}).replace('.',''), d.v.length?d.v.map(ptHm).join(' '):'sem batida', d.trab?ptH(d.trab):'', d.saldo==null?'':sal(d.saldo), d.oc.join('; ')]) }); }
    pdfRelatorio({ arquivo:`ponto-${banco?'banco':'mes'}-${ini}-a-${fim}`, titulo:`${banco?'Banco de horas':'Ponto do mês'} — ${per}`, sub:`Gerado em ${fD(ptAgoraBR().dia)} · hora extra conta desde o primeiro minuto; até ${PT.tol} min a menos no dia não conta`,
      kpis:[['Horas extras',ptH(tot('ext')),`${L.filter(x=>x.ext>0).length} pessoas`],['Horas a menos',ptH(tot('menos')),`${L.filter(x=>x.menos>0).length} pessoas`],['Faltas',String(tot(x=>x.faltas.length)),'pela escala'],['Batidas faltando',String(tot('batFalt')),'dias incompletos']],
      secoes });
  });
  app.querySelectorAll('tr.pm-l').forEach(tr=>tr.onclick=()=>{ const d=app.querySelector(`[data-pmd="${tr.dataset.pmi}"]`); d.classList.toggle('hide'); tr.querySelector('.pm-ab').textContent=d.classList.contains('hide')?'▸ ver dia a dia':'▾ fechar'; });
  const busca=()=>{ const t=ptNorm(S.ptBusca||''); app.querySelectorAll('tr.pm-l').forEach(tr=>{ const ok=!t||t.split(' ').every(w=>ptNorm(tr.dataset.ptnome).includes(w)); tr.style.display=ok?'':'none'; if(!ok) app.querySelector(`[data-pmd="${tr.dataset.pmi}"]`).classList.add('hide'); }); };
  $('#ptBuscaM')?.addEventListener('input',e=>{ S.ptBusca=e.target.value; busca(); }); busca();
}
function ligarMes(){ $('#ptMesSel')?.addEventListener('change',e=>{ S.ptMes=e.target.value; renderPontoMes($('#app')); });
  raiz().querySelectorAll('[data-ptper]').forEach(b=>b.onclick=()=>{ if(S.ptPer===b.dataset.ptper) return; S.ptPer=b.dataset.ptper; S.ptMes=null; renderPontoMes($('#app')); }); }

/* ===================== Quem estoura o ponto até tal hora =====================
   Na conferência de ponto (dia de hoje) o gerente escolhe um horário e o site lista quem está trabalhando
   e estoura até lá se não bater a saída. Regras combinadas com o gerente (23/12/2026):
   - estourar = passar da jornada do dia (desde o primeiro minuto) ou de 6h seguidas sem pausa;
     aprendiz: 4h. Quem passa de 2h extras vem primeiro, separado;
   - quem está no almoço vai numa parte só dele, contando a volta com 2h de almoço;
   - "perto" = estouraria nos 30 minutos seguintes. Quem já encerrou o dia fica fora. */

const PT_EST_PERTO = 30;

/* H = horário escolhido e agora = hora real, em minutos. Só vale o que o arquivo do relógio já mostra (R.CORTE). */
function preverEstouro(A, dia, H, agora){
  const corte = A.gerado && A.gerado.dia===dia ? A.gerado.min : null;
  const R = conferirDia(A, dia, corte!=null? Math.min(agora, corte) : agora, false);
  const ref = Math.min(agora, R.CORTE);
  const out = { H, R, ref, amanha:[], semAmanha:0, extra2h:[], estoura:[], almoco:[], perto:[], semBatida:R.faltou.filter(f=>f.esc && !f.just) };
  for(const p of R.pessoas){
    if(p.st!=='trab' && p.st!=='intervalo') continue;
    const ult=p.v[p.v.length-1], x={ n:p.n, apr:p.apr, setor:p.esc?.setor||'', v:p.v };
    let tJ, t6=null;                       // hora em que completa a jornada / as 6h seguidas
    if(p.st==='intervalo'){
      x.volta=Math.max(ult+PT.almMax, ref); x.atrasado=ref>ult+PT.almMax;
      tJ=x.volta+(p.J-p.trab); t6=x.volta+PT.cont;
    } else if(p.apr){ tJ=ult+(p.J-p.trab);
    } else if(p.intervalos.length){ tJ=ult+(p.J-p.trab); t6=ult+PT.cont;
    } else {
      /* ainda sem almoço no arquivo: se ele ainda vai acontecer, conta 2h; se já devia ter saído, vale o limite de 6h */
      const temAlm = !R.dom && (p.esc?.alm_ini!=null || p.v[0]<12*60);
      const devia = p.esc?.alm_ini ?? ult+PT.cont-PT.aviso;
      x.semAlmoco=temAlm;
      tJ=ult+(p.J-p.trab)+(temAlm?PT.almMax:0);
      if(!temAlm || ref>=devia+PT.tol) t6=ult+PT.cont;
    }
    const passaJ=H>tJ, passa6=t6!=null && H>t6;
    x.t = t6!=null? Math.min(tJ,t6) : tJ; x.passa=H-x.t; x.extra=Math.max(0,H-tJ);
    const jor = p.apr? 'aprendiz: 4h' : `jornada${x.semAlmoco?' (se almoçar 2h)':''}`;
    const so6 = `6h sem pausa${x.semAlmoco?', sem almoço':''}`;
    x.motivo = passaJ&&passa6 ? '6h sem pausa e jornada' : passaJ ? jor : passa6 ? so6 : (t6!=null&&t6<tJ? so6 : jor);
    if(x.passa>0){
      if(p.st==='intervalo') out.almoco.push(x);
      else if(!p.apr && x.extra>PT.maxExtra) out.extra2h.push(x);
      else out.estoura.push(x);
    } else if(-x.passa<=PT_EST_PERTO){ if(p.st==='intervalo') x.motivo+=' (no almoço)'; out.perto.push(x); }
  }
  /* build 365: quem ficaria com menos de 11h até a entrada de amanhã se saísse às H. Entra quem ainda não encerrou o dia e quem
     ainda não tem batida porque não deu o horário dele (ou porque não há batida nenhuma de hoje). Quem já saiu está nos alertas, com a saída de verdade. */
  const dAm=ptAddDia(dia,1), ver=(pis,n,apr,setor,v)=>{ const e=A.esc?.[pis]?.[dAm];
    if(!e || (e.status==='trabalho' && e.entrada==null)){ out.semAmanha++; return; }
    if(e.entrada==null) return;
    const lim=e.entrada+1440-660; if(H>lim) out.amanha.push({ n, apr, setor, v, t:lim, passa:H-lim, desc:e.entrada+1440-H, entra:e.entrada, minimo:H+660-1440, motivo:`amanhã entra às ${ptHm(e.entrada)}` }); };
  for(const p of R.pessoas) if(p.st==='trab' || p.st==='intervalo') ver(p.pis,p.n,p.apr,p.esc?.setor||'',p.v);
  for(const f of out.semBatida) if(f.aguarda || R.ultima<0) ver(f.pis,f.n,f.apr,f.esc.setor||'',[]);
  for(const k of ['amanha','extra2h','estoura','almoco','perto']) out[k].sort((a,b)=>a.t-b.t || a.n.localeCompare(b.n));
  return out;
}

/* as mesmas partes servem para a tela e para a folha */
function secoesEstouro(E){
  const h=ptHm(E.H), junto=t=>t.replace(/ /g,'\u00a0'); // não quebra a linha: a folha cabe em uma página
  const setor=x=>junto(ptNome(x.setor)), bat=x=>junto(x.v.map(ptHm).join(' '));
  const cols=ult=>[['Funcionário',150,'l'],['Sair até',44,'r'],[ult,36,'r'],['Motivo',106,'l'],['Setor',82,'l'],['Batidas',0,'l']];
  const linha=x=>[x.n, ptHm(x.t), ptH(Math.abs(x.passa)), junto(x.motivo), setor(x), bat(x)];
  const s=[];
  s.push({ titulo:`Amanhã: menos de 11h de descanso se sair às ${h} — ${E.amanha.length}`,
    cols:[['Funcionário',150,'l'],['Sair até',44,'r'],['Descanso',44,'r'],['Entra amanhã',50,'r'],['Só pode entrar',50,'r'],['Setor',82,'l'],['Batidas',0,'l']],
    rows:E.amanha.map(x=>[x.n, ptHm(x.t), ptH(x.desc), ptHm(x.entra), ptHm(x.minimo), setor(x), x.v.length?bat(x):'ainda sem batida']), vazio:'Ninguém: todos teriam as 11h.' });
  if(E.extra2h.length) s.push({ titulo:`ATENÇÃO: passa de 2h extras até ${h} — ${E.extra2h.length}`, cols:cols('Passa'), rows:E.extra2h.map(linha) });
  s.push({ titulo:`Estoura até ${h} — ${E.estoura.length}`, cols:cols('Passa'), rows:E.estoura.map(linha), vazio:E.extra2h.length?'Mais ninguém.':'Ninguém que está trabalhando estoura até esse horário.' });
  s.push({ titulo:`No almoço: estoura até ${h} depois de voltar — ${E.almoco.length}`,
    cols:[['Funcionário',150,'l'],['Sair até',44,'r'],['Passa',36,'r'],['Saiu',36,'r'],['Volta',36,'r'],['Setor',82,'l'],['Obs.',0,'l']],
    rows:E.almoco.map(x=>[x.n, ptHm(x.t), ptH(x.passa), ptHm(x.v[x.v.length-1]), ptHm(x.volta), setor(x), x.atrasado?'não voltou ainda':'volta com 2h']), vazio:'Ninguém.' });
  s.push({ titulo:`Perto: estouraria até ${ptHm(E.H+PT_EST_PERTO)} — ${E.perto.length}`, cols:cols('Faltam'), rows:E.perto.map(linha), vazio:'Ninguém.' });
  return s;
}
/* o arquivo do relógio de hoje já tem mais de 30 min? */
function velhoEstouro(A, agora){ return !A.gerado || A.gerado.dia!==agora.dia || agora.min-A.gerado.min>30; }
/* folha para entregar: uma por setor, com "Sair até" em letra grande, quadradinho de avisado e espaço para visto */
function partesEstouro(E){
  const h=ptHm(E.H), G=['extra2h','estoura','almoco','perto','amanha'], sem='Sem setor na escala';
  const nomes=[...new Set(G.flatMap(k=>E[k].map(x=>x.setor||'')))].sort((a,b)=>(!a)-(!b) || a.localeCompare(b)); // sem setor vai por último
  const cols=ult=>[['Sair até',52,'l','g'],['Funcionário',158,'l'],[ult,36,'r'],['Motivo',128,'l'],['Avisado',40,'l','cx'],['Visto',0,'l','lin']];
  const linha=x=>[ptHm(x.t), x.n, ptH(Math.abs(x.passa)), x.motivo, '', ''];
  const alm=x=>[ptHm(x.t), x.n, ptH(x.passa), x.atrasado?`saiu ${ptHm(x.v[x.v.length-1])}, não voltou ainda`:`almoço: volta até ${ptHm(x.volta)}`, '', ''];
  return nomes.map(st=>{ const d=k=>E[k].filter(x=>(x.setor||'')===st), s=[];
    const pos=(k,titulo,ult,fn)=>{ const l=d(k); if(l.length) s.push({ titulo:`${titulo} — ${l.length}`, alta:true, cols:cols(ult), rows:l.map(fn) }); };
    pos('extra2h',`ATENÇÃO: passa de 2h extras até ${h}`,'Passa',linha);
    pos('estoura',`Estoura até ${h}`,'Passa',linha);
    pos('almoco',`No almoço: estoura até ${h} depois de voltar`,'Passa',alm);
    pos('perto',`Perto: estouraria até ${ptHm(E.H+PT_EST_PERTO)}`,'Faltam',linha);
    pos('amanha',`Amanhã: menos de 11h de descanso se sair às ${h}`,'Desc.',x=>[ptHm(x.t), x.n, ptH(x.desc), x.motivo, '', '']);
    return { setor:st?ptNome(st):sem, secoes:s }; });
}
function relEstouro(A, E, agora){
  const h=ptHm(E.H), ger=A.gerado?.dia===agora.dia? ptHm(A.gerado.min) : 'outro dia', velho=velhoEstouro(A, agora);
  const titulo=`Quem estoura o ponto até ${h}`;
  const sub=`${fD(agora.dia)} · impresso às ${ptHm(agora.min)} · batidas até ${ger}${velho?' — ARQUIVO VELHO, abra um novo':''}`;
  const partes=partesEstouro(E).map(p=>({ titulo:`${p.setor}: sair até que horas`, sub:`Até ${h} · ${sub}`, secoes:p.secoes }));
  if(!partes.length) partes.push({ titulo, sub, secoes:[{ titulo:'Ninguém', cols:[], rows:[], vazio:'Ninguém que está trabalhando estoura até esse horário, nem nos 30 minutos seguintes, e todos teriam 11h de descanso até amanhã.' }] });
  return { arquivo:`estoura-ponto-${agora.dia}-${h.replace(':','h')}`, titulo, partes };
}

function campoEstouro(){
  const min=S.ptEst??18*60;
  return `<label class="f" style="margin:0">Quem estoura até<input type="time" id="ptEst" value="${ptHm(min)}"></label><button class="btn" id="ptEstVer">${S.ptEstAberto?'Fechar lista':'Ver lista'}</button><button class="btn p" id="ptEstImp">🖨️ Imprimir</button>`;
}
function cartaoEstouro(A, dia){
  if(!S.ptEstAberto) return '';
  const agora=ptAgoraBR(), E=preverEstouro(A, dia, S.ptEst??18*60, agora.min);
  /* build 320: ordem e filtro só na tela; a folha impressa sai sempre completa */
  const G=['amanha','extra2h','estoura','almoco','perto'], tiposE=x=>x.entra!=null?['amanha']:[/6h sem pausa/.test(x.motivo)?'6h':'', /jornada|aprendiz/.test(x.motivo)?'extra':''];
  const todosE=G.flatMap(k=>E[k]), fE=ptFiltro('est'), V={...E};
  G.forEach(k=>{ V[k]=E[k].filter(x=>!fE.tipo || tiposE(x).includes(fE.tipo)); if(fE.ord==='menos') V[k].reverse(); });
  const secs=secoesEstouro(V); if(fE.ord==='menos') secs.reverse();
  const tab=s=>`<h3 style="margin:14px 0 4px;font-size:15px">${esc(s.titulo)}</h3>${s.rows.length?`<div class="fc-wrap"><table class="fc-t"><thead><tr>${s.cols.map(c=>`<th class="${c[2]==='r'?'n':''}">${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r=>`<tr>${r.map((v,i)=>`<td class="${s.cols[i][2]==='r'?'n':''}"${i===0?' style="white-space:normal;min-width:120px"':''}>${i===0||s.cols[i][0]==='Sair até'?`<b>${esc(v)}</b>`:esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`:`<div class="small muted">${esc(s.vazio||'')}</div>`}`;
  return `<div class="card" id="ptEstCard" style="margin-bottom:12px"><h2>⏰ Quem estoura o ponto até ${ptHm(E.H)}</h2>
    <p class="small muted" style="margin-top:-4px">Se não bater a saída antes. Conta a jornada do dia sem tolerância, 6h seguidas sem pausa e as 11h de descanso até a entrada de amanhã. ${A.gerado?.dia===agora.dia?`Batidas até o arquivo das <b>${ptHm(A.gerado.min)}</b>.`:'Nenhum arquivo do relógio de hoje.'}</p>
    ${velhoEstouro(A, agora)?'<div class="note warn">⚠️ O arquivo do relógio não é recente. Abra um novo antes de imprimir: quem já saiu ou voltou do almoço depois dele aparece errado.</div>':''}
    ${todosE.length?ptBarra('est',ptConta(todosE.map(tiposE)),todosE.length):''}
    ${E.semAmanha?`<p class="small muted" id="ptSemAm">Sem escala lançada para amanhã: ${ptPes(E.semAmanha)}. Para ${E.semAmanha>1?'elas':'ela'} o app não consegue conferir as 11h.</p>`:''}
    ${secs.map(tab).join('')}
    ${E.semBatida.length?`<details style="margin-top:12px"><summary class="small muted">Pela escala trabalham hoje e ainda não têm batida no arquivo: ${E.semBatida.length} (fora da lista de jornada)</summary><div class="small" style="margin-top:4px">${E.semBatida.map(f=>esc(f.n)).join(' · ')}</div></details>`:''}</div>`;
}
function ligarEstouro(app, A, dia){
  const i=$('#ptEst'); if(!i) return;
  i.onchange=()=>{ const [h,m]=(i.value||'').split(':').map(Number); if(i.value && isFinite(h) && isFinite(m)){ S.ptEst=h*60+m; if(S.ptEstAberto) renderPonto(app); } };
  $('#ptEstVer').onclick=()=>{ S.ptEstAberto=!S.ptEstAberto; renderPonto(app); };
  $('#ptEstImp').onclick=()=>{ const ag=ptAgoraBR(); imprimirRelatorio(relEstouro(A, preverEstouro(A, dia, S.ptEst??18*60, ag.min), ag)); };
}

/* ---------- relatório genérico: imprimir (computador) ou PDF (celular) ---------- */
/* R.partes = várias folhas num relatório só (cada uma começa em página nova).
   Coluna com 4º item: 'g' = letra grande, 'cx' = quadradinho para marcar à caneta, 'lin' = espaço em branco para escrever. */
function imprimirRelatorio(R){
  if(usarPdfFolha()) return pdfRelatorio(R);
  const cls=c=>[c[2]==='r'?'n':'', c[3]?'fi-'+c[3]:''].filter(Boolean).join(' ');
  const html=(R.partes||[R]).map(R=>`<div class="fi"><div class="fi-h"><div><div class="fi-loja">${esc(nomeLoja())}</div><h1>${esc(R.titulo)}</h1><div class="fi-sub">${esc(R.sub)}</div></div><img src="logo.png" alt=""></div>
    ${R.kpis?.length?`<div class="fi-k">${R.kpis.map(k=>`<div><span>${esc(k[0])}</span><b>${esc(k[1])}</b><small>${esc(k[2]||'')||'&nbsp;'}</small></div>`).join('')}</div>`:''}
    ${R.secoes.map(s=>`<h2>${esc(s.titulo)}</h2>${s.rows.length?`<table${s.alta?' class="fi-alta"':''}><thead><tr>${s.cols.map(c=>`<th class="${c[2]==='r'?'n':''}"${s.alta&&c[1]?` style="width:${c[1]}pt"`:''}>${esc(c[0])}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r=>`<tr>${r.map((x,i)=>`<td class="${cls(s.cols[i])}">${s.cols[i][3]==='cx'?'<i></i>':esc(String(x??''))}</td>`).join('')}</tr>`).join('')}</tbody></table>`:`<p class="fi-vazio">${esc(s.vazio||'—')}</p>`}`).join('')}</div>`).join('');
  let el=document.getElementById('folhaImp'); if(!el){ el=document.createElement('div'); el.id='folhaImp'; document.body.appendChild(el); }
  let st=document.getElementById('folhaImpCss'); if(!st){ st=document.createElement('style'); st.id='folhaImpCss'; document.head.appendChild(st); } st.textContent=window.PONTO_CSS_FOLHA;
  el.innerHTML=html; window.__ultimaImpressaoPonto=html; document.body.classList.add('imprimindo');
  const fim=()=>{ document.body.classList.remove('imprimindo'); document.getElementById('folhaImpCss')?.remove(); el.remove(); window.removeEventListener('afterprint', fim); }; window.addEventListener('afterprint', fim);
  const img=el.querySelector('img'), vai=()=>setTimeout(()=>window.print(),50); if(img && !img.complete){ img.onload=vai; img.onerror=vai; } else vai();
}
async function gerarPdfRelatorio(rel){
  const {PDFDocument, StandardFonts, rgb}=window.PDFLib;
  const pdf=await PDFDocument.create(), R0=await pdf.embedFont(StandardFonts.Helvetica), B=await pdf.embedFont(StandardFonts.HelveticaBold);
  const W=595.28, H=841.89, M=32, cinza=rgb(.33,.33,.33), linha=rgb(.8,.8,.8), preto=rgb(.07,.07,.07), verm=rgb(.84,.12,.15);
  let png=null; try{ png=await pdf.embedPng(await (await fetch('logo.png')).arrayBuffer()); }catch(_){ }
  let pg, y, R=rel;
  const safe=(t,f)=>{ let o=''; for(const ch of String(t??'').replace(/[−–]/g,'-').replace(/≈/g,'~').replace(/→/g,'->').replace(/[▲]/g,'+').replace(/[▼]/g,'-').replace(/[   ]/g,' ')){ try{ f.widthOfTextAtSize(ch,10); o+=ch; }catch(_){ o+=''; } } return o; };
  const fit=(t,f,z,w)=>{ t=safe(t,f); if(f.widthOfTextAtSize(t,z)<=w) return t; while(t.length>1 && f.widthOfTextAtSize(t+'…',z)>w) t=t.slice(0,-1); return t+'…'; };
  const txt=(t,x,yy,{f=R0,z=10,c=preto,w=null,dir='l'}={})=>{ const s=w? fit(t,f,z,w) : safe(t,f); const tw=f.widthOfTextAtSize(s,z); pg.drawText(s,{x:dir==='r'?x-tw:x, y:yy, size:z, font:f, color:c}); };
  const hl=(yy,x1=M,x2=W-M,t=.6,c=linha)=>pg.drawLine({start:{x:x1,y:yy},end:{x:x2,y:yy},thickness:t,color:c});
  const novaPag=(primeira)=>{ pg=pdf.addPage([W,H]); y=H-M;
    if(primeira){ if(png){ const h=46, w=png.width/png.height*h; pg.drawImage(png,{x:W-M-w,y:y-h,width:w,height:h}); }
      txt(nomeLoja(), M, y-9, {z:9,c:cinza}); txt(R.titulo, M, y-29, {f:B,z:18}); txt(R.sub, M, y-43, {z:9,c:cinza,w:W-2*M-60}); y-=54; hl(y,M,W-M,2.5,verm); y-=8; }
    else { txt(R.titulo+' (continuação)', M, y-10, {f:B,z:11,c:cinza}); y-=22; } };
  for(R of (rel.partes||[rel])){
  novaPag(true);
  if(R.kpis?.length){ const n=R.kpis.length, kw=(W-2*M-6*(n-1))/n;
    R.kpis.forEach((k,i)=>{ const x=M+i*(kw+6); pg.drawRectangle({x,y:y-46,width:kw,height:46,borderColor:rgb(.7,.7,.7),borderWidth:.8}); txt(k[0],x+6,y-12,{z:8,c:cinza,w:kw-12}); txt(k[1],x+6,y-29,{f:B,z:14,w:kw-12}); if(k[2]) txt(k[2],x+6,y-40,{z:8,c:cinza,w:kw-12}); });
    y-=62; } else y-=10;
  for(const s of R.secoes){
    if(y<M+60) novaPag(false);
    txt(s.titulo, M, y, {f:B,z:12}); y-=14;
    if(!s.rows.length){ txt(s.vazio||'—', M, y, {z:9,c:cinza}); y-=20; continue; }
    const xs=[]; let cx=M; s.cols.forEach(c=>{ xs.push(cx); cx+=c[1]+6; }); const ultW=W-M-xs[xs.length-1];
    const cel=(i,t,yy,o={})=>{ const c=s.cols[i], w=c[1]||ultW; txt(t, c[2]==='r'? xs[i]+w : xs[i], yy, {...o, w, dir:c[2]}); };
    const cab=()=>{ s.cols.forEach((c,i)=>cel(i,c[0],y,{f:B,z:8,c:cinza})); y-=4; hl(y,M,W-M,1.2,rgb(.2,.2,.2)); y-=12; };
    cab();
    for(const r of s.rows){ if(y<M+20){ novaPag(false); cab(); }
      if(s.alta) y-=6;
      r.forEach((v,i)=>{ const e=s.cols[i][3];
        if(e==='cx') pg.drawRectangle({x:xs[i]+12,y:y-3,width:14,height:14,borderColor:preto,borderWidth:1});
        else cel(i,String(v??''),y,e==='g'?{f:B,z:16}:{z:s.alta?10:9}); });
      y-=s.alta?8:5; hl(y); y-=s.alta?14:12; }
    y-=10;
  }
  }
  return await pdf.save();
}
async function pdfRelatorio(R){
  busy('Montando o PDF…'); let file;
  try{ await carregarPdfLib(); const bytes=await gerarPdfRelatorio(R); file=new File([bytes], `${R.arquivo||'relatorio'}.pdf`, {type:'application/pdf'}); }
  catch(e){ closeModal(); toast('Não consegui montar o PDF: '+(e.message||e), 6000); return; }
  closeModal(); mostrarPdfPronto(file, R.titulo);
}
function mostrarPdfPronto(file, titulo){
  const url=URL.createObjectURL(file), podeComp = navigator.canShare && navigator.canShare({files:[file]});
  const m=modal(`<h2>🖨️ ${esc(titulo)}</h2><p class="small" style="margin:0 0 10px">O PDF está pronto.</p>
    <div style="display:flex;flex-direction:column;gap:8px">
      ${podeComp?`<button class="btn p" id="fpShare">📤 Imprimir ou enviar</button><p class="small muted" style="margin:-2px 0 2px">Abre o menu do celular: escolha <b>Imprimir</b>, ou mande pelo WhatsApp.</p>`:''}
      <a class="btn ${podeComp?'':'p'}" id="fpAbrir" href="${url}" target="_blank" rel="noopener" download="${esc(file.name)}" style="text-align:center;text-decoration:none">📄 Abrir / baixar o PDF</a>
    </div><div class="row" style="margin-top:12px"><div class="sp"></div><button class="btn" id="mN">Fechar</button></div>`);
  $('#mN',m).onclick=()=>{ closeModal(); setTimeout(()=>URL.revokeObjectURL(url),60000); };
  const sh=$('#fpShare',m); if(sh) sh.onclick=async()=>{ try{ await navigator.share({files:[file], title:titulo}); }catch(e){ if(e.name!=='AbortError') toast('Não deu para compartilhar: '+e.message,5000); } };
}

/* ---------- nomes da escala que o relógio não reconhece ---------- */
function ligarNomes(){
  const A=S._ptCache.A, por={}; A.semPar.forEach(e=>(por[e.k]=por[e.k]||[]).push(e.nome));
  const ks=Object.keys(por), vai=async k=>{ closeModal(); if(await window.afdConferir.ligaNomes(k)){ limpaCache(); renderPonto($('#app')); toast('Nomes ligados ✔'); } };
  if(ks.length===1) return vai(ks[0]);
  const m=modal(`<h2>🔗 Ligar nomes da escala</h2><p class="sub" style="margin:-4px 0 10px">Pessoas da escala que o app não achou no relógio. Escolha o setor para ligar os nomes; é preciso fazer uma vez só.</p>
    <div class="pp-l">${ks.map(k=>`<div class="pp-i"><div class="pp-p"><b>${esc(SECTORS[k])}</b><div class="small muted">${por[k].map(esc).join(', ')}</div></div><div class="pp-n"><button class="btn" data-lk="${esc(k)}">Ligar (${por[k].length})</button></div></div>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="mN">Fechar</button></div>`);
  $('#mN',m).onclick=closeModal; m.querySelectorAll('[data-lk]').forEach(b=>b.onclick=()=>vai(b.dataset.lk));
}

/* ---------- tabelas com ▲▼: clicar no título da coluna ordena (maior primeiro, depois menor) ---------- */
function numCel(t){ { const u=String(t||'').trim().replace(/[−–]/g,'-'); let m=u.match(/^([+-]?)(\d{1,2}):(\d{2})$/)||u.match(/^([+-]?)(\d+)h(\d{2})$/); if(m){ const v=(+m[2])*60+(+m[3]); return m[1]==='-'?-v:v; } }
  t=String(t||'').replace(/\s/g,'').replace('R$','').replace(/[%]/g,'').replace(/[−–]/g,'-'); if(!/^-?[\d.,]+-?$/.test(t)) return null; const neg=t.endsWith('-')||t.startsWith('-'); t=t.replace(/-/g,''); const n=parseFloat(t.replace(/\./g,'').replace(',','.')); return isNaN(n)?null:(neg?-n:n); }
function ordenaTabela(ev){ const th=ev.target.closest('table.ord thead th'); if(!th) return; const tab=th.closest('table'), tb=tab.tBodies[0]; if(!tb) return;
  const col=[...th.parentNode.children].indexOf(th); const dir = th.dataset.ord==='desc' ? 'asc' : 'desc';
  tab.querySelectorAll('thead th').forEach(x=>{ delete x.dataset.ord; x.querySelector('.ord-i')?.remove(); });
  th.dataset.ord=dir; th.insertAdjacentHTML('beforeend',`<span class="ord-i"> ${dir==='desc'?'▼':'▲'}</span>`);
  /* linhas de detalhe (class ord-filho) andam junto da linha de cima */ const filhos=new Map(); let pai=null; for(const r of tb.rows){ if(r.classList.contains('ord-filho')){ if(pai) filhos.get(pai).push(r); } else { pai=r; filhos.set(r,[]); } }
  const rows=[...filhos.keys()]; const val=r=>{ const c=r.cells[col]; if(!c) return null; if(c.dataset.v!=null) return c.dataset.v===''?null:+c.dataset.v; const n=numCel(c.innerText.split('\n')[0]); return n; };
  const nums=th.hasAttribute('data-num') || rows.filter(r=>val(r)!=null).length>=rows.length/2;
  rows.sort((a,b)=>{ if(nums){ const x=val(a), y=val(b); if(x==null||y==null) return (x==null)-(y==null); /* sem número sempre no fim */ return dir==='desc'? y-x : x-y; } const x=(a.cells[col]?.innerText||''), y=(b.cells[col]?.innerText||''); return dir==='desc'? y.localeCompare(x,'pt-BR') : x.localeCompare(y,'pt-BR'); });
  rows.forEach(r=>{ tb.appendChild(r); filhos.get(r).forEach(f=>tb.appendChild(f)); }); }

/* ---------- abrir e fechar o pop-up ---------- */
function abre(dia){
  limpaCache(); S.ptDia=dia||null; S.ptAgora=null;
  if(!casa){
    if(!document.getElementById('pontoFonte')){ const l=document.createElement('link'); l.id='pontoFonte'; l.rel='stylesheet'; l.href='https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@500;600;700&display=swap'; document.head.appendChild(l); }
    casa=document.createElement('div'); casa.id='pontoPagina'; casa.setAttribute('role','dialog'); casa.setAttribute('aria-label','Conferência de ponto');
    const r=casa.attachShadow({mode:'open'});
    seguraDataHora(r, r); /* build 337: hora digitada vale ao sair do campo */
    r.innerHTML=`<style>${window.PONTO_CSS}${window.soVer()?'#ptAbrir,#ptNomes,[data-ptcor],[data-ptvolta],[data-lk]{display:none!important}':''}</style><div class="janela"><header><div class="hwrap"><div class="brand"><img class="logo" src="logo.png" alt=""><b>${esc(nomeLoja())}</b></div><button class="volta" id="ptVolta">✕ Fechar</button></div></header><main id="app"></main></div><div id="modalRoot"></div>`;
    /* clicar fora da janela fecha (só se o clique também começou fora: selecionar um texto e soltar fora não conta) */
    let fora=false; casa.addEventListener('mousedown', e=>{ fora=e.composedPath()[0]===casa; }); casa.addEventListener('click', e=>{ if(fora && e.composedPath()[0]===casa) fecha(); });
    r.addEventListener('click', ordenaTabela);
    r.addEventListener('click', e=>{ const b=e.target.closest('[data-ptmodo]'); if(b){ S.ptModo=b.dataset.ptmodo; renderPonto($('#app')); } });
    document.body.appendChild(casa); document.documentElement.style.overflow='hidden';
    $('#ptVolta').onclick=fecha;
  } else closeModal();
  renderPonto($('#app'));
}
function fecha(){ if(!casa) return; casa.remove(); casa=null; limpaCache(); S.ptBusca=''; document.documentElement.style.overflow=''; }
/* Esc fecha primeiro o balão, depois o pop-up */
document.addEventListener('keydown', ev=>{ if(ev.key!=='Escape' || !casa || document.querySelector('.ask-overlay,#afdNomesOv')) return; if($('#modalRoot').firstChild) closeModal(); else fecha(); });

window.pontoPainel = { abre, fecha, aberto:()=>!!casa, estado:S, carregarPonto, conferirDia, preverEstouro };
})();
