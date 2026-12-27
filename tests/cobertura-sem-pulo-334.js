/* build 334: + e − da Cobertura por horário e da Análise de folgas não fazem a tela pular (no computador e no celular) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium,devices}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
for(const modo of ['pc','celular']){
const A=await (await b.newContext(modo==='celular'?{...devices['iPhone 13']}:{viewport:{width:1366,height:768}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.evaluate(()=>window.TESTE_AUTO_OK=1);await A.waitForTimeout(600);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-11-08';setActive(12);week().employees.forEach((e,i)=>e.sundayWork=i<5);suggestOffFor(week());boardPosto='';modoAjuste=true;render()});
/* build 342: no celular essas duas partes começam fechadas */
await A.evaluate(()=>{poeParte(PARTES_CEL[2],true);poeParte(PARTES_CEL[4],true)});await A.waitForTimeout(200);
const pos=s=>A.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return [Math.round(r.top),Math.round(r.left)]},s);
const toca=async(s)=>{await A.hover(s);await A.waitForTimeout(80);const a=await pos(s);await A.click(s);await A.waitForTimeout(300);const c=await pos(s);return [c[0]-a[0],c[1]-a[1]]};
const ini=await A.evaluate(()=>[...document.querySelectorAll('#coverageBoardBody .oa-b[data-day="segunda"]')][6].dataset.ini);
const pulos=[];
for(const [d,dl] of [['segunda',-1],['sexta',1],['sexta',-1],['terça',-1],['terça',1],['sexta',1]])pulos.push(d+dl+':'+(await toca(`#coverageBoardBody .oa-b[data-day="${d}"][data-ini="${ini}"][data-dl="${dl}"]`)).join('/'));
T(modo+': + e − da cobertura não mexem a tela (até 2px)',pulos.every(p=>p.split(':')[1].split('/').every(n=>Math.abs(+n)<=2)),pulos.join(' '));
const temRasc=await A.evaluate(()=>!!document.getElementById('cobAplicar'));
if(temRasc){await A.hover('#cobDescartar');const t0=await pos('#coverageBoard');await A.click('#cobDescartar');await A.waitForTimeout(300);const t1=await pos('#coverageBoard');T(modo+': Descartar não mexe a tabela',Math.abs(t1[0]-t0[0])<=2,(t1[0]-t0[0])+'px')}
const g=await A.evaluate(()=>document.querySelector('#offAnalysis [data-oa="dia"][data-g^="pt:"]').dataset.g);
const pf=[];for(const [d,dl] of [['segunda',1],['quinta',-1],['terça',-1]])pf.push(d+dl+':'+(await toca(`#offAnalysis [data-oa="dia"][data-g="${g}"][data-day="${d}"][data-dl="${dl}"]`)).join('/'));
T(modo+': + e − da Análise de folgas não mexem a tela (até 2px)',pf.every(p=>p.split(':')[1].split('/').every(n=>Math.abs(+n)<=2)),pf.join(' '));
T(modo+': sem erros de página',errs.length===0,errs.join(';'));
}
await b.close()})();
