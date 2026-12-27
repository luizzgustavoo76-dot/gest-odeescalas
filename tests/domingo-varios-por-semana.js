/* Build 259: "Domingo com vários turnos" vale só para a semana aberta; "Replicar turnos nas outras semanas" leva a chave e os turnos do domingo */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.selectedSector='padaria';state.selectedWeek=1;render();document.querySelector('.tab[data-tab=shifts]').click()});await A.waitForTimeout(200);
const liga=(v)=>A.evaluate(v=>{const c=document.getElementById('domVarios');c.checked=v;c.dispatchEvent(new Event('change',{bubbles:true}))},v);
await liga(true);await A.waitForTimeout(150);
T('ligar na Semana 2 liga só a Semana 2',await A.evaluate(()=>sector().weeks.map(w=>betaDomTurnos(sector(),w)?1:0).join(''))==='0100',await A.evaluate(()=>sector().weeks.map(w=>betaDomTurnos(sector(),w)?1:0).join('')));
/* build 348: o texto fica atrás do "?"; a etiqueta "só da Semana 2" continua à vista */
T('etiqueta à vista diz que vale só para a semana',await A.evaluate(()=>/só da Semana 2/.test(document.getElementById('domVariosPanel').innerText)));
await A.evaluate(()=>document.querySelector('#domVariosPanel [data-dobra]').click());
T('texto diz que vale só para a semana',await A.evaluate(()=>/Vale só para a Semana 2/.test(document.getElementById('domVariosPanel').innerText)));
T('etiqueta "só da Semana 2"',await A.evaluate(()=>{const t=document.querySelector('#domVariosPanel .escopo');return !t||/só da Semana 2/.test(t.textContent)}));
/* monta turnos no domingo da Semana 2 */
await A.evaluate(()=>{const w=week();w.domTurnos=[{nome:'Manhã',ini:'07:40',fim:'12:00',alm:null,min:1},{nome:'Tarde',ini:'12:00',fim:'18:00',alm:null,min:1}];render()});
T('Semana 1 continua com horário único',await A.evaluate(()=>turnosDomingo(sector().weeks[0])===null&&!!turnosDomingo(sector().weeks[1])));
/* outra semana: desligar não mexe na Semana 2 */
await A.evaluate(()=>{state.selectedWeek=2;render()});await A.waitForTimeout(100);
T('na Semana 3 a chave aparece desligada',await A.evaluate(()=>!document.getElementById('domVarios').checked));
await A.evaluate(()=>{state.selectedWeek=1;render()});await A.waitForTimeout(100);
/* replicar turnos */
await A.evaluate(()=>{window.askConfirm=async()=>true;document.querySelector('[data-replicate="shifts"]').click()});await A.waitForTimeout(400);
T('replicar leva a chave para as outras semanas',await A.evaluate(()=>sector().weeks.map(w=>betaDomTurnos(sector(),w)?1:0).join(''))==='1111',await A.evaluate(()=>sector().weeks.map(w=>betaDomTurnos(sector(),w)?1:0).join('')));
T('e os mesmos turnos do domingo',await A.evaluate(()=>sector().weeks.every(w=>(turnosDomingo(w)||[]).map(t=>t.nome+t.ini+t.fim).join()==='Manhã07:4012:00,Tarde12:0018:00')));
/* desligar numa semana e replicar desliga nas outras */
await A.evaluate(()=>{state.selectedWeek=3;render()});await liga(false);await A.waitForTimeout(100);
T('desligar na Semana 4 só desliga a Semana 4',await A.evaluate(()=>sector().weeks.map(w=>betaDomTurnos(sector(),w)?1:0).join(''))==='1110');
await A.evaluate(()=>document.querySelector('[data-replicate="shifts"]').click());await A.waitForTimeout(400);
T('replicar da Semana 4 (desligada) desliga as outras',await A.evaluate(()=>sector().weeks.map(w=>betaDomTurnos(sector(),w)?1:0).join(''))==='0000');
T('os turnos ficam guardados (voltam se ligar)',await A.evaluate(()=>{state.selectedWeek=0;week().domVarios=true;return !!turnosDomingo(week())}));
await A.waitForTimeout(1500);
T('salvo na nuvem por semana',await A.evaluate(()=>{const r=__db.escalas.find(e=>e.setor==='padaria');return r&&r.dados.weeks.map(w=>w.domVarios===true?1:0).join('')==='1000'}),await A.evaluate(()=>{const r=__db.escalas.find(e=>e.setor==='padaria');return r&&JSON.stringify(r.dados.weeks.map(w=>w.domVarios))}));
/* conta antiga: chave do setor ligada, semanas sem a sua → todas ligadas */
T('conta antiga (chave no setor) continua valendo em todas as semanas',await A.evaluate(()=>{const s=sector();s.weeks.forEach(w=>delete w.domVarios);s.domVarios=true;return s.weeks.every(w=>betaDomTurnos(s,w))}));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
