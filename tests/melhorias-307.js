/* build 307: erros iguais no topo e na CLT, um botão de desfazer com lista, "?" nas explicações, domingo vazio numa linha, login limpo */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:800}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(800);
T('login: topo do app escondido atrás da tela de entrada',await A.evaluate(()=>getComputedStyle(document.querySelector('.topbar')).visibility==='hidden'));
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}state.selectedWeek=0;render()});
await A.waitForTimeout(1500);
T('login: topo volta depois de entrar',await A.evaluate(()=>getComputedStyle(document.querySelector('.topbar')).visibility==='visible'));
// 1. erros
const e=await A.evaluate(()=>({chip:document.getElementById('errChip').className,total:issuesTotal(),tag:document.querySelector('#compliancePanel .tag').textContent,outros:(document.querySelector('.clt-outros')||{}).textContent||''}));
T('CLT diz "de lei" e avisa os erros de montagem que o topo mostra',/de lei/.test(e.tag)&&(e.total?/erro/.test(e.outros):!e.outros),JSON.stringify(e));
await A.evaluate(()=>document.querySelector('[data-clt-ver]')&&document.querySelector('[data-clt-ver]').click());await A.waitForTimeout(200);
T('"Ver os erros" abre a lista de erros',!e.total||await A.evaluate(()=>{const p=document.getElementById('errPanel');return !!p&&getComputedStyle(p).display!=='none'}));
await A.evaluate(()=>document.body.click());
// 2. desfazer
T('só um botão de desfazer visível no topo',await A.evaluate(()=>['undoBtn','undoMais'].every(id=>document.getElementById(id).offsetParent)&&!document.getElementById('redoBtn').offsetParent&&!document.getElementById('undoTopBtn').offsetParent));
await A.evaluate(()=>{week().employees[0].offDays=['terça'];render()});await A.waitForTimeout(1300);
await A.evaluate(()=>{week().employees[2].shift=1;render()});await A.waitForTimeout(1300);
await A.click('#undoMais');await A.waitForTimeout(200);
const m=await A.evaluate(()=>document.getElementById('undoMenu').innerText);
T('lista mostra o que cada passo mudou',/Frente de Caixa · Semana 1/.test(m)&&/Colaboradora 3|Carla/.test(m),m);
T('lista tem o desfazer em lote e o refazer',await A.evaluate(()=>!!document.querySelector('#undoMenu #undoTopBtn')&&!!document.querySelector('#undoMenu #redoBtn')));
const antes=await A.evaluate(()=>week().employees[2].shift);
await A.click('[data-undo-n="0"]');await A.waitForTimeout(300);
T('clicar no item desfaz aquele passo',await A.evaluate(()=>week().employees[2].shift)!==antes);
T('lista fecha depois de escolher',await A.evaluate(()=>document.getElementById('undoMenu').hidden));
// 5. ?
const aj=await A.evaluate(()=>{const p=document.getElementById('boardNote');const h=p.closest('.section-heading');return {esc:getComputedStyle(p).display==='none',btn:!!h.querySelector('.ajuda-btn')}});
T('explicação longa escondida, com "?" no título',aj.esc&&aj.btn,JSON.stringify(aj));
await A.evaluate(()=>document.getElementById('boardNote').closest('.section-heading').querySelector('.ajuda-btn').click());
T('"?" mostra a explicação',await A.evaluate(()=>getComputedStyle(document.getElementById('boardNote')).display!=='none'));
// 6
T('coluna "Saída máx." com dica no lugar de "Limite c/ extras (máx. 1h30)"',await A.evaluate(()=>{const th=document.querySelector('#scheduleTable [data-sort="hours"]').closest('th');return /Saída máx/.test(th.textContent)&&/1h30/.test(th.title)&&th.offsetHeight<60}));
// 7
T('domingo vazio: uma linha, sem tabela',await A.evaluate(()=>!!document.querySelector('#sundaySchedule .dom-vazio')&&!document.querySelector('#sundaySchedule > .table-wrap')));
// 10
T('sem "Configuração individual" e sem "Painel gerencial" na tela',await A.evaluate(()=>!/Configuração individual|PAINEL GERENCIAL/i.test(document.querySelector('main').innerText)));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
