/* build 311: botão Imprimir na tela Hoje — só a tela Hoje sai no papel, sem botões */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-13';render()});
await A.click('#hojeBtn');await A.waitForTimeout(300);
T('tela Hoje tem botão Imprimir',await A.evaluate(()=>!!document.getElementById('hojeImprimir')));
/* no lugar do diálogo do navegador, olha como a página está no momento da impressão */
const r=await A.evaluate(()=>{let v=null;window.print=()=>{v={cls:document.body.classList.contains('imprimindo-hoje'),page:!!document.getElementById('hjPrintPage')}};document.getElementById('hojeImprimir').click();return v});
T('durante a impressão marca a página e põe A4 em pé',r&&r.cls&&r.page,JSON.stringify(r));
await A.waitForTimeout(700);
T('depois volta ao normal e a tela Hoje continua aberta',await A.evaluate(()=>!document.body.classList.contains('imprimindo-hoje')&&!document.getElementById('hjPrintPage')&&!!document.getElementById('hojeOv')));
await A.evaluate(()=>document.body.classList.add('imprimindo-hoje'));await A.emulateMedia({media:'print'});
const v=await A.evaluate(()=>{const vis=(q)=>[...document.querySelectorAll(q)].some(e=>e.offsetParent!==null||getComputedStyle(e).display!=='none'&&e.getClientRects().length);
 return {hoje:vis('#hojeOv .hj-set'),topo:vis('.topbar'),main:vis('main'),bts:vis('#hojeOv .hj-bts .button'),fechar:vis('#hojeFechar'),auto:vis('#hojeOv .hj-auto')}});
T('no papel aparece a lista do dia',v.hoje,JSON.stringify(v));
T('no papel não aparece o resto do app',!v.topo&&!v.main,JSON.stringify(v));
T('no papel não aparecem botões nem a opção de abrir sozinha',!v.bts&&!v.fechar&&!v.auto,JSON.stringify(v));
if(process.env.PRINT_PDF){await A.evaluate(()=>{const s=document.createElement('style');s.textContent='@page{size:A4 portrait;margin:9mm}';document.head.appendChild(s)});await A.pdf({path:process.env.PRINT_PDF,preferCSSPageSize:true,printBackground:true})}
await A.emulateMedia({media:'screen'});
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
