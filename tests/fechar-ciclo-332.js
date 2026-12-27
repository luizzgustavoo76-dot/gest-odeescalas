/* build 332: "Fechar ciclo" trava as 4 semanas de todos os setores sem mudar a escala; reabrir solta só o que o fechamento travou */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const abre=async(user,vp={width:1400,height:900})=>{const A=await (await b.newContext({viewport:vp})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
 await A.clock.setFixedTime(new Date('2026-12-27T12:00:00-03:00'));
 await A.addInitScript((u)=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'},{id:'u2',email:'g@g',papel:'gerente',nome:'Gerente'},{id:'u3',email:'s@s',papel:'gerente',nome:'Setor',setor:'padaria'}]}));window.__user=u;window.SEM_POPUP_RETORNO=1},user);
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
 await A.fill('#loginEmail',{u1:'a@a',u2:'g@g',u3:'s@s'}[user]);await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);return A};
const G=await abre('u2');
/* escala montada à mão; a Padaria tem os turnos fora de ordem e não é aberta antes de fechar */
await G.evaluate(()=>{state.baseMonday='2026-12-06';
 const D=['segunda','terça','quarta','quinta','sexta','sábado'];
 Object.keys(SECTORS).forEach((k,n)=>{state.selectedSector=k;setActive(8);sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.offDays=[D[(i+wi+n)%6],D[(i+wi+n+2)%6]];e.sundayWork=(i+wi)%4===0;e.shift=i%w.shifts.length}))});
 state.sectors['padaria'].weeks[1].shifts.reverse();
 state.selectedSector='frente-caixa';state.selectedWeek=1;render()});
