/* Build 258: botões de impressão nos quadros — Imprimir cobertura (com PDVs), Folhas por dia, Imprimir folgas; só o setor selecionado.
   O "Baixar para imprimir" do topo continua igual (baixa direto, sem janela de escolha). */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st;e.name='Pessoa '+(k+1);roster()[k].name=e.name;e.sundayWork=(k+wi)%2===0;e.offDays=[];e.folgaFixa=[];e.shift=k%3;e.pdv=k<8?k+1:0})});
 sector().weeks.forEach((w,wi)=>{state.selectedWeek=wi;balanceOffs(w,true)});state.selectedWeek=0;render()});
const imp=async(sel)=>{await A.evaluate(()=>{window.__ultimaImpressao=''});await A.click('#impAbre');await A.click(sel);await A.waitForTimeout(700);return A.evaluate(()=>window.__ultimaImpressao)};
T('Baixar para imprimir continua sem janela de escolha',await A.evaluate(()=>{document.getElementById('printFileButton');return !document.getElementById('printMenu')}));
T('cobertura e folhas por dia no menu Imprimir',await A.evaluate(()=>!!document.querySelector('#impMenu [data-imprime="cob"]')&&!!document.querySelector('#impMenu [data-imprime="dias"]')));
T('folgas no menu Imprimir',await A.evaluate(()=>!!document.querySelector('[data-imprime="folgas"]')));
let h=await imp('#impMenu [data-imprime="cob"]');
T('Imprimir cobertura: quadro com PDVs, sem botões + e −',/Cobertura por horário/.test(h)&&/class="cov-pdv"/.test(h)&&!/oa-b/.test(h));
T('só o setor selecionado',/Frente de Caixa/.test(h)&&!/Padaria|Açougue/.test(h));
h=await imp('#impMenu [data-imprime="dias"]');
T('Folhas por dia: 7 folhas',(h.match(/class="xf pg-dia[^"]*"/g)||[]).length===7);
T('folha do dia mostra quem está de folga e o PDV',/De folga \(\d+\)/.test(h)&&/Operadora Caixa · PDV \d/.test(h));
h=await imp('[data-imprime="folgas"]');
T('Imprimir folgas: folha com quem folga em cada dia',/Folgas da semana/.test(h)&&/xf-folgas/.test(h)&&/Seg 07\/12/.test(h));
const P=await ctx.newPage();await P.setContent(await A.evaluate(()=>{const h=window.__ultimaImpressao;return h}));
await P.pdf({path:'/tmp/folgas.pdf',preferCSSPageSize:true,printBackground:true});
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
