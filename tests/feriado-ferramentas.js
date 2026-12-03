// Feriado (build 203): copiar de outro feriado, contador de feriados por pessoa, mínimo por posto, sugerir quem trabalha, loja toda e folha própria
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// Frente de Caixa com 10 pessoas (todas Caixa) e Loja e Depósito com 6; feriado 19/12 com horário especial; um feriado anterior (15/11) já escalado
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;window.defineCidade('campo-mourao');state.baseMonday='2026-12-06';
 state.selectedSector='loja-deposito';setActive(6);replicate('team');
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.name='Loja '+(i+1);roster()[i].name='Loja '+(i+1);e.station='reposicao';roster()[i].station='reposicao'}));
 state.selectedSector='frente-caixa';setActive(10);replicate('team');
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.name='Caixa '+(i+1);roster()[i].name='Caixa '+(i+1);e.station='caixa';roster()[i].station='caixa'}));
 state.settings.feriados={'2026-12-19':{tipo:'especial',abre:'07:00',fecha:'19:30'}};
 sector().feriadoEscala={'2026-11-15':{modo:'livre',turnos:[{nome:'Manhã do feriado',ini:'08:00',fim:'13:00',alm:''},{nome:'Tarde do feriado',ini:'13:00',fim:'18:00',alm:''}],pessoas:{'Caixa 1':0,'Caixa 2':1},ok:true}};
 state.selectedWeek=1;render()});
