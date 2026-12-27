/* build 324: na Semana 1, "Continuar os turnos do ciclo anterior" (aba Turnos) e "Copiar as regras do ciclo anterior" (aba Regras) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR',deviceScaleFactor:process.env.PRINT?2:1})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-26T14:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const N=['Ana Lima','Bia Souza','Carla Dias','Dora Melo','Eva Reis','Fabi Cruz','Gina Paz','Hilda Rocha'];
/* ciclo de 06/12 com turnos antigos → cria o ciclo de 03/01 → volta a dezembro, muda os turnos e admite 1 pessoa → abre janeiro de novo */
const monta=(rod,pp)=>A.evaluate(([N,rod,pp])=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state=newState();state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.roster={};
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(7);setShiftCount(2)}state.selectedWeek=0;
 const st=['caixa','caixa','caixa','caixa','fiscal','fiscal','recepcao'];st.forEach((p,i)=>{roster()[i].name=N[i];roster()[i].station=p});
 sector().rodizio=rod;sector().postShifts={caixa:[2,2],fiscal:[1,1],recepcao:[1,0]};if(pp)setPorPosto(true);
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station=st[i];e.offDays=[WD[i%5],WD[(i+2)%5]]}));render();avancaCiclo();
 const jan=JSON.stringify(sector().weeks.map(w=>w.shifts.map(s=>s.start)));
 voltaCiclo('2026-12-06');
 sector().weeks.forEach((w,wi)=>{w.autoAlmoco=false;w.shifts.forEach(s=>{const c=mins(s.start)<540;s.start=c?'07:45':'09:16';s.lunchStart=c?'11:30':'13:30'});normalizeWeek(w);w.sundayPostMin={caixa:3,fiscal:1};w.regrasPosto={avoidDays:{caixa:['sexta','sábado']},podeVazio:['recepcao']}});
 state.selectedWeek=3;addEmployee('caixa',N[7],false);applyPostPlan(true);sector().weeks.forEach(w=>w.travada={em:'x',foto:fotoSemana(w)});state.selectedWeek=0;render();
 voltaCiclo('2027-01-03');render();return jan},[N,rod,pp]);
