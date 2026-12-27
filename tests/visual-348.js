/* build 348: explicações da Configuração da semana atrás do "?" */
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
await A.evaluate(()=>{state.selectedSector='frente-caixa';render();document.getElementById('toggleSettings').click()});
const aba=async t=>{await A.evaluate(t=>document.querySelector(`.tab[data-tab="${t}"]`).click(),t);await A.waitForTimeout(150)};
const vis=()=>A.evaluate(()=>[...document.querySelectorAll('.settings .dobra')].filter(e=>e.offsetParent).length);
const antes=await A.evaluate(()=>JSON.stringify([state.sectors,state.rules,state.gen]));
for(const [t,n] of [['team',1],['shifts',5],['rotation',2],['gen',3]]){await aba(t);const bs=await A.evaluate(()=>[...document.querySelectorAll('[data-dobra]')].filter(b=>b.offsetParent).map(b=>b.dataset.dobra));
 T(`aba ${t}: textos fechados e "?" à vista`,bs.length===n&&await vis()===0,bs.join());
 for(const k of bs)await A.click(`[data-dobra=${k}]`);
 T(`aba ${t}: cada "?" abre o seu texto`,await vis()>=n&&await A.evaluate(()=>[...document.querySelectorAll('[data-dobra]')].filter(b=>b.offsetParent).every(b=>b.getAttribute('aria-expanded')==='true')));
 await A.evaluate(()=>render());T(`aba ${t}: continua aberto depois de um desenho`,await vis()>=n&&await A.evaluate(()=>document.querySelectorAll('.settings label .ajuda-btn[data-dobra=pdv]').length===1));
 for(const k of bs)await A.click(`[data-dobra=${k}]`);T(`aba ${t}: fecha de novo`,await vis()===0)}
T('abrir e fechar explicação não muda nada na escala',antes===await A.evaluate(()=>JSON.stringify([state.sectors,state.rules,state.gen])));
await aba('gen');T('Gerar: o aviso do que é substituído continua à vista',await A.evaluate(()=>[...document.querySelectorAll('#genPanel .helper')].some(p=>p.offsetParent&&/^Substitui as folgas/.test(p.textContent))));
T('página não passa da largura do celular',await A.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
