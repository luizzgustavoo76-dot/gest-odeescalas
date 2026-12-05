const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900},acceptDownloads:true})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.settings.sundayClose='18:00';state.baseMonday='2026-12-06';state.selectedSector='padaria';sector().domVarios=true;setActive(8);replicate('team');state.selectedWeek=1;render()});
await A.click('.tab[data-tab="shifts"]');await A.waitForTimeout(300);
// dois turnos com mínimo de 2 cada, replicados
await A.evaluate(()=>{sector().weeks.forEach((w,i)=>{if(i>=1)w.domTurnos=[{nome:'Manhã',ini:'07:00',fim:'13:00',alm:'',min:2},{nome:'Tarde',ini:'12:00',fim:'18:00',alm:'',min:2}]});render()});
await A.click('[data-dom-turnos]');await A.waitForTimeout(300);
T('cartão do turno tem "Mínimo de pessoas"',await A.evaluate(()=>document.querySelectorAll('.fer-box [data-c="min"]').length===2&&document.querySelector('.fer-box [data-c="min"]').value==='2'));
await A.click('.fer-box [data-dx="0"]').catch(()=>{});await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(o=>o.remove()));
// todas no mesmo turno → alerta de mínimo e de buraco
await A.evaluate(()=>{const w=week();w.employees.forEach(e=>e.sundayWork=false);w.employees.slice(0,4).forEach(e=>e.sundayWork=true);w.domTurnoSel={};w.employees.slice(0,4).forEach(e=>w.domTurnoSel[e.name]=0);render()});
const pr=await A.evaluate(()=>problemasDomingo());
T('alerta de turno abaixo do mínimo',pr.some(m=>/"Tarde" com 0 pessoas \(mínimo 2\)/.test(m)),JSON.stringify(pr));
T('alerta de buraco: loja aberta sem ninguém',pr.some(m=>/sem ninguém das 13:00 às 18:00/.test(m)),JSON.stringify(pr));
T('os alertas aparecem nos erros da semana',await A.evaluate(()=>issues().some(m=>/sem ninguém/.test(m))));
// distribuir
await A.click('[data-dom-distribui]');await A.waitForTimeout(300);
const d=await A.evaluate(()=>{const w=week();return [0,1].map(k=>w.employees.filter(e=>e.sundayWork&&turnoDomDe(e.name)===k).length)});
T('"Distribuir nos turnos" cumpre o mínimo de cada turno',d[0]>=2&&d[1]>=2,JSON.stringify(d));
T('depois de distribuir: sem alerta',await A.evaluate(()=>problemasDomingo().length===0),JSON.stringify(await A.evaluate(()=>problemasDomingo())));
// gerar distribui sozinho
await A.evaluate(()=>{sector().weeks.forEach(w=>delete w.domTurnoSel);const w0=sector().weeks[0];w0.employees.forEach(e=>e.sundayWork=false);postKeys().forEach(k=>w0.employees.filter(e=>e.station===k).slice(0,2).forEach(e=>e.sundayWork=true));document.querySelector('.tab[data-tab="gen"]').click()});await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(1200)}
await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(o=>o.remove()));
const g=await A.evaluate(()=>sector().weeks.map((w,i)=>{const dt=turnosDomingo(w);if(!dt||closedDay('domingo',i))return null;const q=w.employees.filter(e=>e.sundayWork);return dt.map((_,k)=>q.filter(e=>turnoDomDe(e.name,w)===k).length)}));
T('Gerar distribui as pessoas nos turnos de domingo',g.filter(Boolean).every(c=>c.every(n=>n>0)),JSON.stringify(g));
// impressão com a coluna Turno
const html=await A.evaluate(()=>{state.selectedWeek=1;render();return buildPrintHtml()});
T('impressão do domingo tem a coluna Turno com o nome',/<th[^>]*>Turno<\/th>/.test(html.split('Escala de domingo')[1]||'')&&/Manhã|Tarde/.test(html.split('Escala de domingo')[1]||''));
// feriado: usar turnos do domingo, mínimo, distribuir, seletor no painel
await A.evaluate(()=>{state.settings.feriados={'2026-12-19':{tipo:'especial',abre:'07:00',fecha:'18:00'}};state.selectedWeek=1;render()});await A.waitForTimeout(300);
await A.click('button[data-fer-abre="2026-12-19"]');await A.waitForTimeout(300);
T('feriado: botão "Usar os turnos do domingo"',await A.isVisible('.fer-box [data-fer-dom]'));
await A.click('.fer-box [data-fer-dom]');await A.waitForTimeout(200);
T('feriado copiou os turnos do domingo (com mínimo)',await A.evaluate(()=>[...document.querySelectorAll('.fer-tnome')].map(x=>x.textContent).join()==='Turno 1,Turno 2'&&document.querySelector('.fer-box [data-c="min"]').value==='2'));
await A.click('.fer-box [data-fer-aba="pessoas"]');await A.waitForTimeout(200);
await A.evaluate(()=>{for(let i=0;i<4;i++){const c=[...document.querySelectorAll('.fer-box [data-fp]')].find(c=>!c.disabled&&!c.checked);if(!c)break;c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))}});await A.waitForTimeout(200);
T('feriado: aviso de mínimo/buraco no balão',await A.evaluate(()=>/mínimo 2|sem ninguém/.test(document.querySelector('.fer-box').textContent)));
await A.click('.fer-box [data-fer-dist]');await A.waitForTimeout(200);
T('feriado: distribuir põe gente em todos os turnos',await A.evaluate(()=>{const v=[...document.querySelectorAll('.fer-box select[data-fps]')].map(s=>s.value);return v.includes('0')&&v.includes('1')}));
await A.click('.fer-box [data-fx="1"]');await A.waitForTimeout(400);
if(await A.$('.fer-box [data-fx="1"]')){await A.click('.fer-box [data-fx="1"]');await A.waitForTimeout(400)}
const sel=await A.$('#feriadoEscala select[data-fer-turno]');
T('painel do feriado: trocar turno da pessoa por ali',!!sel);
if(sel){const r=await A.evaluate(()=>{const s=document.querySelector('#feriadoEscala select[data-fer-turno]');const n=s.dataset.ferNome;const v=s.value==='0'?'1':'0';s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}));return escFeriado('2026-12-19').pessoas[n]===+v});T('troca salva na escala do feriado',r)}
// desligar a chave: domingo volta ao horário único, turnos guardados
await A.evaluate(()=>{state.selectedWeek=1;render();document.querySelector('.tab[data-tab="shifts"]').click()});await A.waitForTimeout(200);
await A.click('#domVarios');await A.waitForTimeout(300);
T('desligado: sem turnos, sem alertas, sem coluna Turno',await A.evaluate(async()=>!turnosDomingo()&&problemasDomingo().length===0&&!/<th[^>]*>Turno<\/th>/.test((String(await buildPrintHtml()).split('Escala de domingo')[1]||'').split('</table>')[0])));
T('desligado: turnos ficam guardados',await A.evaluate(()=>week().domTurnos.length===2));
await A.click('#domVarios');await A.waitForTimeout(300);
T('ligou de novo: turnos voltam',await A.evaluate(()=>turnosDomingo().length===2));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
