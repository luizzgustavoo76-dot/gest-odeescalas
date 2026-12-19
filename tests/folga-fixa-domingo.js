const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='padaria';state.selectedWeek=0;setActive(6);
 sector().weeks.forEach((w,k)=>{const e=w.employees[0];e.offDays=[];e.sundayWork=k===2});const e1=week().employees[1];e1.offDays=[];e1.sundayWork=true;render()});
const clica=(i)=>A.evaluate((i)=>{const c=document.querySelector('#scheduleTable input[data-field="folgaFixa"][data-employee="'+i+'"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))},i);
/* build 297: sem 6x1 ninguém fica com 0 folga na semana; quem não tem folga marcada recebe o aviso para marcar primeiro */
await clica(0);await A.waitForTimeout(300);
T('sem folga marcada na semana: pede para marcar primeiro (não fixa o domingo sozinho)',await A.evaluate(()=>/marque primeiro os dias de folga/.test(document.getElementById('toast').textContent)&&!roster()[0].folgaFixa));
// quem trabalha no domingo e não tem folga marcada continua recebendo o aviso
await clica(1);await A.waitForTimeout(300);
T('sem folga nenhuma na semana: aviso claro',await A.evaluate(()=>/marque primeiro os dias de folga/.test(document.getElementById('toast').textContent)&&!roster()[1].folgaFixa));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
