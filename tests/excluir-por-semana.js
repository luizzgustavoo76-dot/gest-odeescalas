/* build 273: cadastro por semana — Excluir tira a pessoa da semana aberta em diante; ela some (não vira férias) e dá para trazer de volta */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-12T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='padaria';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(5)}
 const N=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha'];sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.name=N[k];roster()[k].name=N[k]}));state.selectedWeek=1;render()});
const escolhe=async(op)=>{await A.waitForTimeout(150);const t=await A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();return o?o.innerText:''});await A.evaluate((op)=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();o&&o.querySelector('[data-e="'+op+'"]').click()},op);await A.waitForTimeout(300);return t};
await A.evaluate(()=>{window.__r=removeEmployee(2)});const t=await escolhe('daqui');
T('pergunta: da Semana 2 em diante ou de todas',/Tirar das Semanas 2, 3, 4/.test(t)&&/Excluir de todas as semanas/.test(t),t);
const r=await A.evaluate(()=>({cards:[...document.querySelectorAll('.operator-card h3')].map(h=>h.textContent).join('|'),linhas:document.querySelectorAll('#scheduleTable tbody tr').length,tag:document.getElementById('operatorsTag').textContent,box:document.getElementById('sairamBox').textContent}));
T('Semana 2: Carla não aparece nos cartões nem na tabela',!/Colaboradora 3/.test(r.cards)&&!/Carla/.test(await A.evaluate(()=>document.getElementById('scheduleTable').innerText)),r.cards);
T('Semana 2: 4 ativas e aviso "Saíram"',r.tag==='4 ativas'&&/Carla Reis/.test(r.box),r.tag+' '+r.box);
T('não aparece como férias no dia',await A.evaluate(()=>{const p=pessoasDoDia(1,'segunda');return !p.aus.some(x=>x.e.name==='Carla Reis')&&!p.trab.some(x=>x.e.name==='Carla Reis')&&!p.folga.some(x=>x.e.name==='Carla Reis')}));
T('Semana 1 continua com ela',await A.evaluate(()=>{state.selectedWeek=0;render();return /Carla/.test(document.getElementById('scheduleTable').innerText)&&document.getElementById('operatorsTag').textContent==='5 ativas'}));
T('Semana 4 sem ela',await A.evaluate(()=>{state.selectedWeek=3;render();return !/Carla/.test(document.getElementById('scheduleTable').innerText)}));
await A.evaluate(()=>{state.selectedWeek=2;render();document.querySelector('[data-volta-escala]').click()});await A.waitForTimeout(200);
T('trazer de volta: volta da Semana 3 em diante, Semana 2 continua sem ela',await A.evaluate(()=>{const s=[0,1,2,3].map(i=>{state.selectedWeek=i;render();return /Carla/.test(document.getElementById('scheduleTable').innerText)});return s.join(',')})==='true,false,true,true');
/* semana 1 aberta, nada travado: Excluir = de todas */
await A.evaluate(()=>{state.selectedWeek=0;render();window.__r=removeEmployee(4)});await escolhe('daqui');
T('na Semana 1 sem trava: sai de todas (excluída)',await A.evaluate(()=>sector().weeks.every(w=>!w.employees.some(e=>e.name==='Eva Rocha'))));
/* build 274: cadastro travado nas semanas ANTES da aberta não impede excluir da aberta em diante */
await A.evaluate(()=>{sector().weeks[0].cadTravado={em:'x'};sector().weeks[1].cadTravado={em:'x'};state.selectedWeek=2;render();window.__r=removeEmployee(1)});
const t2=await escolhe('daqui');
T('com cadastro travado nas Semanas 1 e 2, exclui da Semana 3 em diante',/Tirar Bia Souza da escala das Semanas 3, 4/.test(t2),t2.slice(0,120));
T('Semanas 1 e 2 continuam com ela',await A.evaluate(()=>[0,1].every(i=>{state.selectedWeek=i;render();return /Bia/.test(document.getElementById('scheduleTable').innerText)})));
T('Semanas 3 e 4 sem ela',await A.evaluate(()=>[2,3].every(i=>{state.selectedWeek=i;render();return !/Bia/.test(document.getElementById('scheduleTable').innerText)})));
/* build 275: rodízio dos postos não conta quem saiu (não aparece como férias) */
const pp=await A.evaluate(()=>{state.selectedWeek=3;render();return postsPanel()});
T('painel do rodízio não conta quem saiu nem chama de férias',!/férias\/atestado/.test(pp),pp.replace(/<[^>]+>/g,' ').slice(0,200));
T('resumo do ciclo não conta a semana de quem saiu como férias',await A.evaluate(()=>{const r=resumoCiclo().find(x=>x.name==='Bia Souza');return r&&r.aus===0}));
T('resumo: marca "saiu em" e não pinta de vermelho',await A.evaluate(()=>{renderResumo();const tr=[...document.querySelectorAll('#resumoCiclo tr')].find(t=>/Bia Souza/.test(t.textContent));return tr&&/saiu em 20\/12/.test(tr.textContent)&&!/oa-bad/.test(tr.innerHTML)}));
/* build 279: PDVs de cada turno não conta quem saiu */
const pdvTxt=await A.evaluate(async()=>{state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(4)}
 sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.station='caixa';e.shift=0;roster()[k].station='caixa'}));roster()[3].aus=[{tipo:'saiu',de:ymd(date('domingo',1)),ate:'9999-12-31'}];
 state.selectedWeek=2;render();return pdvPlanPanel().replace(/<[^>]+>/g,' ')});
T('PDVs de cada turno: quem saiu não conta como operadora do turno',/3 operadoras neste horário/.test(pdvTxt),pdvTxt.match(/\d+ operadoras? neste horário/g)+'');
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
