/* build 351: na semana travada, os botões avisam na hora e nada muda; o − e o + dos PDVs também */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x&&!ok?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}state.selectedWeek=1;week().employees[0].pdv=week().pdvCount;week().employees[0].sundayWork=true;render()});
const foto=()=>A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>[w.pdvCount,w.activeCount,w.domTurnoSel,w.employees.map(e=>[e.name,e.offDays,e.shift,e.pdv,e.sundayWork])])));
const caixa=async()=>{await A.waitForTimeout(120);return A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')],t=o.map(x=>x.innerText).join(' ');o.forEach(x=>x.querySelector('button').click());return t})};
const trava=l=>A.evaluate(l=>{sector().weeks.forEach((w,i)=>{w.travada=l.includes(i)});render()},l);
await trava([0,1,2,3]);const antes=await foto();
for(const [n,s,re] of [['PDV −','#decreasePdv',/quantidade de PDVs/],['PDV +','#increasePdv',/quantidade de PDVs/],['Remover do domingo','[data-sun-rem]',/mudar o domingo/],['Adicionar ao domingo','#addSunBtn',/mudar o domingo/],['Sugerir folgas','[data-suggest-off]',/sugerir folgas/],['Ajustar por aqui','[data-ajuste]',/ajustar a escala/],['Adicionar colaboradora','#addEmpBtn',/adicionar colaboradora/],['Completar semanas','[data-complete]',/próximas semanas/],['Copiar tudo','[data-replicate="all"]',/próximas semanas/],['Em todas as semanas','[data-replicate="cfgEquipe"][data-alvo="todas"]',/outras semanas/]]){
const ha=await A.evaluate(s=>{const e=document.querySelector(s);if(e)e.click();return !!e},s);const t=await caixa();
T(n+': avisa que está travada',ha&&/travada/.test(t)&&re.test(t)&&/Entendi/.test(t),(ha?'':'não achei o botão ')+t)}
await A.evaluate(()=>setPdv(3));await caixa();
T('nada mudou nas 4 semanas',(await foto())===antes);
/* só a aberta travada: o que vale para as outras continua perguntando */
await trava([1]);await A.click('[data-replicate="cfgEquipe"][data-alvo="todas"]');let t=await caixa();
T('com outra semana destravada, "Em todas as semanas" pergunta',/Levar a quantidade/.test(t),t);
/* destravada: tudo como antes */
await trava([]);const p=await A.evaluate(()=>week().pdvCount);await A.click('#decreasePdv');await A.waitForTimeout(80);
T('destravada: PDV − funciona',await A.evaluate(()=>week().pdvCount)===p-1);
await A.click('[data-suggest-off]');t=await caixa();T('destravada: Sugerir folgas pergunta',/Sugerir folgas nesta semana/.test(t),t);
/* número do 1º PDV vale para todas as semanas */
await trava([0]);await A.fill('#pdvInicio','5');await A.press('#pdvInicio','Enter');await A.waitForTimeout(150);t=await caixa();
T('1º PDV com semana travada pergunta e o Cancelar volta',/também nas travadas \(1\)/.test(t)&&await A.evaluate(()=>pdvInicio()===1&&document.getElementById('pdvInicio').value==='1'),t);
await trava([]);await A.fill('#pdvInicio','5');await A.press('#pdvInicio','Enter');await A.waitForTimeout(150);
T('1º PDV sem semana travada muda direto',await A.evaluate(()=>pdvInicio()===5));
T('sem erro de código',!errs.length,errs.join(' | '));await b.close()})();
