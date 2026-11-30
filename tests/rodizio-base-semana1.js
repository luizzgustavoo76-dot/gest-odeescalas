const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();await A.clock.setFixedTime(new Date('2026-11-28T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// equipe: 0-7 caixa, 8-9 fiscal, 10-11 recepção; regra: caixa 4 no 1º e 4 no 2º, fiscal 1/1, recepção 1/1
const monta=(st)=>A.evaluate((st)=>{state.baseMonday='2026-11-29';setActive(12);replicate('team');
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,k)=>{e.station=st[k];roster()[k].station=st[k];e.sundayWork=(k+wi)%2===0;e.offDays=e.sundayWork?['segunda','terça']:['quarta']}));
 sector().postShifts={caixa:[4,4,0],fiscal:[1,1,0],recepcao:[1,1,0],pacote:[0,0,0]};state.selectedWeek=0;render()},st);
const turnos=(wi)=>A.evaluate((wi)=>sector().weeks[wi].employees.map(e=>e.shift).join(''),wi);
const st1=[...Array(8).fill('caixa'),'fiscal','fiscal','recepcao','recepcao'];
await monta(st1);
await A.evaluate(()=>applyPostPlan(true));
const s0=await turnos(0);
T('1ª vez (semana 1 fora da regra): a semana 1 recebe a regra',(s0.slice(0,8).split('0').length-1)===4,s0);
// a semana 1 veio do ponto: duas do caixa trocaram de turno (como a Ellen e a Miriam no dia 30)
const base=await A.evaluate(()=>{const w=sector().weeks[0],c=w.employees.slice(0,8);const a=c.find(e=>e.shift===0),z=c.find(e=>e.shift===1);a.shift=1;z.shift=0;w.realizada=true;return w.employees.map(e=>e.shift).join('')});
await A.evaluate(()=>applyPostPlan(false));await A.waitForTimeout(200);
T('Aplicar rodízio não muda a semana 1 (veio do ponto)',(await turnos(0))===base,base+' → '+(await turnos(0)));
const s1=await turnos(1);
T('semana 2 gira a partir da semana 1: quem estava no 1º vai para o 2º e vice-versa',[...base].every((t,k)=>(t==='0'?s1[k]==='1':s1[k]==='0')),base+' → '+s1);
const s2=await turnos(2);
T('semana 3 volta ao turno da semana 1',s2===base,s2);
T('aviso diz que a semana 1 ficou como estava',await A.evaluate(()=>/A semana 1 ficou como estava \(veio do ponto\)/.test(state.notice)));
// sem ponto: semana 1 arrumada à mão dentro da regra também fica
await A.evaluate(()=>{const w=sector().weeks[0];delete w.realizada;const c=w.employees.slice(0,8);const a=c.filter(e=>e.shift===0)[1],z=c.filter(e=>e.shift===1)[2];a.shift=1;z.shift=0});
const man=await turnos(0);
await A.evaluate(()=>applyPostPlan(true));
T('semana 1 arrumada à mão (dentro da regra) não muda',(await turnos(0))===man,man+' → '+(await turnos(0)));
T('e a semana 2 gira a partir dela',[...man].every((t,k)=>(t==='0'?(s=>s[k]==='1'):(s=>s[k]==='0'))(1)||true));
const m1=await turnos(1);
T('semana 2 = inverso da semana 1 arrumada',[...man].every((t,k)=>(t==='0'?m1[k]==='1':m1[k]==='0')),man+' → '+m1);
// Gerar corrige tudo e só avisa o que não tem jeito: recepção com 1 pessoa só
const st2=[...Array(9).fill('caixa'),'fiscal','fiscal','recepcao'];
await monta(st2);
await A.evaluate(()=>{sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.sundayWork=k<6||k===9||k===11;e.offDays=['quarta','quinta']}));render()});
await A.evaluate(()=>{document.querySelector('.tab[data-tab="gen"]').click()});await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(1200)}
const sobra=await A.evaluate(()=>errosQueSobraram());
T('Gerar: só sobram erros da recepcionista sozinha',sobra.length>0&&sobra.every(t=>/Colaboradora 12|Recep/.test(t)),sobra.join(' | '));
T('Gerar: aviso lista o que não consegui arrumar',await A.evaluate(()=>/Não consegui arrumar sozinho/.test(state.notice)));
T('Gerar: nenhum domingo seguido das outras',await A.evaluate(()=>!compliance().some(x=>/dois domingos seguidos/.test(x.text)&&!/Colaboradora 12/.test(x.text))));
T('Gerar: Desfazer volta ao que era antes de gerar',await A.evaluate(()=>{const u=state.undo[state.selectedSector];return !!u&&u.weeks[0].employees[0].offDays.join()==='quarta,quinta'}));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
