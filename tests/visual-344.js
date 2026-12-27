/* build 344: letra cortada, campos alinhados e área de toque no celular */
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
const larg=s=>A.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent).map(e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width].map(Math.round)}),s);
await A.evaluate(()=>{state.selectedSector='frente-caixa';render();document.getElementById('toggleSettings').click();document.querySelector('.tab[data-tab="gen"]').click()});await A.waitForTimeout(200);
const mov=await larg('.mov-grid select');T('Movimento: o campo cabe "Muito alto"',mov.length===7&&mov.every(m=>m[2]>=86),mov.map(m=>m[2]).join());
T('Gerar: espaço entre o texto e o botão do ciclo',await A.evaluate(()=>{const b=document.getElementById('cicloAvancar');return b.getBoundingClientRect().top-b.previousElementSibling.getBoundingClientRect().bottom>=8}));
await A.evaluate(()=>document.querySelector('.tab[data-tab="shifts"]').click());await A.waitForTimeout(200);
const hs=await larg('.shifts-list .shift-card:first-child .time-grid input');T('Turnos: saída para almoço e retorno na mesma linha',hs.length===4&&hs[2][1]===hs[3][1],JSON.stringify(hs));
const reps=(await larg('#repTurnos .button')).map(r=>r[2]);T('Turnos: botões de levar com a mesma largura',reps.length>1&&new Set(reps).size===1,reps.join());
await A.click('#relMesBtn');await A.waitForTimeout(300);const fs2=await larg('.afd-filtros select');T('Relatório do mês: Mês e Setor alinhados',fs2.length===2&&fs2[0][0]===fs2[1][0]&&fs2[0][2]===fs2[1][2],JSON.stringify(fs2));await A.click('#afdFechar');
await A.click('#hojeBtn');await A.waitForTimeout(300);T('Hoje: botões com altura para o dedo',(await A.evaluate(()=>[...document.querySelectorAll('#hojeOv .hj-bts .button')].every(b=>b.offsetHeight>=36))));
T('Hoje: sem "aviso(s)" nem "ausente(s)"',await A.evaluate(()=>!/\(s\)/.test(document.getElementById('hojeOv').textContent)));
await A.evaluate(()=>document.getElementById('hojeOv').remove());
T('"?": toque um pouco fora do círculo ainda conta',await A.evaluate(()=>{const b=document.querySelector('.hero .ajuda-btn');b.scrollIntoView({block:'center'});const r=b.getBoundingClientRect();return document.elementFromPoint(r.left+r.width/2,r.bottom+6)===b}));
await A.setViewportSize({width:1366,height:800});await A.waitForTimeout(300);
T('topo: só o nome, sem cortar',await A.evaluate(()=>{const w=document.getElementById('userWho');return w.scrollWidth<=w.clientWidth+1&&!/administrador/.test(w.innerText)}));
await A.click('#userMenuBtn');const it=await A.evaluate(()=>[...document.querySelectorAll('.user-item')].filter(b=>b.offsetParent).map(b=>b.offsetHeight));
T('menu da conta: uma linha por item, todos iguais',Math.max(...it)-Math.min(...it)<=6,it.join());T('menu da conta: nome e nível inteiros',/administrador/.test(await A.textContent('#userMenuWho')));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
