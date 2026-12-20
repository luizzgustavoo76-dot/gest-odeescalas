// Build 308: períodos críticos (horários e mínimos) da Frente de Caixa editáveis na aba Regras, por conta e setor.
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.selectedSector='frente-caixa';render()});
const cards=()=>A.$$eval('#trafficAlerts .alert-card strong',l=>l.map(x=>x.textContent));
T('padrão igual ao de antes',JSON.stringify(await cards())===JSON.stringify(['Manhã · 08:00–10:00','Almoço · 12:00–15:00','Tarde · 15:00–18:00','Fechamento · 18:00–19:30']),JSON.stringify(await cards()));
await A.click('[data-ir-periodos]');await A.waitForTimeout(300);
T('botão abre a aba Regras',await A.evaluate(()=>document.querySelector('.tab-panel.active').dataset.panel==='rules'));
T('quadro aparece na Frente de Caixa',await A.isVisible('#periodosPanel [data-per="0"][data-per-f="de"]'));
await A.fill('#periodosPanel [data-per="2"][data-per-f="min"]','2');await A.press('#periodosPanel [data-per="2"][data-per-f="min"]','Enter');await A.waitForTimeout(200);
await A.fill('#periodosPanel [data-per="0"][data-per-f="de"]','07:30');await A.press('#periodosPanel [data-per="0"][data-per-f="de"]','Tab');await A.waitForTimeout(200);
const r=await A.evaluate(()=>state.settings.rules['frente-caixa'].periodos);
T('guarda mínimo e horário no setor',r[2].min===2&&r[0].de==='07:30'&&r[1].min===4,JSON.stringify(r));
T('alertas usam os valores novos',(await cards())[0]==='Manhã · 07:30–10:00'&&/mínimo de 2|Mínimo planejado: 2/.test(await A.textContent('#trafficAlerts .alert-card:nth-child(3)')));
// fim antes do início é recusado
await A.fill('#periodosPanel [data-per="1"][data-per-f="ate"]','11:00');await A.press('#periodosPanel [data-per="1"][data-per-f="ate"]','Tab');await A.waitForTimeout(200);
T('fim antes do início não grava',await A.evaluate(()=>periodosCriticos()[1][2]==='15:00'));
// mínimo 0 desliga o alerta
await A.fill('#periodosPanel [data-per="3"][data-per-f="min"]','0');await A.press('#periodosPanel [data-per="3"][data-per-f="min"]','Enter');await A.waitForTimeout(200);
T('mínimo 0 desliga a faixa',/Sem mínimo/.test(await A.textContent('#trafficAlerts .alert-card:nth-child(4)')));
// outro setor não tem o quadro e não herda
await A.evaluate(()=>{state.selectedSector=Object.keys(SECTORS).find(s=>s!=='frente-caixa');render()});
T('outro setor sem o quadro',(await A.innerHTML('#periodosPanel'))==='');
await A.evaluate(()=>{state.selectedSector='frente-caixa';render()});
await A.click('[data-per-padrao]');await A.waitForTimeout(200);
T('voltar ao padrão',await A.evaluate(()=>periodosPadrao()&&!state.settings.rules['frente-caixa'].periodos));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
