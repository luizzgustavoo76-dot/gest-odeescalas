const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();await A.clock.setFixedTime(new Date('2026-11-28T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// Recepção com 2 pessoas: A trabalha dom 1 e 4; B trabalha dom 2 e 3 (seguidos — o erro da Tatiane/Beatriz)
const monta=()=>A.evaluate(()=>{state.baseMonday='2026-11-29';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 const rec='recepcao';
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,k)=>{if(k>=10){e.station=rec;roster()[k].station=rec}else if(k>=8){e.station='fiscal';roster()[k].station='fiscal'}e.sundayWork=k<10?(k+wi)%2===0:(k===10?(wi===0||wi===3):(wi===1||wi===2));e.offDays=e.sundayWork?['segunda','terça']:['quarta']}));
 state.selectedWeek=0;render();return rec});
const dom=()=>A.evaluate(()=>sector().weeks.map(w=>[10,11].map(k=>w.employees[k].sundayWork?1:0).join('')).join(' '));
const seg=()=>A.evaluate(()=>compliance().filter(x=>/dois domingos seguidos|dias seguidos sem descanso/.test(x.text)).map(x=>x.text.slice(0,80)));
await monta();
T('situação de teste: colega do posto em 2 domingos seguidos',(await seg()).some(t=>/Colaboradora 12 está escalada em dois domingos seguidos/.test(t)),(await dom()));
// Corrigir pelo erro
await A.evaluate(()=>{const c=compliance().find(x=>/Colaboradora 12 está escalada em dois domingos seguidos/.test(x.text));const id='p'+Date.now();FIXES[id]={k:c.fix,wi:c.weeks[0],text:c.text};aplicaCorrecao(id)});
T('Corrigir troca as duas semanas (sim/não): A, B, A, B',(await dom())==='10 01 10 01',await dom());
T('sem domingos seguidos nem mais de 6 dias seguidos',(await seg()).length===0,(await seg()).join(' | '));
// Gerar também acerta
await monta();
await A.evaluate(()=>{document.querySelector('.tab[data-tab="gen"]').click()});await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(800)}
T('Gerar acerta o revezamento do posto pequeno',(await dom())==='10 01 10 01',await dom());
T('Gerar sem erros de domingo seguido',(await seg()).length===0,(await seg()).join(' | '));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
