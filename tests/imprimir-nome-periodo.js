const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900},acceptDownloads:true})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';setActive(8);replicate('team');state.selectedWeek=1;render();window.__issues=window.issues;})
const ok=await A.evaluate(()=>issues().length);
if(ok) await A.evaluate(()=>{window.issues=()=>[]});
const [d]=await Promise.all([A.waitForEvent('download'),A.evaluate(()=>printFile())]);
const n=d.suggestedFilename();
T('arquivo de impressão traz setor e período da semana',n==='escala-frente-caixa_13-12-2026-a-19-12-2026.html',n);
const html=fs.readFileSync(await d.path(),'utf8');
T('título do arquivo com o período',/<title>Escala Frente de Caixa · 13\/12\/2026 a 19\/12\/2026</.test(html),(html.match(/<title>[^<]*/)||[''])[0]);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
