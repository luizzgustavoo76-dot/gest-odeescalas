const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();/* testes escritos para o dia 28/11/2026: data fixa para não depender de hoje */await A.clock.setFixedTime(new Date('2026-11-28T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.baseMonday=monday(new Date());render()}); // estes testes usam o ciclo da semana de hoje
const info=await A.evaluate(()=>{setActive(12);const w=week();w.employees.forEach(e=>{e.offDays=['sexta'];e.sundayWork=false;e.shift=0});
 roster()[0].name='Maria da Silva';roster()[1].name='Joana Souza';roster()[2].name='Ana Pereira';render();
 const st=w.shifts.map(s=>s.start);return {seg:iso(date('segunda',0)),ter:iso(date('terça',0)),dom:iso(date('domingo',0)),st}});
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=[];
const fmt=i=>{const [y,m,d]=i.split('-');return {y,m,d}};
const emp=(i,pis,nome)=>{const {y,m,d}=fmt(i);nsr++;L.push(String(nsr).padStart(9,'0')+'5'+d+m+y+'0800'+'I'+pis+pad(nome,52))};
const bat=(i,pis,hhmm)=>{const {y,m,d}=fmt(i);nsr++;L.push(String(nsr).padStart(9,'0')+'3'+d+m+y+hhmm+pis)};
emp(info.seg,'000000000001','MARIA DA SILVA');emp(info.seg,'000000000002','JOANA SOUZA');emp(info.seg,'000000000009','FULANA DE TAL');
const ini=info.st[1].replace(':','');
// Maria: segunda e terça no 3º turno, domingo trabalhado. Joana: só terça (folga segunda). Ana: não bateu nada (mas é só 2 pessoas de 3 -> folga ambas dias)
[info.seg,info.ter].forEach(d=>['1'].forEach(()=>[ini,'1200','1400','1900'].forEach(h=>bat(d,'000000000001',h))));
[ini,'1200','1400','1900'].forEach(h=>bat(info.ter,'000000000002',h));
bat(info.seg,'000000000009','0800');
['0800','1200'].forEach(h=>bat(info.dom,'000000000001',h));
fs.writeFileSync('/tmp/afd-imp.txt',L.join('\r\n')+'\r\n');
await A.evaluate(()=>{window.__conf=[];});
// aceita a confirmação
A.on('dialog',d=>d.accept());
await A.setInputFiles('#xlsxFile','/tmp/afd-imp.txt');await A.waitForSelector('#nmOk');await A.click('#nmOk');await A.waitForTimeout(500);
const ask=await A.evaluate(()=>document.querySelector('.ask-box p')?document.querySelector('.ask-box p').innerText:'');
T('pede confirmação com resumo',/Arquivo do ponto/.test(ask)&&/FULANA DE TAL/.test(ask),ask.slice(0,160));
await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(500);if(await A.$('.ask-actions'))await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(300);
const r=await A.evaluate(()=>{const w=week(),e=w.employees;return {m:e[0].shift,md:e[0].sundayWork,j:e[1].shift,jo:e[1].offDays,a:e[2].shift,hist:Object.keys(sector().ponto||{}).length,nomes:Object.keys((sector().ponto||{})[Object.keys(sector().ponto)[0]]||{})}});
T('Maria foi para o 2º turno',r.m===1,JSON.stringify(r));
T('Maria trabalhou domingo',r.md===true);
T('Joana folgou segunda',r.jo.includes('segunda'),JSON.stringify(r.jo));
T('Ana (sem batida) não mudou de turno',r.a===0);
T('histórico guardado',r.hist===3,String(r.hist));
T('fulana fora da equipe não entra no histórico',!r.nomes.includes('FULANA DE TAL'));


const tabs=()=>A.evaluate(()=>[...document.querySelectorAll('.period-tab')].map(b=>b.textContent.replace(/\s+/g,' ').trim()));
let t=await tabs();
T('abas: semana 1 Realizada, demais Planejada',/Realizada/.test(t[0])&&/Planejada/.test(t[1]),JSON.stringify(t));
T('navegação mostra o ciclo',await A.evaluate(()=>/Ciclo 22\/11\/26 a 19\/12\/26/.test(document.getElementById('cicloNavTxt').textContent)));
await A.click('#cicloPrev');await A.waitForTimeout(400);
t=await tabs();
T('◀ volta um ciclo (25/10) e as semanas passadas sem ponto são marcadas',await A.evaluate(()=>state.baseMonday==='2026-10-25')&&t.every(x=>/Passada · sem ponto/.test(x)),JSON.stringify(t));
// avançar com semanas passadas sem ponto avisa
await A.evaluate(()=>{document.querySelector('[data-tab="gen"]').click()});
await A.evaluate(()=>{document.getElementById('cicloAvancar').click()});await A.waitForTimeout(300);
const msg=await A.evaluate(()=>document.querySelector('.ask-box p')?document.querySelector('.ask-box p').innerText:'');
T('avançar ciclo avisa das semanas sem ponto',/Atenção/.test(msg)&&/sem ponto|não têm ponto/.test(msg),msg.slice(0,120));
await A.click('.ask-actions [data-a="0"]');await A.waitForTimeout(200);
await A.click('#cicloNext');await A.waitForTimeout(400);
t=await tabs();
T('▶ volta ao ciclo 22/11 com a semana realizada',await A.evaluate(()=>state.baseMonday==='2026-11-22')&&/Realizada/.test(t[0]),JSON.stringify(t));
// o rodízio do ciclo novo usa o domingo REAL (ponto): Maria trabalhou 22/11 (última semana do ciclo 01/11) e não repete em 29/11
await A.evaluate((v)=>{const i=document.getElementById('weekStart');i.value=v;i.dispatchEvent(new Event('change',{bubbles:true}))},'2026-11-01');await A.waitForTimeout(400);
await A.evaluate(()=>{for(let k=1;k<4;k++){state.selectedWeek=k;setActive(12)}state.selectedWeek=0;const ws=sector().weeks;ws.forEach(w=>w.employees.forEach(e=>{e.sundayWork=false}));ws[0].employees[5].sundayWork=true;ws[1].employees[6].sundayWork=true;ws[2].employees[7].sundayWork=true;ws[3].employees[8].sundayWork=true;render()});
await A.evaluate(()=>{document.querySelector('[data-tab="gen"]').click();document.getElementById('cicloAvancar').click()});await A.waitForTimeout(300);
await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(600);
const rr=await A.evaluate(()=>({base:state.baseMonday,maria:sector().weeks[0].employees[0].sundayWork,n:sector().weeks[0].employees.filter(e=>e.sundayWork).length}));
T('ciclo novo: quem trabalhou o domingo anterior (ponto) não repete',rr.base==='2026-11-29'&&rr.maria===false&&rr.n>=1,JSON.stringify(rr));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
