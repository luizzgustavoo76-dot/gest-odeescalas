const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// padaria com 8 pessoas nas 4 semanas; último turno sai 20:44 no sábado; domingo com 2 turnos: Manhã 07:40 (só 10h56 de descanso) e Tarde 08:00
const prep=()=>A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.settings.sundayClose='13:00';state.baseMonday='2026-12-06';state.selectedSector='padaria';sector().domVarios=true;state.selectedWeek=0;setActive(8);replicate('team');
 const sec=sector();delete sec.domTurnos;sec.domTurnoPref={};sec.weeks.forEach(w=>{w.domTurnos=[{nome:'Manhã',ini:'07:40',fim:'12:00',alm:''},{nome:'Tarde',ini:'08:00',fim:'13:00',alm:''}];delete w.domTurnoSel});
 sec.weeks.forEach(w=>{const s=w.shifts[w.shifts.length-1];s.start='10:20';s.lunchStart='14:00';s.lunchEnd='16:00';s.end='20:44';w.autoSaida=false});
 const n=sec.weeks[0].employees.length,ult=sec.weeks[0].shifts.length-1;
 /* semana 1: todo mundo no último turno, trabalha sábado; semana 2: as 3 primeiras no domingo */
 sec.weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.shift=ult;e.fixo=undefined;e.offDays=wi===0?['segunda','terça']:['quarta','quinta'];e.sundayWork=wi===1&&i<3}));render()});
await prep();
const quem=()=>A.evaluate(()=>interjornadaDomingo(1).map(c=>c.i));
const q0=await quem();
T('sem a troca: 3 pessoas com menos de 11h entre sábado e domingo',q0.length===3,JSON.stringify(q0));
const msg=await A.evaluate(()=>{state.selectedWeek=1;render();const t=issues().filter(x=>/de descanso \(mínimo 11h/.test(x));state.selectedWeek=0;render();return t});
T('o aviso já diz qual turno resolve',msg.length===3&&msg.every(x=>x.includes('passar para o turno "Tarde" do domingo (entra 08:00)')),msg[0]);
const sab0=await A.evaluate(()=>JSON.stringify(sector().weeks[0].employees.map(e=>[e.shift,e.offDays])));
// Corrigir (botão do erro): passa para o turno da Tarde só nesse domingo
const ok=await A.evaluate(()=>corrigeInterjornada(1,interjornadaDomingo(1)[0].i));
T('Corrigir resolve pelo turno do domingo',ok===true);
T('um clique acerta as 3 pessoas do domingo',(await quem()).length===0);
const st=await A.evaluate(()=>{const w=sector().weeks[1];return w.employees.slice(0,3).map(e=>[turnoDomDe(e.name,w),e.sundayWork,sundayPlan(w,e).st])});
T('as 3 foram para a Tarde (entrada 08:00), continuam no domingo',st.every(x=>x[0]===1&&x[1]===true&&x[2]===480),JSON.stringify(st));
T('sábado não mudou (turno e folgas)',sab0===await A.evaluate(()=>JSON.stringify(sector().weeks[0].employees.map(e=>[e.shift,e.offDays]))));
T('turno lembrado da pessoa não mudou (troca vale só nesse domingo)',await A.evaluate(()=>!Object.keys(sector().domTurnoPref||{}).length&&!sector().weeks[2].domTurnoSel));
await A.evaluate(()=>{state.selectedWeek=1;render()});
T('seletor do painel de domingo mostra Tarde',await A.evaluate(()=>{const s=document.querySelector('#sundaySchedule select.dom-turno');return !!s&&s.value==='1'}));
// escolha à mão vale mais
await A.evaluate(()=>{const n=sector().weeks[1].employees[0].name,s=document.querySelector('#sundaySchedule select.dom-turno[data-dom-turno="'+CSS.escape(n)+'"]');s.value='0';s.dispatchEvent(new Event('change',{bubbles:true}))});
T('mudar à mão para Manhã volta o erro dessa pessoa',(await quem()).includes(0));
// Corrigir todos (mesmo caminho do Gerar)
await A.evaluate(()=>{sector().domTurnoPref={};delete sector().weeks[1].domTurnoSel;corrigeTudo();render()});
T('"Corrigir todos" também resolve pelo turno',(await quem()).length===0);
// com descanso de sobra, não mexe
await prep();
await A.evaluate(()=>{sector().weeks[0].employees.forEach(e=>e.offDays=['segunda','sábado']);render()});
T('quem folgou no sábado fica no turno lembrado',await A.evaluate(()=>{ajustaTurnosDomDescanso(0);return !sector().weeks[1].domTurnoSel}));
// copiar e completar já fazem o cálculo
await prep();
await A.evaluate(()=>{state.selectedWeek=0;render()});
await A.evaluate(()=>{const ws=sector().weeks;ws[1].employees.forEach((e,i)=>e.sundayWork=i<3);state.selectedWeek=0;replicate('pdvs')});
T('Copiar acerta o turno do domingo das semanas seguintes',(await quem()).length===0,JSON.stringify(await quem()));
// sem vários turnos: nada muda, a correção antiga (trocar o domingo) continua
await prep();
await A.evaluate(()=>{sector().domVarios=false;render()});
T('sem vários turnos: o erro continua aparecendo',(await quem()).length===3);
T('sem vários turnos: não grava troca de turno',await A.evaluate(()=>ajustaTurnosDomDescanso(0)===0&&!sector().weeks[1].domTurnoSel));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
