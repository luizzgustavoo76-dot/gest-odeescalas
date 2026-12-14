const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-11-30T14:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.evaluate(()=>window.TESTE_AUTO_OK=1);await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// Açougue e Frios: a semana 1 veio do ponto (domingo 29 e segunda 30); no plano antigo dela ninguém trabalhava domingo
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='acougue-frios';state.baseMonday='2026-11-29';setActive(12);replicate('team');
 const st=[...Array(8).fill('acougue'),...Array(4).fill('frios')];const s=sector();s.sundayPostMin={acougue:3,frios:2};
 s.weeks.forEach(w=>w.employees.forEach((e,k)=>{e.station=st[k];roster()[k].station=st[k];e.shift=k%2;e.sundayWork=false;e.offDays=['quarta']}));
 const w=s.weeks[0];[0,1,2,8,9].forEach(k=>{w.employees[k].sundayWork=true;w.employees[k].offDays=['segunda','terça']});
 const pessoas={};w.employees.forEach(e=>{pessoas[e.name]={'2026-11-29':e.sundayWork?[420,727]:[],'2026-11-30':e.offDays.includes('segunda')?[]:[420,1020]}});
 s.realizado={'2026-11-29':{cobertos:['2026-11-29','2026-11-30'],pessoas}};
 w.planoAntes=w.employees.map(e=>({shift:e.shift,sundayWork:false,offDays:['quinta']}));w.realizada=true;
 state.selectedWeek=0;render()});
await A.evaluate(()=>completarSemanas());await A.waitForTimeout(400);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(600)}
await A.evaluate(()=>render());await A.waitForTimeout(200);
const r=await A.evaluate(()=>{const s=sector();return {dom:s.weeks.map(w=>w.employees.map(e=>e.sundayWork?1:0).join('')),flag:s.weeks.slice(1).map(w=>!!w.realizada||!!w.planoAntes),
 ac:s.weeks.map(w=>w.employees.filter(e=>e.station==='acougue'&&e.sundayWork).length),fr:s.weeks.map(w=>w.employees.filter(e=>e.station==='frios'&&e.sundayWork).length)}});
T('semanas 2 a 4 sem a marca "veio do ponto"',r.flag.every(x=>!x),JSON.stringify(r.flag));
T('domingos sugeridos nas semanas 2 a 4 (açougue ≥ 3, frios ≥ 2)',r.ac.slice(1).every(n=>n>=3)&&r.fr.slice(1).every(n=>n>=2),JSON.stringify(r));
T('quem trabalhou o domingo 29 (ponto) folga o domingo 06',[0,1,2,8,9].every(k=>r.dom[1][k]==='0'),r.dom.join(' '));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
