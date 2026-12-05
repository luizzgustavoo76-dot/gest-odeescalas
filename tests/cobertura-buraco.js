/* build 243: meia hora com menos gente que o resto do quadro (ex.: 1 operadora das 13:00 às 13:30) vira alerta vermelho */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const r=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(8);
 const w=week();w.almocoLivre=true;w.shifts.forEach(s=>{s.start='08:00';s.end='17:20';s.lunchStart='13:00';s.lunchEnd='14:00'});
 w.employees.forEach((e,k)=>{e.shift=k%w.shifts.length;e.offDays=['segunda']});
 /* quarta: todo mundo almoça 13:00–14:00 no mesmo turno, menos uma que almoça 12:00–13:00 → 13:00–13:30 com 1 só se as outras voltam 13:30 */
 w.shifts[0].lunchStart='12:00';w.shifts[0].lunchEnd='13:00';
 w.shifts.slice(1).forEach(s=>{s.lunchStart='12:30';s.lunchEnd='13:30'});
 render();const av=document.getElementById('covBuracos');return {vis:av&&!av.hidden,txt:av?av.textContent:'',n:document.querySelectorAll('#coverageBoardBody .cov-nota.baixa').length}});
T('trecho descoberto aparece em vermelho no quadro',r.n>0,String(r.n));
T('aviso vermelho embaixo do quadro com o dia e o horário',r.vis&&/(só \d|nenhuma) operadora/.test(r.txt),r.txt.slice(0,160));
const r2=await A.evaluate(()=>{const w=week();w.shifts.forEach(s=>{s.lunchStart='11:00';s.lunchEnd='12:00'});w.shifts[0].lunchStart='14:00';w.shifts[0].lunchEnd='15:00';render();const av=document.getElementById('covBuracos');return {vis:av&&!av.hidden,n:document.querySelectorAll('#coverageBoardBody .cov-nota.baixa').length,todas:document.querySelectorAll('#coverageBoardBody .cov-nota').length}});
T('sem trecho abaixo do mínimo do quadro, sem aviso',!r2.vis===(r2.n===0),JSON.stringify(r2));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
