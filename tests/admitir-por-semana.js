/* build 277: pessoa nova entra só da semana aberta em diante; nas anteriores não aparece (nem como férias) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-12T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='padaria';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(5)}
 const N=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha'];sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.name=N[k];roster()[k].name=N[k]}));state.selectedWeek=2;render()});
const tem=(nome)=>A.evaluate((nome)=>[0,1,2,3].map(i=>{state.selectedWeek=i;render();return /NOME/.test('')||document.getElementById('scheduleTable').innerText.includes(nome)}).join(','),nome);
await A.evaluate(()=>{state.selectedWeek=2;render();addEmployee(undefined,'Nova Contratada')});
T('Nova entra só nas Semanas 3 e 4',(await tem('Nova Contratada'))==='false,false,true,true',await tem('Nova Contratada'));
T('Semanas 1 e 2 continuam com 5 ativas',await A.evaluate(()=>[0,1].every(i=>{state.selectedWeek=i;render();return document.getElementById('operatorsTag').textContent==='5 ativas'})));
T('Semana 3 com 6 ativas',await A.evaluate(()=>{state.selectedWeek=2;render();return document.getElementById('operatorsTag').textContent==='6 ativas'}));
/* depois, na Semana 2, entra outra: ela fica nas Semanas 2, 3 e 4, e a primeira continua fora da Semana 2 */
await A.evaluate(()=>{state.selectedWeek=1;render();addEmployee(undefined,'Segunda Nova')});
T('Segunda Nova nas Semanas 2, 3 e 4',(await tem('Segunda Nova'))==='false,true,true,true',await tem('Segunda Nova'));
T('Nova Contratada continua fora da Semana 2',(await tem('Nova Contratada'))==='false,false,true,true',await tem('Nova Contratada'));
T('Semana 2 com 6 ativas e sem "Saíram"',await A.evaluate(()=>{state.selectedWeek=1;render();return document.getElementById('operatorsTag').textContent==='6 ativas'&&document.getElementById('sairamBox').hidden}));
T('não aparece como férias',await A.evaluate(()=>{state.selectedWeek=2;render();return ![...document.querySelectorAll('.aus-qtd')].length}));
T('escala do dia da Semana 2 não mostra a Nova Contratada',await A.evaluate(()=>{const p=pessoasDoDia(1,'segunda');return ![...p.trab,...p.folga,...p.aus].some(x=>x.e.name==='Nova Contratada')}));
/* Completar a partir da Semana 1 não apaga quem entrou depois */
await A.evaluate(async()=>{state.selectedWeek=0;render();window.confirm=()=>true;const p=completarSemanas();await new Promise(r=>setTimeout(r,300));const b=[...document.querySelectorAll('.ask-overlay')].pop();if(b){const ok=b.querySelector('[data-a="1"]');ok&&ok.click()}await p});
await A.waitForTimeout(300);
T('Completar da Semana 1 mantém a Nova Contratada nas Semanas 3 e 4',(await tem('Nova Contratada'))==='false,false,true,true',await tem('Nova Contratada'));
T('e a Segunda Nova nas Semanas 2 a 4',(await tem('Segunda Nova'))==='false,true,true,true',await tem('Segunda Nova'));
T('na Semana 1 aberta: entra nas 4',await A.evaluate(()=>{state.selectedWeek=0;render();addEmployee(undefined,'Desde Inicio');return [0,1,2,3].every(i=>{state.selectedWeek=i;render();return document.getElementById('scheduleTable').innerText.includes('Desde Inicio')})}));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
