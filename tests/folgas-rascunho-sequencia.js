const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-11-28T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// semana 2: 4 operadoras no mesmo turno; Colaboradora 1 vem trabalhando desde quarta da semana 1 e trabalha o domingo; a Colaboradora 2 folgou sábado
const r=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.settings.maxSeguidos=6;state.baseMonday='2026-11-29';setActive(12);replicate('team');const ws=sector().weeks;
 ws.forEach(w=>w.employees.forEach((e,k)=>{e.station=k<4?'caixa':'fiscal';e.shift=k<4?0:1;e.sundayWork=false;e.offDays=['quarta']}));
 ws[0].employees[0].offDays=['terça'];ws[0].employees[0].sundayWork=false; // trabalha qua-sáb (4 dias)
 ws[0].employees[1].offDays=['sábado'];
 const w=ws[1];w.employees[0].sundayWork=true;w.employees[0].offDays=['segunda','quinta'];w.employees[1].offDays=['segunda'];w.employees[2].offDays=['terça'];w.employees[3].offDays=['quarta'];
 ws[2].employees.forEach(e=>{e.sundayWork=false});
 state.selectedWeek=1;render();rascIniciar();const g=gruposFolga().find(x=>/Caixa · 1/.test(x.rot));const v=rascunho.g[g.g].v;
 v['segunda']--;v['sábado']++;const er=rascErros();let msg='';const t0=window.toast;window.toast=m=>msg=m;rascAplicar();window.toast=t0;
 return {er,msg,c1:w.employees[0].offDays,c2:w.employees[1].offDays,seq:compliance().filter(x=>/dias seguidos/.test(x.text)).map(x=>x.text.slice(0,80))}});
T('sem erro nas quantidades',r.er.length===0,r.er.join('|'));
T('aplicou',/Folgas aplicadas/.test(r.msg),r.msg);
T('quem vinha em sequência longa (Colaboradora 1) mantém a folga de segunda',r.c1.includes('segunda'),JSON.stringify(r.c1));
T('quem tinha mais dias livres (Colaboradora 2) é quem muda para sábado',r.c2.includes('sábado')&&!r.c2.includes('segunda'),JSON.stringify(r.c2));
T('nenhum erro de dias seguidos',r.seq.length===0,r.seq.join(' | '));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
