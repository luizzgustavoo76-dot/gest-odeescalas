const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-01T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='acougue-frios';state.baseMonday='2026-12-06';setActive(12);replicate('team');const s=sector();s.sundayPostMin={acougue:3,frios:2};
 const st=[...Array(8).fill('acougue'),...Array(4).fill('frios')];s.weeks.forEach(w=>w.employees.forEach((e,k)=>{e.station=st[k];roster()[k].station=st[k];e.sundayWork=false;e.offDays=['quarta']}));
 const w=s.weeks[0];[0,1,2,8,9].forEach(k=>{w.employees[k].sundayWork=true;w.employees[k].offDays=['segunda','terça']});state.selectedWeek=0;render()});
// gera e depois trava a semana 2 com uma escala "diferente" escolhida à mão
await A.click('.tab[data-tab="gen"]');await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(1500)}
await A.evaluate(()=>{state.selectedWeek=1;render();const w=week();w.employees[5].offDays=['sábado'];w.employees[6].shift=1;render()});
T('botão de cadeado aparece',/Travar esta semana/.test(await A.innerText('#lockWeekBtn')));
await A.click('#lockWeekBtn');await A.waitForTimeout(200);
const foto=await A.evaluate(()=>JSON.stringify(fotoSemana(sector().weeks[1])));
T('botão mostra "Semana travada" e a aba tem 🔒 Travada',/Semana travada/.test(await A.innerText('#lockWeekBtn'))&&/Semana 2 🔒/.test(await A.innerText('#periodTabs'))&&/Travada/.test(await A.innerText('#periodTabs')));
const igual=()=>A.evaluate((f)=>JSON.stringify(fotoSemana(sector().weeks[1]))===f,foto);
// Gerar de novo
await A.evaluate(()=>{state.selectedWeek=0;render()});await A.click('.tab[data-tab="gen"]');await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(1500)}
T('Gerar não muda a semana travada',await igual());
// Completar a partir da semana 1
await A.evaluate(async()=>{state.selectedWeek=0;render();const p=completarSemanas();await new Promise(r=>setTimeout(r,300));const ok=document.querySelector('.ask-actions [data-a="1"]');if(ok)ok.click();await p});await A.waitForTimeout(800);
T('Completar não muda a semana travada',await igual());
// Copiar preenchimento
await A.evaluate(async()=>{state.selectedWeek=0;render();const p=replicate('all');await new Promise(r=>setTimeout(r,300));const ok=document.querySelector('.ask-actions [data-a="1"]');if(ok)ok.click();await p});await A.waitForTimeout(500);
T('Copiar preenchimento não muda a semana travada',await igual());
// Corrigir todos e rodízio
await A.evaluate(()=>{corrigirTodos();sector().postShifts={acougue:[4,4],frios:[2,2]};applyPostPlan(true);render()});
T('Corrigir todos e Aplicar rodízio não mudam a semana travada',await igual());
// edição à mão
await A.evaluate(()=>{state.selectedWeek=1;render()});
T('campos da escala ficam bloqueados na semana travada',await A.evaluate(()=>{const c=[...document.querySelectorAll('#scheduleTable select,#scheduleTable input')].filter(e=>e.dataset.field!=='name');return c.length>0&&c.every(e=>e.disabled)}));
await A.evaluate(()=>{const sel=document.querySelector('#scheduleTable select[data-field="shift"]');sel.disabled=false;sel.value=sel.value==='0'?'1':'0';sel.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(300);
T('edição à mão não muda (e avisa)',await igual());
await A.evaluate(()=>{state.selectedWeek=0;render()});
T('semana destravada: campos liberados',await A.evaluate(()=>[...document.querySelectorAll('#scheduleTable select')].some(e=>!e.disabled)));
await A.evaluate(()=>{state.selectedWeek=1;render()});
await A.click('#lockWeekBtn');await A.waitForTimeout(200);
T('destravar pede confirmação',!!(await A.$('.ask-escolha [data-e="destravar"]')));
await A.click('.ask-escolha [data-e="manter"]');await A.waitForTimeout(200);
T('"Manter travada" não destrava',await A.evaluate(()=>!!sector().weeks[1].travada));
// destravar libera
await A.click('#lockWeekBtn');await A.waitForTimeout(200);await A.click('.ask-escolha [data-e="destravar"]');await A.waitForTimeout(200);
await A.evaluate(()=>{week().employees[0].shift=week().employees[0].shift?0:1;render()});
T('depois de destravar, a semana pode mudar',!(await igual()));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
