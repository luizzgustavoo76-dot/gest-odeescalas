/* build 337: link da equipe, tela Hoje e visão geral com nomes parecidos, feriado com escala própria e o ciclo de hoje quando a tela mostra outro */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const abre=async()=>{const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
 await A.clock.setFixedTime(new Date('2026-12-27T12:00:00-03:00'));
 await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'}]}));window.__user='u1';window.SEM_POPUP_RETORNO=1});
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
 await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
 await A.evaluate(()=>{state.baseMonday='2026-12-06';const D=['segunda','terça','quarta','quinta','sexta','sábado'];
  setActive(8);for(let k=1;k<4;k++){state.selectedWeek=k;setActive(8)}state.selectedWeek=0;roster().slice(0,8).forEach((r,i)=>{r.name='Pessoa '+'ABCDEFGH'[i];r.station=i<6?'caixa':'fiscal'});
  sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.sundayWork=(i+wi)%4===0;e.offDays=e.sundayWork?[D[(i+wi)%6]]:[D[(i+wi)%6],D[(i+wi+2)%6]].slice(0,2);e.shift=i%w.shifts.length}));render();
  window.__ve=()=>JSON.stringify(sector().weeks.map((w,wi)=>w.employees.map(e=>[e.name,w.shifts[e.shift].start,[...e.offDays].sort(),!!e.sundayWork,e.pdv,e.station,foraSemana(e,wi)])))});
 await A.waitForTimeout(700);return A};
const ok=(A,s)=>A.click('.ask-overlay:last-of-type '+s).then(()=>A.waitForTimeout(150));
{const A=await abre(); /* relógio: 27/12/2026, ciclo de 06/12 */
 await A.evaluate(()=>{const r=roster();r[0].name='Maria Aparecida Souza';r[1].name='Maria Aparecida Lima';
  state.settings.feriados={'2026-12-29':{tipo:'especial',nome:'Aniversário',abre:'08:00',fecha:'14:00'}};
  sector().feriadoEscala={'2026-12-29':{modo:'livre',turnos:[{nome:'Turno 1',ini:'08:00',fim:'14:00',alm:''}],pessoas:{'Pessoa D':0},ok:true}};render()});
 const s1=await A.evaluate(()=>snapshotPublico('frente-caixa'));
 const nomes=JSON.stringify(s1.semanas);
 T('duas pessoas com os mesmos dois primeiros nomes saem diferentes',/Maria Aparecida Souza/.test(nomes)&&/Maria Aparecida Lima/.test(nomes));
 const fer=s1.semanas[3].dias.find(d=>d.iso==='2026-12-29');
 T('feriado com escala própria: o link mostra quem trabalha e o horário',fer.trab.length===1&&fer.trab[0].n==='Pessoa D'&&fer.trab[0].i==='08:00'&&fer.trab[0].f==='14:00'&&fer.folga.length===7,JSON.stringify(fer).slice(0,200));
 const antes=JSON.stringify(s1.semanas);
 const s2=await A.evaluate(()=>{avancaCiclo();const a=JSON.stringify([state.sectors,state.baseMonday]);const r=snapshotPublico('frente-caixa');return{r,igual:a===JSON.stringify([state.sectors,state.baseMonday])}});
 T('com janeiro na tela, o link continua com o ciclo de hoje e traz o novo',s2.r.semanas.length===8&&JSON.stringify(s2.r.semanas.slice(0,4).map(w=>w.dias.map(d=>d.trab.map(t=>[t.n,t.i,t.f]))))===JSON.stringify(JSON.parse(antes).map(w=>w.dias.map(d=>d.trab.map(t=>[t.n,t.i,t.f]))))&&s2.r.semanas[4].dias[0].iso==='2027-01-03'&&s2.r.semanas[4].n===1);
 T('montar o link não muda a escala',s2.igual);
 /* tela Hoje com janeiro aberto mostra o dia de hoje do ciclo guardado */
 const h=await A.evaluate(()=>{const a=JSON.stringify([state.sectors,state.baseMonday,state.selectedWeek]);abreHoje();const o=document.getElementById('hojeOv');const t=o.innerText;const n=o.querySelectorAll('[data-hj-abre]').length;o.remove();return{t,n,igual:a===JSON.stringify([state.sectors,state.baseMonday,state.selectedWeek])}});
 T('tela Hoje mostra o ciclo de hoje, só para consulta',/trabalhando/i.test(h.t)&&/só para consulta/.test(h.t)&&/Semana 4 do ciclo/.test(h.t)&&h.n===0&&h.igual,h.t.slice(0,200));
 /* visão geral: trocar a semana nela não troca a semana da tela atrás */
 await A.evaluate(()=>visaoGeral.abre());await A.click('[data-vg-sem="2"]');const vg=await A.evaluate(()=>document.querySelector('#vgOv .period-tab.active').dataset.vgSem);await A.click('#vgFecha');
 T('fechar Todos os setores deixa a mesma semana na tela',vg==='2'&&await A.evaluate(()=>state.selectedWeek===0));
 T('sem erro de script',!A.errs.length,A.errs.join('; '))}
await b.close()})().catch(e=>{console.log('FALHA '+e.message);process.exit(1)});
