const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';setActive(8);replicate('team');state.selectedWeek=0;render()});
await A.click('#lockWeekBtn');await A.waitForTimeout(200);
const foto=await A.evaluate(()=>JSON.stringify(fotoSemana(sector().weeks[0])));
// ◀ para um ciclo que nunca existiu: não deixa (antes trocava só a data e o ciclo era perdido ao avançar)
await A.click('#cicloPrev');await A.waitForTimeout(400);
T('◀ sem ciclo anterior guardado não muda nada',await A.evaluate(()=>state.baseMonday==='2026-12-06'&&!!sector().weeks[0].travada));
// avança: o ciclo 06/12 fica guardado com o cadeado; o novo nasce destravado
await A.evaluate(()=>{document.querySelector('[data-tab="gen"]').click();document.getElementById('cicloAvancar').click()});await A.waitForTimeout(300);
await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(800);
T('ciclo novo 03/01 nasce sem cadeado',await A.evaluate(()=>state.baseMonday==='2027-01-03'&&sector().weeks.every(w=>!w.travada)));
// volta e vai várias vezes
for(let k=0;k<2;k++){await A.click('#cicloPrev');await A.waitForTimeout(500);
 T('◀ volta ao 06/12 com a semana travada e igual ('+(k+1)+')',await A.evaluate((f)=>state.baseMonday==='2026-12-06'&&!!sector().weeks[0].travada&&JSON.stringify(fotoSemana(sector().weeks[0]))===f,foto));
 await A.click('#cicloNext');await A.waitForTimeout(500);
 T('▶ abre o 03/01 guardado sem perguntar ('+(k+1)+')',await A.evaluate(()=>state.baseMonday==='2027-01-03'&&!document.querySelector('[data-e="novo"]')));}
await A.click('#cicloPrev');await A.waitForTimeout(500);
T('no fim, a semana de 06/12 continua travada e sem mudança',await A.evaluate((f)=>!!sector().weeks[0].travada&&JSON.stringify(fotoSemana(sector().weeks[0]))===f,foto));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
