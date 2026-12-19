/* build 297: o 6x1 saiu do app. Semana que estava em 6x1 vira 5x2 sem recalcular as folgas: os alertas mostram quem ficou com folga faltando. */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T09:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
T('não há mais botão para escolher 6x1',await A.evaluate(()=>!document.querySelector('[data-model="6x1"]')&&!/6x1/.test(document.querySelector('.model-toggle').textContent)));
/* dado antigo: setor inteiro em 6x1, com 1 folga por semana para quem trabalha no domingo */
const antes=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='padaria';state.selectedWeek=0;setActive(6);
 sector().weeks.forEach((w,k)=>{w.model='6x1';w.employees.forEach((e,i)=>{e.sundayWork=(i+k)%2===0;e.offDays=e.sundayWork?['quarta']:[]})});
 const f=JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.sundayWork,e.offDays])));normalize();render();return f});
T('semanas em 6x1 viram 5x2',await A.evaluate(()=>sector().weeks.every(w=>w.model==='5x2')));
T('folgas e domingos não são recalculados',await A.evaluate((antes)=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.sundayWork,e.offDays])))===antes,antes));
T('os alertas mostram quem ficou com folga faltando',await A.evaluate(()=>issues().some(t=>/folga/.test(t))),await A.evaluate(()=>issues().join(' | ').slice(0,200)));
T('carga do 5x2 (8h24 por dia)',await A.evaluate(()=>workDuration(week().model,0)===504));
T('limite de dias seguidos é o da aba Regras',await A.evaluate(()=>maxSeguidos(0)===5&&maxSeguidos(3)===5));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
