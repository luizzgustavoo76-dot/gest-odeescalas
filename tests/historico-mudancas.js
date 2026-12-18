/* build 288: histórico mostra o que mudou, quando e quem; volta tudo ou só uma semana */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(4)}state.selectedWeek=0;render();save()});await A.waitForTimeout(1800);
const orig=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>e.offDays))));
await A.evaluate(()=>{sector().weeks.forEach(w=>w.employees.forEach(e=>e.offDays=['sábado']));render();save()});await A.waitForTimeout(1800);
const idV=await A.evaluate(()=>{const h=__db.escalas_historico.filter(x=>x.setor==='frente-caixa');return h[h.length-1].id});
await A.evaluate((id)=>{window.__rpc={historico_mudancas:()=>({data:[{id,versao_em:'2026-12-18T12:00:00Z',mudou_em:'2026-12-18T13:24:00Z',quem:'Daniela',mudancas:['Semana 1: folgas de 4 (A, B, C, D)','Semana 3: folgas de 4 (A, B, C, D)']},{id:id-1,versao_em:'2026-12-18T11:00:00Z',mudou_em:'2026-12-18T12:00:00Z',quem:'Luiz',mudancas:[]}],error:null})}},idV);
await A.click('#userMenuBtn');await A.click('#histBtn');await A.waitForTimeout(500);
const t=await A.evaluate(()=>document.getElementById('histLista').innerText);
T('mostra quando, quem e o que mudou',/Daniela/.test(t)&&/Semana 1: folgas de 4/.test(t),t);
T('versão sem mudança não aparece',!/Luiz/.test(t));
T('botões: voltar tudo e só a semana',await A.evaluate(()=>document.querySelectorAll('#histLista [data-volta]').length===3));
/* só a Semana 1 */
await A.click('#histLista [data-sem="1"]');await A.waitForTimeout(200);
await A.evaluate(()=>[...document.querySelectorAll('.ask-overlay')].pop().querySelector('[data-a="1"]').click());await A.waitForTimeout(600);
const dep=await A.evaluate(()=>sector().weeks.map(w=>w.employees.map(e=>e.offDays.join('/'))));
T('Semana 1 voltou como era',JSON.stringify(dep[0].map(x=>x.split('/')))===JSON.stringify(JSON.parse(orig)[0]),JSON.stringify(dep[0]));
T('Semana 3 continua como está agora',dep[2].every(x=>x==='sábado'),JSON.stringify(dep[2]));
/* semana travada: não volta */
await A.evaluate(()=>{sector().weeks[2].travada={em:'x'};render()});
await A.click('#userMenuBtn');await A.click('#histBtn');await A.waitForTimeout(500);
await A.click('#histLista [data-sem="3"]');await A.waitForTimeout(300);
T('semana travada: avisa e não muda',await A.evaluate(()=>sector().weeks[2].employees.every(e=>e.offDays.join()==='sábado'))&&!(await A.evaluate(()=>!!document.querySelector('.ask-overlay'))));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
