const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-01T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// Açougue e Frios: 8 no açougue (mínimo 3 no domingo), 4 no frios (mínimo 2)
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='acougue-frios';state.baseMonday='2026-12-06';setActive(12);replicate('team');const s=sector();s.sundayPostMin={acougue:3,frios:2};
 const st=[...Array(8).fill('acougue'),...Array(4).fill('frios')];s.weeks.forEach(w=>w.employees.forEach((e,k)=>{e.station=st[k];roster()[k].station=st[k];e.sundayWork=false;e.offDays=['quarta']}));
 const w=s.weeks[0];[0,1,2,8,9].forEach(k=>{w.employees[k].sundayWork=true;w.employees[k].offDays=['segunda','terça']});state.selectedWeek=0;render()});
// Colaboradora 4 (açougue, folga domingo nesta semana): marca Folga fixa e responde "domingo também"
await A.evaluate(()=>{const cb=[...document.querySelectorAll('[data-field="folgaFixa"]')].find(x=>+x.dataset.employee===3);cb.checked=true;cb.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(300);
const perg=await A.evaluate(()=>document.querySelector('.ask-box p')?document.querySelector('.ask-box p').textContent:'');
T('pergunta se o domingo também fica fixo',/O domingo também fica fixo como folga/.test(perg),perg.slice(0,100));
await A.click('.ask-escolha [data-e="sim"]');await A.waitForTimeout(300);
const r=await A.evaluate(()=>({ff:roster()[3].folgaFixa,chip:document.querySelector('#scheduleTable tr .off-chip.dom.travada')?.textContent||''}));
T('folga fixa guarda o domingo',JSON.stringify(r.ff).includes('domingo'),JSON.stringify(r.ff));
T('o domingo aparece como "folga fixa" travado',/folga fixa/.test(r.chip),r.chip);
// tentar colocar no domingo da semana 2
const add=await A.evaluate(()=>{state.selectedWeek=1;render();let m='';const t0=window.toast;window.toast=x=>m=x;addSundayWorker(3);window.toast=t0;return {m,dom:sector().weeks[1].employees[3].sundayWork}});
T('não deixa escalar no domingo (avisa o motivo)',!add.dom&&/folga fixa/.test(add.m),add.m);
const pa=await A.evaluate(()=>{state.selectedWeek=1;render();return {opts:[...document.querySelectorAll('#addSunSel option')].map(o=>o.textContent).join('|'),nota:(document.querySelector('.dom-fixos')||{}).textContent||''}});
T('no painel de adicionar ao domingo ela não aparece',!/Colaboradora 4/.test(pa.opts),pa.opts);
T('embaixo aparece que o domingo dela é folga fixa',/Domingo é folga fixa.*Colaboradora 4/.test(pa.nota),pa.nota);
// Gerar: ninguém coloca ela em domingo nenhum, e o mínimo do açougue continua com outras
await A.evaluate(()=>{state.selectedWeek=0;render()});await A.click('.tab[data-tab="gen"]');await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(1500)}
const g=await A.evaluate(()=>({c4:sector().weeks.map(w=>w.employees[3].sundayWork),ac:sector().weeks.map(w=>w.employees.filter(e=>e.station==='acougue'&&e.sundayWork).length)}));
T('depois de Gerar, ela não trabalha em nenhum domingo',g.c4.every(x=>!x),JSON.stringify(g.c4));
T('o açougue continua com 3 no domingo (outras pessoas)',g.ac.every(n=>n>=3),JSON.stringify(g.ac));
// folga fixa só de dia de semana: domingo continua livre (não aparece travado)
await A.evaluate(()=>{const cb=[...document.querySelectorAll('[data-field="folgaFixa"]')].find(x=>+x.dataset.employee===5);cb.checked=true;cb.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(300);
if(await A.$('.ask-escolha [data-e="nao"]')){await A.click('.ask-escolha [data-e="nao"]');await A.waitForTimeout(300)}
T('folga fixa sem domingo não trava o domingo',await A.evaluate(()=>!JSON.stringify(roster()[5].folgaFixa||[]).includes('domingo')&&sundayEligible(5)!=='tem o domingo como folga fixa (não trabalha aos domingos)'));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
