const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// semana 20 a 26/12/2026: Natal (sexta 25/12, loja fechada). Semana 13 a 19/12: sábado 19/12 feriado do Paraná (loja aberta)
const r=await A.evaluate(()=>{state.baseMonday='2026-12-13';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(10);week().model='5x2';week().employees.forEach((e,k)=>{e.sundayWork=k<4;e.offDays=[]})}
 const res={};
 state.selectedWeek=1;res.natal=diaFeriado('sexta')&&closedDay('sexta');balanceOffs(week(),false);
 res.semFolgaNoNatal=week().employees.every(e=>!e.offDays.includes('sexta'));
 res.duasFolgas=week().employees.every(e=>effOff(e).length===2);
 state.selectedWeek=0;res.parana=!diaFeriado('sábado')&&!!holiday(date('sábado'));balanceOffs(week(),false);
 res.parana=res.parana;
 // folga marcada no feriado não conta
 state.selectedWeek=1;const e=week().employees[0];e.offDays=['segunda','sexta'];render();
 res.contaUma=effOff(e).length;res.erro=issues().find(t=>/Feriado com a loja fechada não conta/.test(t))||'';
 res.lista=issues().join(' || ');const l=issues(),i=l.findIndex(t=>/Feriado com a loja fechada não conta/.test(t)),id='f'+Date.now();if(i<0)return res;FIXES[id]={k:l.fix[i].k,wi:1,text:l[i]};aplicaCorrecao(id);
 res.depois=JSON.stringify(week().employees[0].offDays);res.ok=effOff(week().employees[0]).length===2&&!week().employees[0].offDays.includes('sexta');
 return res});
T('Natal (25/12) é feriado com a loja fechada',r.natal);
T('ninguém recebe folga no feriado',r.semFolgaNoNatal);
T('todo mundo continua com 2 folgas em outros dias',r.duasFolgas);
T('19/12 (feriado comum, loja aberta) continua dia normal',r.parana);
T('folga marcada no feriado não conta (fica 1 de 2)',r.contaUma===1);
T('aparece o erro explicando',/Feriado com a loja fechada não conta/.test(r.erro),r.erro);
T('Corrigir recalcula a folga em outro dia',r.ok,r.depois);
// marcar folga no feriado pela tabela é bloqueado com aviso
await A.evaluate(()=>{state.selectedWeek=1;render()});
const cb=await A.$('#scheduleTable input[data-off="sexta"]');
if(cb){await cb.check({force:true}).catch(()=>{});await A.waitForTimeout(200);T('marcar folga no feriado avisa que não conta',/feriado/.test(await A.evaluate(()=>document.getElementById('toast').textContent)))}
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
