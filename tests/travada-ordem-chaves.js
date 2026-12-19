/* build 295: semana travada com a foto vinda do banco (chaves em outra ordem) não pode dar o aviso "nada foi alterado" */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:800}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const r=await A.evaluate(async()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='horti-fruit';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(3)}state.selectedWeek=0;render();
 await alternaTrava(0,true);const w=sector().weeks[0];
 const inv=o=>Array.isArray(o)?o.map(inv):o&&typeof o==='object'?Object.keys(o).reverse().reduce((x,k)=>(x[k]=inv(o[k]),x),{}):o;
 w.travada.foto=inv(w.travada.foto);const t=document.getElementById('toast');t.hidden=true;t.textContent='';render();await new Promise(r=>setTimeout(r,200));return t.hidden?'':t.textContent});
T('sem aviso falso de semana travada',!/travada/.test(r),r);
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
