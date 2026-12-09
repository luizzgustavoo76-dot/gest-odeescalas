/* build 262: "Folhas por dia" = 1 página por dia; cobertura e folgas = 1 página cada, mesmo com muita gente/intervalo de 15 min */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
const paginas=(buf)=>(buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1300,height:900}});const A=await ctx.newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(40);setShiftCount(3);
 week().employees.forEach((e,k)=>{e.name='Colaboradora Nome Comprido '+k;e.offDays=[]});try{localStorage.setItem('bd_board_passo','15')}catch(_){}
 window.print=()=>{};HTMLIFrameElement.prototype.__p=1;render()});
const pdfDe=async(html)=>{const P=await ctx.newPage();await P.setContent(html);await P.waitForTimeout(300);await P.emulateMedia({media:'print'});await P.evaluate(()=>window.__encaixa&&window.__encaixa());const buf=await P.pdf({preferCSSPageSize:true});await P.close();return buf};
for(const [k,esp] of [['dias',7],['cob',1],['folgas',1]]){
 await A.evaluate((k)=>imprimeFolhas({[k]:true}),k);await A.waitForTimeout(600);
 const html=await A.evaluate(()=>window.__ultimaImpressao);const n=paginas(await pdfDe(html));
 T(k+': '+esp+' página(s)',n===esp,'deu '+n);}
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
