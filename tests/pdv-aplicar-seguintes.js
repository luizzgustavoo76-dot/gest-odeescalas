/* build 254/255: PDVs de cada turno é da semana; "Aplicar nesta semana" e "Aplicar nesta e nas próximas semanas" (pula travada) */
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
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station='caixa';e.shift=i<3?0:1;e.pdv=9}));roster().forEach(r=>r.station='caixa');sector().weeks[1].pdvPlan={0:[1,2,3],1:[4,5,6]};sector().pdvRevez=1;
 window.__t=[];const o=toast;toast=(m,...a)=>{window.__t.push(m);return o(m,...a)};state.selectedWeek=2;render()});
await A.click('#lockWeekBtn');await A.waitForTimeout(200);
await A.evaluate(()=>{state.selectedWeek=1;render()});
const bts=await A.evaluate(()=>[...document.querySelectorAll('#applyPdvPlan,#applyPdvPlanSeg')].map(b=>b.textContent));
T('dois botões: só esta semana / esta e as próximas',bts.length===2&&/nesta semana/.test(bts[0])&&/próximas/.test(bts[1]),bts.join(' | '));
await A.evaluate(()=>document.getElementById('applyPdvPlan').click());await A.waitForTimeout(150);
let r=await A.evaluate(()=>({p:sector().weeks.map(w=>w.employees.map(e=>e.pdv).join(',')),pl:sector().weeks.map(w=>JSON.stringify(w.pdvPlan||{}))}));
T('Aplicar nesta semana: só a Semana 2',r.p[1]==='1,2,3,4,5,6'&&r.p[3]==='9,9,9,9,9,9',r.p.join(' / '));
await A.evaluate(()=>document.getElementById('applyPdvPlanSeg').click());await A.waitForTimeout(200);
r=await A.evaluate(()=>({p:sector().weeks.map(w=>w.employees.map(e=>e.pdv).join(',')),pl:sector().weeks.map(w=>JSON.stringify(w.pdvPlan||{})),t:window.__t.join(' || ')}));
T('Semana 1 (anterior) não muda',r.p[0]==='9,9,9,9,9,9'&&r.pl[0]==='{}',r.p[0]+' '+r.pl[0]);
T('Semana 3 travada não muda',r.p[2]==='9,9,9,9,9,9'&&r.pl[2]==='{}',r.p[2]+' '+r.pl[2]);
T('Semana 4 recebe os PDVs de cada turno e aplica',r.p[3]==='1,2,3,4,5,6'&&r.pl[3]===r.pl[1],r.p[3]+' '+r.pl[3]);
T('aviso diz o que aplicou e o que pulou',/Semanas 2 e 4/.test(r.t)&&/Semana 3 travada, não mudou/.test(r.t),r.t);
/* marcar um PDV mexe só no plano da semana aberta */
await A.evaluate(()=>{const w=sector().weeks[1];w.pdvPlan[1]=[4,5];render();const c=document.querySelector('[data-pdvshift="1"][value="7"]');c.click()});await A.waitForTimeout(150);
r=await A.evaluate(()=>sector().weeks.map(w=>JSON.stringify((w.pdvPlan||{})[1]||null)));
T('marcar PDV muda só a semana aberta',r[1]==='[4,5,7]'&&r[3]==='[4,5,6]',r.join(' / '));
/* plano antigo (do setor) vira o plano de cada semana */
r=await A.evaluate(()=>{const s=sector();s.weeks.forEach(w=>delete w.pdvPlan);s.pdvPlan={0:[1,2]};render();return {setor:!!s.pdvPlan,sem:s.weeks.map(w=>JSON.stringify(w.pdvPlan))}});
T('plano antigo do setor passa para todas as semanas',!r.setor&&r.sem.every(x=>x==='{"0":[1,2]}'),JSON.stringify(r));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