T('painel do feriado tem "Imprimir feriado · loja toda"',await A.evaluate(()=>!!document.querySelector('#feriadoEscala [data-fer-print][data-todos="1"]')));
await A.click('button[data-fer-abre="2026-12-19"]');await A.waitForTimeout(300);
T('balão tem a aba "3. Loja toda"',await A.evaluate(()=>[...document.querySelectorAll('.fer-abas button')].some(x=>/Loja toda/.test(x.textContent))));
// copiar de outro feriado (turnos e pessoas)
T('"Copiar de outro feriado" lista o feriado de 15/11',await A.evaluate(()=>{const s=document.getElementById('ferCopiaDe');return !!s&&[...s.options].some(o=>o.value==='frente-caixa|2026-11-15')}));
await A.selectOption('#ferCopiaDe','frente-caixa|2026-11-15');await A.click('[data-fer-copia="tudo"]');await A.waitForTimeout(300);
let r=await A.evaluate(()=>({t:[...document.querySelectorAll('.fer-box [data-ft]')].length,quem:[...document.querySelectorAll('.fer-box [data-fp]:checked')].map(x=>x.dataset.fp)}));
T('copiou as pessoas do outro feriado',r.quem.join()==='Caixa 1,Caixa 2',JSON.stringify(r));
await A.click('[data-fer-aba="turnos"]');await A.waitForTimeout(200);
T('copiou os turnos do outro feriado',await A.evaluate(()=>[...document.querySelectorAll('.fer-tnome')].map(x=>x.value).join()==='Manhã do feriado,Tarde do feriado'));
await A.click('[data-fer-aba="pessoas"]');await A.waitForTimeout(200);
// contador de feriados por pessoa
const cont=await A.evaluate(()=>{const o={};document.querySelectorAll('.fer-pessoa').forEach(p=>{o[p.querySelector('[data-fp]').dataset.fp]=p.querySelector('.fer-cont').textContent});return o});
T('contador: Caixa 1 já trabalhou 1 feriado em 2026',cont['Caixa 1']==='1 feriado em 2026',JSON.stringify(cont));
T('contador: Caixa 5 nenhum',cont['Caixa 5']==='0 feriados em 2026');
// mínimo do posto e sugestão
await A.fill('[data-fmin="caixa"]','4');await A.dispatchEvent('[data-fmin="caixa"]','change');await A.waitForTimeout(200);
T('mínimo 4 com 2 escaladas: aviso de abaixo do mínimo',await A.evaluate(()=>/Abaixo do mínimo: Operadora Caixa 2 de 4/.test(document.querySelector('.fer-falta-min')?.textContent||'')),await A.evaluate(()=>document.querySelector('.fer-falta-min')?.textContent));
await A.click('[data-fer-sugere]');await A.waitForTimeout(300);
r=await A.evaluate(()=>[...document.querySelectorAll('.fer-box [data-fp]:checked')].map(x=>x.dataset.fp));
T('sugestão escala exatamente o mínimo (4)',r.length===4,r.join());
T('sugestão deixa de fora quem já trabalhou feriado (Caixa 1 e 2)',!r.includes('Caixa 1')&&!r.includes('Caixa 2'),r.join());
T('sugestão distribui pelos 2 turnos',await A.evaluate(()=>{const v=[...document.querySelectorAll('.fer-box [data-fps]')].map(s=>s.value);return v.filter(x=>x==='0').length===2&&v.filter(x=>x==='1').length===2}));
// abaixo do mínimo pede segundo clique
await A.evaluate(()=>{const c=document.querySelector('.fer-box [data-fp]:checked');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
await A.click('.fer-box [data-fx="1"]');await A.waitForTimeout(200);
T('salvar abaixo do mínimo avisa e não fecha',await A.evaluate(()=>!!document.querySelector('.fer-box')&&/Abaixo do mínimo.*Salvar de novo/.test(document.querySelector('.fer-msg').textContent)));
await A.click('.fer-box [data-fx="1"]');await A.waitForTimeout(300);
T('segundo clique salva (3 pessoas, mínimo 4 guardado)',await A.evaluate(()=>{const ef=escFeriado('2026-12-19');return !document.querySelector('.fer-box')&&ef&&ef.ok&&Object.keys(ef.pessoas).length===3&&ef.min.caixa===4}));
// loja toda
await A.click('button[data-fer-abre="2026-12-19"]');await A.waitForTimeout(300);
await A.click('[data-fer-aba="loja"]');await A.waitForTimeout(200);
T('aba Loja toda mostra Loja e Depósito faltando',await A.evaluate(()=>/Loja e Depósito[\s\S]*falta escalar/.test(document.querySelector('.fer-loja').textContent)));
await A.click('[data-fer-loja]');await A.waitForTimeout(400);
r=await A.evaluate(()=>{const ef=state.sectors['loja-deposito'].feriadoEscala&&state.sectors['loja-deposito'].feriadoEscala['2026-12-19'];return ef&&{ok:ef.ok,n:Object.keys(ef.pessoas).length,t:ef.turnos.map(t=>t.nome).join()}});
T('Loja e Depósito escalado com os turnos da Frente de Caixa e pessoas sugeridas',r&&r.ok&&r.n>0&&r.t==='Manhã do feriado,Tarde do feriado',JSON.stringify(r));
T('Frente de Caixa continua como estava',await A.evaluate(()=>Object.keys(escFeriado('2026-12-19').pessoas).length===3));
// folha própria
await A.click('#feriadoEscala [data-fer-print][data-todos="1"]');await A.waitForTimeout(800);
const html=await A.evaluate(()=>window.ULTIMA_FOLHA_FERIADO||'');
T('folha do feriado (loja toda) tem os dois setores, turnos e nomes',/Escala do feriado/.test(html)&&/Frente de Caixa/.test(html)&&/Loja e Depósito/.test(html)&&/Manhã do feriado · 08:00 às 13:00/.test(html)&&/Caixa \d/.test(html)&&/Loja \d/.test(html));
await A.click('#feriadoEscala [data-fer-print]:not([data-todos])');await A.waitForTimeout(800);
const h2=await A.evaluate(()=>window.ULTIMA_FOLHA_FERIADO||'');
T('"Imprimir feriado" (só o setor) não traz a Loja e Depósito',/Frente de Caixa/.test(h2)&&!/Loja e Depósito<\/h2>|Loja \d/.test(h2));
// conta presa a um setor: sem aba Loja toda
await A.evaluate(()=>{window.SETOR_TRAVADO='frente-caixa';render()});await A.click('button[data-fer-abre="2026-12-19"]');await A.waitForTimeout(300);
T('conta presa a um setor não vê "Loja toda"',await A.evaluate(()=>![...document.querySelectorAll('.fer-abas button')].some(x=>/Loja toda/.test(x.textContent))));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
