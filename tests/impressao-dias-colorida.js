const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{setActive(12);const w=week();w.employees.forEach((e,i)=>{e.sundayWork=i<3;e.offDays=['sexta']});render()});
const h=await A.evaluate(()=>buildPrintHtml(false));
/* build 296: feriado comum não pode ficar igual ao dia normal (o contorno azul dos dias normais passava por cima do verde) */
{const P=await ctx.newPage();await P.setContent(h);
 const c=await P.evaluate(()=>{const mk=c=>{const x=document.createElement('span');x.className=c;document.body.appendChild(x);const s=getComputedStyle(x);return s.borderTopColor+'|'+s.backgroundColor};return {fer:mk('pc fer-ab'),dia:mk('pc')}});
 T('impressão: feriado comum com cor própria (contorno verde, fundo verde claro)',c.fer!==c.dia&&c.fer.startsWith('rgb(31, 138, 76)'),JSON.stringify(c));await P.close()}
const n=(re)=>(h.match(re)||[]).length;
T('folgas da semana em vermelho',n(/class="pc off"/g)>=9,String(n(/class="pc off"/g)));
T('domingo de folga em vermelho',n(/class="pc dom-off"/g)>=9);
T('domingo trabalhado em amarelo',n(/class="pc dom-work"/g)>=3);
T('página do domingo também mostra as folgas',n(/Folgas com data/g)===2);
T('sem erros de página',errs.length===0,errs.join(';'));
fs.writeFileSync('/tmp/print-teste.html',h);
await b.close()})();
