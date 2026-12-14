/* build 281: excluir/trazer de volta não recalcula as folgas das outras sem o gerente escolher; semana travada não muda */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-12T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 const N=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha','Fê Dias'];sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.name=N[k];roster()[k].name=N[k]}));
 sector().weeks[2].employees[2].sundayWork=true;state.selectedWeek=1;render()});
const escolhe=async(op)=>{await A.waitForTimeout(150);const t=await A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();return o?o.innerText:''});await A.evaluate((op)=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();o&&o.querySelector('[data-e="'+op+'"]').click()},op);await A.waitForTimeout(300);return t};
const foto=()=>A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.name,e.offDays,e.sundayWork,e.pdv]))));
/* Semana 2 travada; exclui a Carla da Semana 2 aberta → não deixa */
await A.evaluate(()=>{sector().weeks[1].travada={em:'x'};render()});
const antesT=await foto();await A.evaluate(()=>{window.__r=removeEmployee(2)});await A.waitForTimeout(300);
const txtT=await A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay,.toast')].pop();return o?o.innerText:''});
await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(o=>o.querySelector('[data-a="0"],[data-e=""],button')&&o.remove()));
T('semana travada aberta: não exclui e não muda nada',antesT===await foto(),txtT.slice(0,100));
/* Semana 3 aberta (2 travada) */
const antes=JSON.parse(await foto());
await A.evaluate(()=>{state.selectedWeek=2;render();window.__r=removeEmployee(2)});const t=await escolhe('daqui');
T('pergunta se recalcula (duas opções)',/folgas das outras não mudam/.test(t)&&/recalcular as folgas/.test(t),t);
T('avisa que ela trabalhava no domingo',/domingo da Semana 3/.test(t),t);
const dep=JSON.parse(await foto());
const outrasIguais=[2,3].every(k=>dep[k].every((e,x)=>x===2||JSON.stringify(e)===JSON.stringify(antes[k][x])));
T('Tirar sem recalcular: folgas, domingos e PDVs das outras iguais',outrasIguais);
T('semanas 1 e 2 (travada) iguais',JSON.stringify(dep.slice(0,2))===JSON.stringify(antes.slice(0,2)));
/* trazer de volta sem recalcular */
const antesV=await foto();
await A.evaluate(()=>{state.selectedWeek=2;render();document.querySelector('[data-volta-escala]').click()});const tv=await escolhe('so');
T('trazer de volta pergunta se recalcula',/recalcular/.test(tv),tv);
const depV=JSON.parse(await foto()),aV=JSON.parse(antesV);
T('trazer de volta sem recalcular: outras iguais',[2,3].every(k=>depV[k].every((e,x)=>x===2||JSON.stringify(e)===JSON.stringify(aV[k][x]))));
/* com recalcular: muda */
await A.evaluate(()=>{state.selectedWeek=2;render();window.__r=removeEmployee(2)});await escolhe('daquiR');
T('Tirar e recalcular: a Semana 2 travada continua igual',JSON.stringify(JSON.parse(await foto())[1])===JSON.stringify(antes[1]));
/* adicionar sem recalcular */
await A.evaluate(()=>{state.selectedWeek=2;render()});const antesA=JSON.parse(await foto());
await A.evaluate(()=>{document.getElementById('addEmpName').value='Gi Nova';document.getElementById('addEmpBtn').click()});const ta=await escolhe('so');
const depA=JSON.parse(await foto());
T('adicionar pergunta se recalcula',/folgas das outras não mudam/.test(ta),ta);
T('adicionar sem recalcular: outras iguais, a nova tem folga',[2,3].every(k=>antesA[k].every((e,x)=>JSON.stringify(e)===JSON.stringify(depA[k][x])))&&depA[2].some(e=>e[0]==='Gi Nova'&&e[1].length>0));
/* férias sem recalcular */
const antesF=JSON.parse(await foto());
await A.evaluate(()=>{document.querySelector('[data-aus-add]')||activateTab&&0;});
const temAus=await A.evaluate(()=>!!document.querySelector('[data-aus-add]'));
if(temAus){await A.evaluate(()=>{const a=document.querySelector('[data-aus-add]'),bx=a.closest('.aus-box');bx.querySelector('[data-aus-de]').value=ymd(date('segunda',2));bx.querySelector('[data-aus-ate]').value=ymd(date('quarta',2));a.click()});const tf=await escolhe('so');
 T('férias pergunta se recalcula',/recalcular/.test(tf),tf);
 const depF=JSON.parse(await foto());T('férias sem recalcular: folgas iguais',[2,3].every(k=>antesF[k].every((e,x)=>JSON.stringify(e)===JSON.stringify(depF[k][x]))));}
/* Sugerir folgas pede OK; Cancelar não muda nada */
const antesS=await foto();
await A.evaluate(()=>{const b=document.querySelector('[data-suggest-off]');b&&b.click()});await A.waitForTimeout(200);
const ts=await A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();const t=o?o.innerText:'';o&&o.querySelector('[data-a="0"]').click();return t});
T('Sugerir folgas pede OK e cancelar não muda',/Sugerir folgas/.test(ts)&&antesS===await foto(),ts.slice(0,80));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
