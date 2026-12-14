const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-03T07:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.evaluate(()=>window.TESTE_AUTO_OK=1);await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// caso da Maristela (Fabiano): 3º turno sai 20:44 no sábado 19/12 e o domingo 20/12 tem Turno 1 (07:40) e Turno 2 (08:30)
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.settings.sundayClose='13:00';state.settings.weekClose='20:30';state.settings.feriados={'2026-12-19':{tipo:'excluido'}};state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';const sec=sector();sec.domVarios=true;sec.abertura={dom:'07:40',sem:'07:40'};state.selectedWeek=0;setActive(8);replicate('team');
 sec.domTurnoPref={};sec.weeks.forEach(w=>{w.domTurnos=[{nome:'Turno 1',ini:'07:40',fim:'13:00',alm:''},{nome:'Turno 2',ini:'08:30',fim:'13:00',alm:''}];w.domModo='livre';delete w.domTurnoSel});
 sec.weeks.forEach(w=>{w.shifts=[{name:'1º turno',start:'07:40',lunchStart:'12:40',end:'18:04'},{name:'2º turno',start:'08:30',lunchStart:'12:00',end:'18:54'},{name:'3º turno',start:'10:20',lunchStart:'14:00',end:'20:44'}];w.autoSaida=false});
 sec.weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.shift=i===0?2:0;e.station=i<2?'fiscal':'caixa';e.fixo=i===0?2:undefined;e.offDays=wi===1?['terça']:['segunda','terça'];e.sundayWork=(wi===2&&i<4)||(wi===1&&i>=4)}));
 normalize();render();
 });
const quem=()=>A.evaluate(()=>interjornadaDomingo(2).map(c=>c.e.name));
T('aviso de descanso aparece para quem fecha no sábado',(await quem()).length===1,JSON.stringify(await quem()));
const sab0=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.shift,e.station,e.offDays,e.sundayWork]))));
// abre a caixinha de erros e clica no Corrigir do aviso de descanso
await A.evaluate(()=>{state.selectedWeek=0;render();document.getElementById('errChip').click()});await A.waitForTimeout(300);
const id=await A.evaluate(()=>{const it=[...document.querySelectorAll('.ep-item')].find(x=>/de descanso \(mínimo 11h/.test(x.textContent));const b=it&&it.querySelector('.fix-btn');return b&&b.dataset.fix});
T('na caixinha, o aviso tem botão Corrigir',!!id);
T('o botão sabe quem é a pessoa',await A.evaluate((id)=>Number.isInteger(FIXES[id].i),id),await A.evaluate((id)=>JSON.stringify(FIXES[id]),id));
await A.click('[data-fix="'+id+'"]');await A.waitForTimeout(500);
T('Corrigir da caixinha resolve',(await quem()).length===0,await A.evaluate(()=>document.getElementById('toast').textContent));
T('ela foi para o Turno 2 (08:30) só nesse domingo',await A.evaluate(()=>{const w=sector().weeks[2],e=w.employees[0];return turnoDomDe(e.name,w)===1&&sundayPlan(w,e).st===510&&!Object.keys(sector().domTurnoPref||{}).length}));
T('não mudou posto, turno da semana, folgas nem quem trabalha no domingo',sab0===await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.shift,e.station,e.offDays,e.sundayWork])))));
// botão antigo sem a pessoa: corrige todas desse domingo em vez de desistir
await A.evaluate(()=>{delete sector().weeks[2].domTurnoSel;render()});
T('sem a pessoa no botão, o Corrigir resolve todas do domingo',await A.evaluate(()=>corrigeInterjornada(2)&&!interjornadaDomingo(2).length));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
