const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(10);replicate('team');[0,1,2,3].forEach(k=>{state.selectedWeek=k;setShiftCount(2)});state.selectedWeek=0;
 const ps=postKeys(),F=ps.find(p=>p!=='caixa');
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station=i<6?'caixa':i<8?F:'caixa';e.shift=0;delete e.fixo}));
 sector().weeks[0].employees.forEach((e,i)=>roster()[i].station=e.station);
 setPorPosto(true);
 /* fiscal com horários próprios: 08:00 e 11:00 */
 sector().weeks.forEach((w,k)=>{const g=w.shifts.filter(s=>s.posto===F);g[0].start='08:00';g[0].lunchStart='12:00';g[1].start='11:00';g[1].lunchStart='15:00';g.forEach(s=>sync(s,w.model,k,w));sortShifts(w)});
 render()});
const F=await A.evaluate(()=>postKeys().find(p=>p!=='caixa'));
await A.click('[data-tab="rotation"]').catch(()=>{});
// painel de vagas por posto só mostra os turnos do próprio posto
const lin=await A.evaluate((F)=>[...document.querySelectorAll(`[data-ppost="${F}"]`)].map(i=>week().shifts[+i.dataset.pshift].posto),F);
T('vagas por posto: só os turnos do próprio posto',lin.length===2&&lin.every(p=>p===F),JSON.stringify(lin));
// 3 + 3 no caixa, 1 + 1 no fiscal
await A.evaluate((F)=>{const w=week();const gc=w.shifts.map((s,i)=>i).filter(i=>w.shifts[i].posto==='caixa'),gf=w.shifts.map((s,i)=>i).filter(i=>w.shifts[i].posto===F);setPostShift('caixa',gc[0],3);setPostShift('caixa',gc[1],3);setPostShift(F,gf[0],1);setPostShift(F,gf[1],1);render()},F);
T('vagas gravadas na ordem dos turnos do posto',await A.evaluate((F)=>JSON.stringify(week().postShifts.caixa)==='[3,3]'&&JSON.stringify(week().postShifts[F])==='[1,1]',F),await A.evaluate(()=>JSON.stringify(sector().postShifts)));
await A.evaluate(()=>applyPostPlan(false));await A.waitForTimeout(500);
const r=await A.evaluate((F)=>sector().weeks.map(w=>({ok:w.employees.every(e=>w.shifts[e.shift].posto===e.station),c:w.employees.filter(e=>e.station==='caixa').map(e=>w.shifts[e.shift].start),f:w.employees.filter(e=>e.station===F).map(e=>w.shifts[e.shift].start)})),F);
T('rodízio: todo mundo fica em turno do próprio posto, nas 4 semanas',r.every(x=>x.ok),JSON.stringify(r));
T('caixa (8 pessoas, vagas 3+3) dividido 4 e 4 em cada semana',r.every(x=>x.c.filter(h=>h===r[0].c.slice().sort()[0]).length===4),JSON.stringify(r.map(x=>x.c)));
T('fiscal: 1 às 08:00 e 1 às 11:00 em cada semana',r.every(x=>x.f.slice().sort().join()==='08:00,11:00'),JSON.stringify(r.map(x=>x.f)));
T('fiscal reveza de uma semana para a outra',r[0].f[0]!==r[1].f[0],JSON.stringify(r.map(x=>x.f)));
T('caixa reveza de uma semana para a outra',JSON.stringify(r[0].c)!==JSON.stringify(r[1].c),JSON.stringify(r.map(x=>x.c)));
// sem vagas escolhidas (automático cedo/tarde): continua cada um no seu posto
await A.evaluate(()=>{delete sector().postShifts;sector().weeks.forEach(w=>delete w.postShifts);applyPostPlan(false)});await A.waitForTimeout(300);
T('automático (cedo/tarde) também respeita o posto',await A.evaluate(()=>sector().weeks.every(w=>w.employees.every(e=>w.shifts[e.shift].posto===e.station))));
// ciclo novo / Gerar
await A.evaluate(async()=>{window.confirm=()=>true;try{await generateAll()}catch(e){}});await A.waitForTimeout(1200);
const ask=await A.$('.ask-actions [data-a="1"]');if(ask){await ask.click();await A.waitForTimeout(1200)}
T('Gerar respeita o posto',await A.evaluate(()=>sector().weeks.every(w=>w.employees.every(e=>w.shifts[e.shift].posto===e.station))));
// cobertura por hora do posto usa os turnos do posto
await A.evaluate((F)=>{boardPosto=F;render()},F);
const cov=await A.evaluate(()=>[...document.querySelectorAll('#coverageBoardBody tr')].map(t=>t.children[0].textContent+':'+t.children[2].textContent.trim().split(/\s/)[0]).slice(0,4));
T('Cobertura por hora do posto começa quando o fiscal entra (08:00)',/^0[67]:\d\d–\d\d:\d\d:0$/.test(cov[0])&&cov.some(x=>/^08:00/.test(x)&&!/:0$/.test(x)),JSON.stringify(cov));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
