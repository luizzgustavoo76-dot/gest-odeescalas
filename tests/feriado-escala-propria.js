const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900},acceptDownloads:true})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;window.defineCidade('campo-mourao');state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';setActive(10);replicate('team');state.selectedWeek=1;render()});
// sem o teste ligado: nada muda
T('sem o teste: feriado 19/12 aberto segue a escala normal',await A.evaluate(()=>!closedDay('sábado',1)&&!document.querySelector('#feriadoEscala:not([hidden])')));
await A.click('.tab[data-tab="rules"]');await A.waitForTimeout(300);
T('opção de teste aparece para administrador',await A.isVisible('#betaFeriado'));
await A.click('#betaFeriado');await A.waitForTimeout(400);
T('com o teste: o dia do feriado sai da escala da semana',await A.evaluate(()=>closedDay('sábado',1)));
T('aparece o painel do feriado pedindo a escala',await A.evaluate(()=>{const b=document.getElementById('feriadoEscala');return b&&!b.hidden&&/Escalar feriado/.test(b.textContent)}));
T('semana fica com erro até escalar o feriado',await A.evaluate(()=>issues().some(m=>/escala do feriado ainda não foi feita/.test(m))));
await A.click('[data-fer-abre="2026-12-19"]');await A.waitForTimeout(300);
T('balão abre com turnos do feriado',await A.evaluate(()=>document.querySelectorAll('.fer-box .fer-turno').length>=1));
// turno longo pede almoço
await A.evaluate(()=>{const i=document.querySelector('[data-ft="0"][data-c="fim"]');i.value='16:00';i.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('turno de mais de 6h ganha campo de almoço',await A.evaluate(()=>!!document.querySelector('[data-ft="0"][data-c="alm"]')));
// bloqueio por dias seguidos: alguém que trabalha seg a sex e domingo seguinte
const blq=await A.evaluate(()=>{const w=sector().weeks[1];const e=w.employees[0];e.offDays=['segunda','terça'];sector().weeks[2].employees[0].sundayWork=true;sector().weeks[2].employees[0].offDays=['quinta'];/* qua,qui,sex + sáb feriado + dom + seg,ter,qua da outra semana */
 const d=date('sábado',1);return bloqueioFeriado(e,d,{ini:'08:00',fim:'14:00',alm:''},1,'sábado')});
T('quem passaria do limite de dias seguidos fica bloqueado',/dias seguidos/.test(blq),blq);
await A.click('.fer-box [data-fx="0"]');await A.waitForTimeout(200);
await A.evaluate(()=>{render()});
await A.click('[data-fer-abre="2026-12-19"]');await A.waitForTimeout(300);
const livres=await A.evaluate(()=>[...document.querySelectorAll('.fer-box [data-fp]:not([disabled])')].slice(0,3).map(x=>x.dataset.fp));
for(const n of livres){await A.evaluate((n)=>{const c=document.querySelector('.fer-box [data-fp="'+n+'"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))},n);await A.waitForTimeout(100)}
await A.click('.fer-box [data-fx="1"]');await A.waitForTimeout(400);
const msg=await A.evaluate(()=>{const m=document.querySelector('.fer-msg');return m?m.textContent:''});
T('salva a escala do feriado',await A.evaluate(()=>!!(sector().feriadoEscala&&sector().feriadoEscala['2026-12-19']&&sector().feriadoEscala['2026-12-19'].ok)),msg);
T('erro some depois de escalar',await A.evaluate(()=>!issues().some(m=>/feriado/.test(m))),await A.evaluate(()=>issues().join(' | ')));
T('painel mostra quem trabalha no feriado',await A.evaluate((l)=>l.every(n=>document.getElementById('feriadoEscala').textContent.includes(n)),livres));
await A.evaluate(()=>{window.issues=()=>[]});
const [d]=await Promise.all([A.waitForEvent('download'),A.evaluate(()=>printFile())]);
const html=fs.readFileSync(await d.path(),'utf8');
T('impressão traz a página do feriado',/Escala do feriado · /.test(html)&&livres.every(n=>html.includes(n)),(html.match(/Escala do feriado[^<]*/)||['sem'])[0]);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