const entendi=()=>A.click('.ask-overlay button:has-text("Entendi")');
const est=()=>A.evaluate(()=>sector().weeks.map(w=>({h:w.shifts.map(s=>(s.posto||'')+s.start+'/'+s.lunchStart),e:w.employees.map(e=>({n:e.name,p:e.station,t:w.shifts[e.shift].start,tp:w.shifts[e.shift].posto,off:e.offDays.join(),dom:e.sundayWork}))})));
const dez=()=>A.evaluate(()=>{const w=sector().ciclos.find(c=>c.inicio==='2026-12-06').semanas[3];return w.employees.map(e=>w.shifts[e.shift].start)});
for(const pp of [false,true])for(const rod of ['semanal','mensal','nenhum']){const q=(pp?'por posto, ':'gerais, ')+rod+': ';
 await monta(rod,pp);const a=await est(),d=await dez(),ciclosAntes=await A.evaluate(()=>JSON.stringify(sector().ciclos));
 T(q+'montagem: janeiro nasceu com os turnos antigos',!a[0].h.join().includes('07:45')&&a[0].e.length===7&&d.length===8,a[0].h.join(' '));
 /* build 354: a pessoa admitida não está em janeiro, e o app avisa ao abrir */
 T(q+'ao reabrir janeiro, avisa quem não está nele',(await A.textContent('.ask-overlay')).includes(N[7]));await entendi();
 await A.click('.tab[data-tab="shifts"]');await A.click('#continuaTurnos');await A.waitForSelector('.cont-box');
 const tx=await A.textContent('.cont-box');
 T(q+'pergunta antes, com horários e quem entra',/Tem certeza/.test(tx)&&/07:45/.test(tx)&&/Hilda Rocha/.test(tx));
 if(process.env.PRINT&&pp&&rod==='semanal')await A.screenshot({path:process.env.PRINT+'/turnos-pc.png'});
 T(q+'nada muda com a janela aberta',JSON.stringify(await est())===JSON.stringify(a));
 T(q+"a tabela mostra as 4 semanas sem rolar para o lado",await A.evaluate(()=>{const t=document.querySelector(".cont-tab");return t.scrollWidth<=t.clientWidth+1}));
 await A.click('.cont-box [data-a="0"]');T(q+'Cancelar não muda nada',JSON.stringify(await est())===JSON.stringify(a));
 await A.click('#continuaTurnos');await A.click('.cont-box [data-a="1"]');await A.waitForTimeout(300);
 const n=await est();
 T(q+'horários da última semana nas 4 semanas (com o almoço)',n.every(w=>w.h.every(h=>/07:45\/11:30|09:16\/13:30/.test(h))),n[0].h.join(' '));
 T(q+'folgas e domingos de quem já estava não mudam',n.every((w,k)=>a[k].e.every((e,i)=>e.off===w.e[i].off&&e.dom===w.e[i].dom&&e.n===w.e[i].n)));
 T(q+'sem marcar a opção, ninguém entra',n.every(w=>w.e.length===7));
 T(q+'cada pessoa num turno do próprio posto',!pp||n.every(w=>w.e.every(e=>e.p===e.tp)));
 const cx=n.map(w=>w.e.filter(e=>e.p==='fiscal').map(e=>e.t)),dx=d.slice(4,6),troca=x=>x.map(t=>t==='07:45'?'09:16':'07:45').join(),ig=x=>x.join();
 const esp=rod==='semanal'?[troca(dx),ig(dx),troca(dx),ig(dx)]:rod==='mensal'?Array(4).fill(troca(dx)):Array(4).fill(ig(dx));
 T(q+'rodízio segue de onde parou',cx.map(ig).join('|')===esp.join('|'),dx.join()+' → '+cx.map(ig).join(' | '));
 if(rod==='nenhum')T(q+'todos no turno em que terminaram',n.every(w=>w.e.map(e=>e.t).join()===d.slice(0,7).join()));
 T(q+'ciclo de dezembro guardado não muda',await A.evaluate(()=>JSON.stringify(sector().ciclos))===ciclosAntes);
 await A.evaluate(()=>{undoGenerate()});await A.waitForTimeout(300);const ok=await A.$('.ask-overlay [data-a="1"]');if(ok)await ok.click();await A.waitForTimeout(300);
 T(q+'Desfazer volta tudo',JSON.stringify(await est())===JSON.stringify(a));
}
/* incluir quem falta: opção à parte, desmarcada */
await monta('semanal',true);await entendi();{const a=await est();await A.click('#continuaTurnos');T('incluir: vem desmarcado',!(await A.isChecked('#contIncluir')));await A.check('#contIncluir');
 T('incluir: marcar só muda a prévia',/Hilda Rocha entra/.test(await A.textContent('.cont-tab'))&&JSON.stringify(await est())===JSON.stringify(a));
 await A.click('.cont-box [data-a="1"]');await A.waitForTimeout(300);const n=await est();
 T('incluir: entra uma vez em cada semana, com folgas e sem domingo',n.every(w=>w.e.length===8&&w.e[7].n==='Hilda Rocha'&&w.e[7].off&&!w.e[7].dom&&new Set(w.e.map(e=>e.n)).size===8));
 T('incluir: folgas e domingos dos outros iguais',n.every((w,k)=>a[k].e.every((e,i)=>e.off===w.e[i].off&&e.dom===w.e[i].dom&&e.n===w.e[i].n)))}
