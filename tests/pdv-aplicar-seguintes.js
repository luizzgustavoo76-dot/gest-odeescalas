/* build 254: "Aplicar PDVs" vale da semana aberta em diante e não mexe em semana travada */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6);setShiftCount(2)}
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station='caixa';e.shift=i<3?0:1;e.pdv=9}));roster().forEach(r=>r.station='caixa');sector().pdvPlan={0:[1,2,3],1:[4,5,6]};sector().pdvRevez=1;
 window.__t=[];const o=toast;toast=(m,...a)=>{window.__t.push(m);return o(m,...a)};state.selectedWeek=2;render()});
await A.click('#lockWeekBtn');await A.waitForTimeout(200);
await A.evaluate(()=>{state.selectedWeek=1;render()});
const rot=await A.evaluate(()=>document.getElementById('applyPdvPlan').textContent);
T('botão diz "da Semana 2 em diante"',/Semana 2 em diante/.test(rot),rot);
await A.evaluate(()=>document.getElementById('applyPdvPlan').click());await A.waitForTimeout(200);
const r=await A.evaluate(()=>({p:sector().weeks.map(w=>w.employees.map(e=>e.pdv).join(',')),t:window.__t.join(' || ')}));
T('Semana 1 (anterior) não muda',r.p[0]==='9,9,9,9,9,9',r.p[0]);
T('Semana 2 aplicada',r.p[1]==='1,2,3,4,5,6',r.p[1]);
T('Semana 3 travada não muda',r.p[2]==='9,9,9,9,9,9',r.p[2]);
T('Semana 4 aplicada',r.p[3]==='1,2,3,4,5,6',r.p[3]);
T('aviso diz o que aplicou e o que pulou',/Semanas 2 e 4/.test(r.t)&&/Semana 3 travada/.test(r.t),r.t);
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
