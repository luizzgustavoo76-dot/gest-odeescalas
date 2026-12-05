const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(async()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(12);replicate('team');render();await alternaTrava(0,true);state.selectedWeek=1;render();document.querySelector('[data-tab="shifts"]').click()});
await A.waitForTimeout(1700);
const toast=()=>A.evaluate(()=>document.getElementById('toast').textContent);
const limpa=()=>A.evaluate(()=>{document.getElementById('toast').textContent=''});
// Semana 2 aberta: uma rotina automática tenta mexer na Semana 1 travada e você muda um turno da Semana 2
await limpa();
await A.evaluate(()=>{const w0=sector().weeks[0];w0.employees[0].shift=(w0.employees[0].shift+1)%w0.shifts.length;w0.shifts[0].start='06:00';
 const i=document.querySelector('[data-panel="shifts"] input[data-shift="0"][data-field="start"]');i.value='07:10';i.dispatchEvent(new Event('change',{bubbles:true}))});
await A.waitForTimeout(400);
T('mexendo no turno da Semana 2: não aparece aviso da Semana 1 travada',!/travada/.test(await toast()),await toast());
T('a Semana 1 travada continua igual (voltou sozinha)',await A.evaluate(()=>{const w0=sector().weeks[0],f=w0.travada.foto;return JSON.stringify(f.shifts)===JSON.stringify(w0.shifts)&&w0.employees[0].shift===f.emp[0].shift}));
T('o turno da Semana 2 mudou',await A.evaluate(()=>sector().weeks[1].shifts[0].start==='07:10'));
// Semana 1 aberta: o aviso continua aparecendo
await A.waitForTimeout(1600);await limpa();
await A.evaluate(()=>{state.selectedWeek=0;const w0=sector().weeks[0];w0.employees[0].shift=(w0.employees[0].shift+1)%w0.shifts.length;render()});await A.waitForTimeout(300);
T('com a Semana 1 aberta, o aviso aparece',/Semana 1 está travada/.test(await toast()),await toast());
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