const oferece=async()=>{await A.evaluate(()=>{render();continuaTurnosDoCiclo()});const r=!!(await A.$('#contIncluir'));await A.click('.cont-box [data-a="0"]');return r};
await monta('semanal',true);await entendi();await A.evaluate(()=>{roster()[7].aus=[{tipo:'saiu',de:'2026-12-31',ate:'9999-12-31'}]});T('quem saiu da escala não é oferecido',!(await oferece()));
await monta('semanal',true);await entendi();await A.evaluate(()=>{roster()[0].name='HILDA ROCHA';sector().weeks.forEach(w=>w.employees[0].name='HILDA ROCHA')});T('quem já está aqui com o mesmo nome não é oferecido',!(await oferece()));
/* travada */
await monta('semanal',true);await entendi();await A.evaluate(()=>{const w=sector().weeks[2];w.travada={em:'x',foto:fotoSemana(w)};render()});
{const a=await est();await A.click('#continuaTurnos');await A.click('.cont-box [data-a="1"]');await A.waitForTimeout(300);const n=await est();
 T('semana travada fica igual e as outras mudam',JSON.stringify(a[2])===JSON.stringify(n[2])&&[0,1,3].every(k=>n[k].h[0].includes('07:45')))}
await monta('semanal',true);await entendi();await A.evaluate(()=>{const w=week();w.travada={em:'x',foto:fotoSemana(w)};render()});
{const a=await est();await A.evaluate(()=>{continuaTurnosDoCiclo()});await A.waitForTimeout(200);T('Semana 1 travada: não aplica',!(await A.$('.cont-box'))&&JSON.stringify(await est())===JSON.stringify(a));await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(o=>o.remove()))}
/* só na Semana 1 e só com ciclo anterior */
await monta('semanal',false);await entendi();await A.evaluate(()=>{state.selectedWeek=1;render()});
T('botões só na Semana 1',!(await A.$('#continuaTurnos'))&&!(await A.$('#copiaRegrasCiclo')));
await A.evaluate(()=>{state.selectedWeek=0;render()});T('na Semana 1 os dois aparecem',!!(await A.$('#continuaTurnos'))&&!!(await A.$('#copiaRegrasCiclo')));
/* regras */
{const a=await est();await A.click('.tab[data-tab="rules"]');await A.click('#copiaRegrasCiclo');await A.waitForSelector('.ask-box');const tx=await A.textContent('.ask-box');
 T('regras: pergunta com o que muda',/Tem certeza/.test(tx)&&/mínimo no domingo: 3/.test(tx),tx.slice(0,260));
 if(process.env.PRINT)await A.screenshot({path:process.env.PRINT+'/regras-pc.png'});
 await A.click('.ask-box [data-a="0"]');T('regras: Cancelar não muda',await A.evaluate(()=>sundayPostMin('caixa',week())!==3||!podeVazio('recepcao',week())));
 await A.click('#copiaRegrasCiclo');await A.click('.ask-box [data-a="1"]');await A.waitForTimeout(300);
 T('regras: copiadas nas 4 semanas',await A.evaluate(()=>sector().weeks.every(w=>sundayPostMin('caixa',w)===3&&podeVazio('recepcao',w)&&diasEvitar('caixa',w).join()==='sexta,sábado')));
 T('regras: a escala montada não muda',JSON.stringify(await est())===JSON.stringify(a));
 T('regras: já iguais, o botão some (build 331) e a função só avisa',!(await A.$('#copiaRegrasCiclo'))&&await A.evaluate(async()=>{await copiaRegrasDoCiclo();return !document.querySelector('.ask-overlay')}))}
if(process.env.PRINT){await monta('semanal',true);await entendi();await A.setViewportSize({width:390,height:844});await A.evaluate(()=>{continuaTurnosDoCiclo()});await A.waitForTimeout(300);await A.screenshot({path:process.env.PRINT+'/turnos-celular.png'})}
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());sector().ciclos=[];sector().planos={};render()});T('sem ciclo anterior guardado, não aparece',!(await A.$('#continuaTurnos')));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
