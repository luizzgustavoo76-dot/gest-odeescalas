/* build 352: no celular, menos rolagem até os nomes */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
const nova=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await p.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await p.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));return p};
const A=await nova();await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1800);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());const h=document.getElementById('hojeOv');if(h)h.remove();state.baseMonday='2026-12-06';
 for(const [k,N] of [['frente-caixa',['Ana Lima','Bia Souza','Carla Reis','Dani Melo']],['loja-deposito',['Beto Sá','Caio Reis','Davi Luz','Enzo Dias','Fabio Rosa','Gil Paz']]]){state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}
  N.forEach((n,i)=>{roster()[i]=roster()[i]||{};roster()[i].name=n});sector().weeks.forEach(w=>w.employees.forEach((e,j)=>{e.name=N[j];e.offDays=j%2?['terça']:['quinta'];e.sundayWork=false;e.station=k==='frente-caixa'?'caixa':e.station}))}
 state.settings.feriados={'2026-12-19':{tipo:'especial',abre:'08:00',fecha:'18:00'}};state.selectedWeek=1;render()});
await A.evaluate(()=>{state.selectedSector='frente-caixa';const c=document.getElementById('contaNova');if(c)c.remove();render();window.scrollTo(0,0)});await A.waitForTimeout(200);
const r=s=>A.evaluate(s=>{const e=document.querySelector(s).getBoundingClientRect();return {t:e.top+scrollY,b:e.bottom+scrollY,h:e.height,l:e.left,d:e.right}},s);
const vis=s=>A.evaluate(s=>{const e=document.querySelector(s);return !!e&&e.checkVisibility()},s);
const y=(await r('#scheduleTable .employee-link')).t;T('o primeiro nome aparece antes de 1000px',y<1000,String(Math.round(y)));
const a=await r('#acharBtn'),st=await r('.hero .status');T('Achar pessoa e sincronização na mesma linha',st.t<a.b&&st.b>a.t&&a.h>=36&&st.l>=a.d,JSON.stringify([a,st]));
const ms=await A.evaluate(()=>[...document.querySelectorAll('.metrics .metric')].filter(m=>m.offsetParent).map(m=>Math.round(m.getBoundingClientRect().top)));T('os três números numa linha',ms.length===3&&new Set(ms).size===1,ms.join());
const tt=await r('#weekTitle'),lk=await r('#lockWeekBtn');T('Travar ao lado das datas',lk.l>=tt.d-1&&lk.t<tt.b&&lk.h>=36);
T('Resumo sem a legenda de cores',!(await vis('#coresLegenda')));
await A.evaluate(()=>document.querySelector('[data-mv=editar]').click());T('Editar com a legenda de cores',await vis('#coresLegenda'));await A.evaluate(()=>document.querySelector('[data-mv=resumo]').click());
await A.evaluate(()=>{week().travada=true;render()});T('semana travada: título sem repetir, botão diz Destravar',await A.evaluate(()=>!/travada/.test(document.getElementById('weekTitle').innerText)&&/destravar/i.test(document.getElementById('lockWeekBtn').innerText)));
T('página não passa da largura do celular',await A.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
await A.setViewportSize({width:1366,height:800});await A.waitForTimeout(300);
T('computador: textos inteiros como antes',await A.evaluate(()=>/🔒 travada/.test(document.getElementById('weekTitle').innerText)&&document.getElementById('lockWeekBtn').innerText==='🔒 Semana travada · destravar')&&await vis('#coresLegenda'));
await A.evaluate(()=>{week().travada=false;render()});T('computador: "Travar esta semana"',await A.evaluate(()=>document.getElementById('lockWeekBtn').innerText==='🔓 Travar esta semana'));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
