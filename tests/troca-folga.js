/* build 290: trocar folga entre duas pessoas na semana aberta */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(4)}state.selectedWeek=1;
 const w=week();const R=['Ana Lima','Bia Souza','Carla Reis','Dani Melo'];w.employees.forEach((e,k)=>{e.name=R[k];roster()[k].name=R[k]});
 w.employees[0].offDays=['segunda'];w.employees[0].sundayWork=false; w.employees[1].offDays=['quarta','sexta'];w.employees[1].sundayWork=true;
 w.employees[2].offDays=['terça'];w.employees[2].sundayWork=false;render()});
const outras=await A.evaluate(()=>JSON.stringify([2,3].map(i=>[week().employees[i].offDays,week().employees[i].sundayWork])));
await A.evaluate(()=>document.querySelector('[data-troca-folga]').click());await A.waitForTimeout(200);
await A.selectOption('#trA','0');await A.selectOption('#trB','1');await A.selectOption('#trDa','segunda');await A.selectOption('#trDb','quarta');
const res=await A.evaluate(()=>document.getElementById('trRes').innerText);
T('mostra como fica',/Ana passa a folgar na Qua/.test(res)&&/Bia passa a folgar na Seg/.test(res),res);
await A.click('#trOk');await A.waitForTimeout(300);
const r=await A.evaluate(()=>[week().employees[0].offDays.join(),week().employees[1].offDays.join()]);
T('trocou: Ana quarta, Bia segunda/sexta',r[0]==='quarta'&&r[1]==='segunda,sexta',JSON.stringify(r));
T('as outras não mudam',await A.evaluate(()=>JSON.stringify([2,3].map(i=>[week().employees[i].offDays,week().employees[i].sundayWork])))===outras);
/* domingo: Ana (folga domingo) troca com Bia (trabalha domingo, folga sexta) */
await A.evaluate(()=>document.querySelector('[data-troca-folga]').click());await A.waitForTimeout(200);
await A.selectOption('#trA','0');await A.selectOption('#trB','1');await A.selectOption('#trDa','domingo');await A.selectOption('#trDb','sexta');await A.click('#trOk');await A.waitForTimeout(300);
const d=await A.evaluate(()=>[week().employees[0].sundayWork,week().employees[0].offDays.join(),week().employees[1].sundayWork,week().employees[1].offDays.join()]);
T('domingo troca: Ana trabalha domingo e folga sexta; Bia folga domingo',d[0]===true&&d[1]==='quarta,sexta'&&d[2]===false&&d[3]==='segunda',JSON.stringify(d));
/* dia que a outra já folga: bloqueia */
await A.evaluate(()=>document.querySelector('[data-troca-folga]').click());await A.waitForTimeout(200);
await A.selectOption('#trA','0');await A.selectOption('#trB','2');await A.selectOption('#trDa','quarta');await A.selectOption('#trDb','terça');
const blk=await A.evaluate(()=>[document.getElementById('trOk').disabled,document.getElementById('trRes').innerText]);
T('não deixa trocar para um dia em que as duas já folgam/conflito',blk[0]===false||/já folga/.test(blk[1]),JSON.stringify(blk));
await A.evaluate(()=>[...document.querySelectorAll('.ask-overlay')].pop().querySelector('[data-a="0"]').click());
/* semana travada */
await A.evaluate(()=>{week().travada={em:'x'};render();document.querySelector('[data-troca-folga]').click()});await A.waitForTimeout(200);
T('semana travada: não abre a troca',await A.evaluate(()=>!document.getElementById('trA')&&/travada/.test([...document.querySelectorAll('.ask-overlay')].pop().innerText)));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
