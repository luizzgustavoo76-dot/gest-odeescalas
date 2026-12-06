/* build 251: PDV no dia (cobre folga de PDV marcado), troca de PDV à mão só no dia, imprimir o dia, revezar com 1º turno antes de abrir PDV não marcado */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* 6 operadoras: 1º turno (0,1,2) PDVs 1,2,3 marcados; 2º turno (3,4,5) só PDVs 4,5 marcados → a 6ª fica sem PDV do próprio turno */
const r=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(6);setShiftCount(2);
 const w=week();w.employees.forEach((e,i)=>{e.station='caixa';e.shift=i<3?0:1;e.sundayWork=false;e.offDays=i===0?['sábado']:i===2?['segunda']:['quarta']});roster().forEach(r=>r.station='caixa');
 sector().pdvPlan={0:[1,2,3],1:[4,5]};assignPdvs(w,0,true);render();
 return {pdvs:w.employees.map(e=>e.pdv),plan:sector().pdvPlan}});
T('6ª operadora reveza num PDV do 1º turno (não abre PDV não marcado)',[1,2,3].includes(r.pdvs[5]),JSON.stringify(r.pdvs));
await A.click('.ds-dia[data-dia=sábado]');await A.waitForTimeout(150);
const sab=await A.evaluate(()=>{const p=pessoasDoDia(0,'sábado');const x=p.trab.find(t=>t.e===week().employees[5]);return {pdv:x.pdv,nota:x.nota||''}});
T('sábado: ela usa o PDV livre da colega de folga',sab.pdv===week0pdv0(),JSON.stringify(sab));
function week0pdv0(){return r.pdvs[0]}
const seg=await A.evaluate(()=>{const p=pessoasDoDia(0,'segunda');const x=p.trab.find(t=>t.e===week().employees[5]);return {pdv:x.pdv,nota:x.nota||''}});
T('segunda: quem divide PDV vai para o PDV livre da colega de folga, com nota',seg.pdv===r.pdvs[2]&&/no lugar de/.test(seg.nota),JSON.stringify(seg));
// troca à mão só no dia
const id=await A.evaluate(()=>String(week().employees[3].id));
await A.selectOption(`#diaModal [data-ds-pdv="${id}"]`,'5');await A.waitForTimeout(200);
const m=await A.evaluate(()=>{const w=week();const p=pessoasDoDia(0,'sábado');return {dia:(w.pdvDia||{})['sábado'],semana:w.employees[3].pdv,nota:document.querySelector('#diaModal').textContent,x:p.trab.map(t=>t.e.name+':'+t.pdv+':'+(t.nota||''))}});
T('troca à mão gravada só no sábado',m.dia&&m.dia[id]===5,JSON.stringify(m.dia));
T('PDV da semana não mudou',m.semana===r.pdvs[3]);
T('quem estava no PDV escolhido vai para outro livre (sem repetir PDV no mesmo horário)',await A.evaluate(()=>{const p=pessoasDoDia(0,'sábado');const t=p.trab.filter(x=>x.e.station==='caixa');return t.every(x=>!t.some(o=>o!==x&&o.pdv===x.pdv&&o.ini<x.fim&&x.ini<o.fim))}),JSON.stringify(m.x));
T('segunda continua com o PDV da semana',await A.evaluate(()=>{const p=pessoasDoDia(0,'segunda');return p.trab.find(t=>t.e===week().employees[3]).pdv===week().employees[3].pdv}));
await A.selectOption(`#diaModal [data-ds-pdv="${id}"]`,'');await A.waitForTimeout(200);
T('Automático apaga a troca',await A.evaluate(()=>!week().pdvDia));
// imprimir
let printed=false;await A.exposeFunction('__p',()=>{printed=true});
await A.evaluate(()=>{const o=HTMLIFrameElement.prototype;const desc=Object.getOwnPropertyDescriptor(o,'contentWindow');Object.defineProperty(o,'contentWindow',{get(){const w=desc.get.call(this);try{w.print=()=>window.__p()}catch(_){}return w}})});
await A.click('#diaModal [data-ds-print]');await A.waitForTimeout(900);
T('Imprimir o dia abre a impressão',printed);
T('folha do dia tem o título e as pessoas',await A.evaluate(()=>{const f=[...document.querySelectorAll('iframe')].pop();const t=f&&f.contentDocument.body.textContent;return /Escala do dia · Sábado, 12\/12\/26/.test(t)&&/De folga/.test(t)}));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
