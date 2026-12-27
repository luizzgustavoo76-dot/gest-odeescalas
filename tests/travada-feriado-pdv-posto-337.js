/* build 337: semana travada também segura feriado, PDVs de domingo e posto; nome novo continua na escala do feriado */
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
{const A=await abre();
 const chg=(q,v,c)=>A.evaluate(([q,v,c])=>{const t=document.querySelector(q);if(c===null)t.value=v;else t.checked=c;t.dispatchEvent(new Event('change',{bubbles:true}))},[q,v,c]);
 const balao=()=>A.evaluate(()=>{const o=document.querySelector('.ask-overlay');const t=o?o.innerText:'';if(o)o.remove();return t});
 await A.evaluate(()=>{state.settings.feriados={'2026-12-08':{tipo:'especial',nome:'Teste',abre:'08:00',fecha:'14:00'}};
  sector().feriadoEscala={'2026-12-08':{modo:'livre',turnos:[{nome:'Turno 1',ini:'08:00',fim:'14:00',alm:''}],pessoas:{'Pessoa D':0},ok:true}};sector().pdvSunday=[1,2];render()});
 await chg('[data-field="name"][data-employee="3"]','Pessoa Dalva',null);
 T('mudar o nome não tira a pessoa da escala do feriado',await A.evaluate(()=>Object.keys(sector().feriadoEscala['2026-12-08'].pessoas).join()==='Pessoa Dalva'));
 /* posto com gente não sai de uso calado */
 const postos=()=>A.evaluate(()=>sector().weeks.map(w=>w.employees.map(e=>e.station).join()).join('|'));const p0=await postos();
 await chg('[data-rule-post="fiscal"]','',false);let m=await balao();
 T('tirar de uso posto com gente avisa e não muda ninguém',/Ainda há gente no posto/.test(m)&&await postos()===p0,m.slice(0,80));
 /* semana travada */
 await A.evaluate(()=>alternaTrava(0));
 const pdv=()=>A.evaluate(()=>[...pdvsDomingo().values()].join());const d0=await pdv();
 await chg('[data-pdvsunday]:checked','',false);m=await balao();
 T('PDVs de domingo: semana travada avisa e não muda',/Semana 1 está travada/.test(m)&&await pdv()===d0,d0);
 await A.evaluate(()=>{state.selectedWeek=1;render()});await chg('[data-pdvsunday]:checked','',false);
 const mudou=await A.evaluate(()=>sector().pdvSunday.length<2);await A.evaluate(()=>{state.selectedWeek=0;render()});
 T('mudar os PDVs de domingo noutra semana não muda a travada',mudou&&await pdv()===d0,await pdv());
 await A.click('#feriadoEscala [data-fer-abre]');m=await balao();
 T('escala do feriado em semana travada: avisa e não abre',/Semana 1 está travada/.test(m),m.slice(0,80));
 await A.evaluate(()=>{state.selectedSector='padaria';render()});
 await chg('[data-fer-tipo="2026-12-08"]','fechado',null);m=await balao();
 T('mudar o feriado de um dia travado em outro setor avisa',/Frente de Caixa · Semana 1/.test(m)&&await A.evaluate(()=>state.settings.feriados['2026-12-08'].tipo==='especial'&&document.querySelector('[data-fer-tipo="2026-12-08"]').value==='especial'),m.slice(0,120));
 await chg('[data-fer-tipo="2026-12-25"]','normal',null);
 T('feriado fora da semana travada continua mudando',await A.evaluate(()=>state.settings.feriados['2026-12-25'].tipo==='normal'));
 await A.evaluate(()=>{state.selectedSector='frente-caixa';render();excluiPosto('fiscal')});await A.waitForTimeout(100);m=await balao();
 T('excluir posto usado em semana travada: avisa e não muda',/Semana 1 está travada/.test(m)&&await postos()===p0,m.slice(0,80));
 T('sem erro de script',!A.errs.length,A.errs.join('; '))}
await b.close()})().catch(e=>{console.log('FALHA '+e.message);process.exit(1)});