/* o que o gerente vê: horário, folgas, domingo e PDV de cada pessoa em cada semana */
const ve=()=>G.evaluate(()=>JSON.stringify(Object.keys(SECTORS).map(k=>state.sectors[k].weeks.map(w=>w.employees.map(e=>[e.name,w.shifts[e.shift].start,w.shifts[e.shift].lunchStart,w.shifts[e.shift].end,[...e.offDays].sort(),!!e.sundayWork,e.pdv,e.station])))));
const travas=()=>G.evaluate(()=>Object.keys(SECTORS).map(k=>state.sectors[k].weeks.map(w=>w.travada?1:0).join('')).join(' '));
const passeia=()=>G.evaluate(()=>{const s=state.selectedSector;Object.keys(SECTORS).forEach(k=>{state.selectedSector=k;render()});state.selectedSector=s;render()});
const bt=()=>G.innerText('#fecharCicloBtn');
T('gerente vê o botão ao lado das datas',/Fechar ciclo/.test(await bt())&&await G.isVisible('#fecharCicloBtn'));
await G.click('#lockWeekBtn');await G.waitForTimeout(200);
const antes=await ve();
await G.click('#fecharCicloBtn');await G.waitForTimeout(200);
const p=await G.innerText('.ask-box');
T('pergunta antes e avisa da semana que não terminou',/Tem certeza\?/.test(p)&&/todos os setores/.test(p)&&/Semana 4 ainda não terminou/.test(p),p.slice(0,260));
await G.click('.ask-actions [data-a="0"]');await G.waitForTimeout(200);
T('Cancelar não trava nada',await travas()==='0100 0000 0000 0000 0000',await travas());
await G.click('#fecharCicloBtn');await G.click('.ask-actions [data-a="1"]');await G.waitForTimeout(300);
T('trava as 4 semanas dos 5 setores',await travas()==='1111 1111 1111 1111 1111',await travas());
T('botão vira "Ciclo fechado"',/🔒.*Ciclo fechado/s.test(await bt()),await bt());
T('continua no mesmo setor e na mesma semana',await G.evaluate(()=>state.selectedSector==='frente-caixa'&&state.selectedWeek===1));
T('fechar não muda a escala',await ve()===antes);
await passeia();
T('nem abrindo cada setor depois',await ve()===antes);
await G.evaluate(()=>{state.selectedSector='padaria';state.selectedWeek=2;render();corrigirTodos();applyPostPlan(true);render()});await G.waitForTimeout(200);
T('Corrigir e rodízio não mudam o ciclo fechado',await ve()===antes);
await G.waitForTimeout(1500);
T('fica salvo na nuvem em todos os setores',await G.evaluate(()=>Object.keys(SECTORS).every(k=>{const l=__db.escalas.find(r=>r.setor===k&&r.dono==='u2');return l&&l.dados.weeks.every(w=>w.travada)})));
/* reabrir */
await G.click('#fecharCicloBtn');await G.waitForTimeout(200);
const q=await G.innerText('.ask-box');
T('reabrir pergunta e diz o que continua travado',/Tem certeza\? Reabrir/.test(q)&&/Frente de Caixa semana 2/.test(q),q.slice(0,300));
await G.click('.ask-escolha [data-e="manter"]');await G.waitForTimeout(200);
T('"Manter fechado" não solta nada',await travas()==='1111 1111 1111 1111 1111');
await G.click('#fecharCicloBtn');await G.click('.ask-escolha [data-e="reabrir"]');await G.waitForTimeout(300);
T('reabre tudo menos a semana travada antes',await travas()==='0100 0000 0000 0000 0000',await travas());
await passeia();
T('reabrir não muda a escala',await ve()===antes);
T('botão volta a "Fechar ciclo"',/Fechar ciclo/.test(await bt()));
/* travado semana por semana também conta como fechado, e reabrir solta tudo */
await G.evaluate(()=>{Object.values(state.sectors).forEach(s=>s.weeks.forEach(w=>w.travada={em:'x'}));render()});
T('tudo travado à mão aparece como fechado',/Ciclo fechado/.test(await bt()));
await G.click('#fecharCicloBtn');await G.click('.ask-escolha [data-e="reabrir"]');await G.waitForTimeout(300);
T('e reabrir solta tudo',await travas()==='0000 0000 0000 0000 0000',await travas());
/* ciclo novo nasce aberto; o fechado continua fechado ao voltar */
await G.click('#fecharCicloBtn');await G.click('.ask-actions [data-a="1"]');await G.waitForTimeout(300);
const fechada=await ve();
await G.click('#cicloNext');await G.waitForTimeout(200);await G.click('.ask-actions [data-a="1"]');await G.waitForTimeout(1500);
T('o próximo ciclo nasce aberto',await G.evaluate(()=>state.baseMonday==='2027-01-03')&&/Fechar ciclo/.test(await bt())&&await travas()==='0000 0000 0000 0000 0000',await travas());
await G.click('#cicloPrev');await G.waitForTimeout(500);
T('◀ volta ao ciclo fechado, igual',/Ciclo fechado/.test(await bt())&&await ve()===fechada);
/* Alterar a data */
T('gerente não vê "Alterar a data"',await G.evaluate(()=>document.querySelector('.ciclo-avancado').hidden));
T('sem erros de página (gerente)',G.errs.length===0,G.errs.join(';'));
const A=await abre('u1');
T('"Alterar a data" saiu do topo',await A.evaluate(()=>!document.querySelector('.topbar .ciclo-avancado')&&!document.querySelector('.topbar #weekStart')));
await A.click('.tab[data-tab="gen"]');await A.click('.ciclo-avancado summary');
T('admin usa na aba Gerar',await A.isVisible('#genPanel #weekStart'));
await A.evaluate(()=>{const i=document.getElementById('weekStart');i.value='2026-11-04';i.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('e a data muda para o domingo',await A.evaluate(()=>state.baseMonday==='2026-11-01'&&document.getElementById('weekStart').value==='2026-11-01'));
T('sem erros de página (admin)',A.errs.length===0,A.errs.join(';'));
/* conta presa a um setor */
const S=await abre('u3');
await S.click('#fecharCicloBtn');await S.waitForTimeout(200);
T('conta de um setor: fala só do setor dela',/semanas de Padaria/.test(await S.innerText('.ask-box')),(await S.innerText('.ask-box')).slice(0,160));
await S.click('.ask-actions [data-a="1"]');await S.waitForTimeout(300);
T('conta de um setor: trava só o setor dela',await S.evaluate(()=>state.sectors['padaria'].weeks.every(w=>w.travada)&&!state.sectors['frente-caixa'].weeks.some(w=>w.travada))&&/Ciclo fechado/.test(await S.innerText('#fecharCicloBtn')));
/* celular: só o cadeado, sem estourar a largura */
const C=await abre('u2',{width:390,height:844});
T('celular: só o cadeado',await C.evaluate(()=>{const b=document.getElementById('fecharCicloBtn'),r=b.getBoundingClientRect();return getComputedStyle(b.querySelector('.tx-ciclo')).display==='none'&&r.right<=innerWidth&&r.width>=40&&!!b.getAttribute('aria-label')}));
T('celular: a página não passa da largura',await C.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
for(const w of [768,820,1366]){await C.setViewportSize({width:w,height:800});await C.waitForTimeout(150);T('topo cabe na tela em '+w+' px',await C.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
await b.close()})();
