/* build 304: no celular, aviso de arrastar na cobertura e relatório do mês com o nome da coluna em cada célula */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}state.selectedWeek=0;render()});
await A.waitForTimeout(500);
await A.evaluate(()=>window.poeParte&&poeParte(PARTES_CEL[2],true));await A.waitForTimeout(300); /* build 342: no celular a Cobertura começa fechada */
const d=await A.evaluate(()=>{const w=document.getElementById('coverageBoard').closest('.table-wrap'),p=w.previousElementSibling;return {dica:p&&p.classList.contains('rola-dica')&&!p.hidden&&p.offsetHeight>0,larga:w.classList.contains('rola-lado')}});
T('cobertura no celular mostra "arraste para o lado"',d.dica&&d.larga,JSON.stringify(d));
await A.evaluate(()=>{const w=document.getElementById('coverageBoard').closest('.table-wrap');w.scrollLeft=w.scrollWidth;w.dispatchEvent(new Event('scroll'))});await A.waitForTimeout(100);
T('chegando no fim, a sombra do lado some',await A.evaluate(()=>document.getElementById('coverageBoard').closest('.table-wrap').classList.contains('rola-fim')));
await A.click('#relMesBtn');await A.waitForTimeout(500);
T('relatório: cabeçalho vira botões de ordenar',await A.evaluate(()=>getComputedStyle(document.querySelector('.rel-tbl thead tr')).display==='flex'));
T('relatório: nada sai para fora da janela',await A.evaluate(()=>{const b=document.querySelector('#afdOv .afd-box');return b.scrollWidth<=b.clientWidth+2}));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
