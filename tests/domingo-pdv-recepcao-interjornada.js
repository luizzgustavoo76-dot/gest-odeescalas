const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2027-01-05T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// 0-7 caixa (0-3 manhã, 4-7 noite, PDV 1-4 divididos: 0 e 4 no PDV 1, etc.), 8-9 fiscal, 10-11 recepção
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2027-01-10';setActive(12);replicate('team');const s=sector();s.pdvSunday=[];
 const st=[...Array(8).fill('caixa'),'fiscal','fiscal','recepcao','recepcao'];
 s.weeks.forEach(w=>{w.pdvCount=13;w.shifts=[{name:'1º turno',start:'07:40',lunchStart:'11:00',lunchEnd:'13:00',end:'18:04',color:'#d12d32'},{name:'2º turno',start:'11:40',lunchStart:'15:00',lunchEnd:'17:00',end:'22:04',color:'#245da8'}];
  w.employees.forEach((e,k)=>{e.station=st[k];roster()[k].station=st[k];e.shift=(k<8?(k<4?0:1):k%2);e.pdv=k<8?(k%4)+1:0;e.sundayWork=false;e.offDays=['quarta']})});
 render()});
// 1) PDV no domingo: a 0 (manhã) e a 4 (noite) dividem o PDV 1 na semana e trabalham juntas no domingo
const p=await A.evaluate(()=>{const w=sector().weeks[1];state.selectedWeek=1;[0,4,1].forEach(k=>{w.employees[k].sundayWork=true;w.employees[k].offDays=['segunda','terça']});w.employees[9].sundayWork=true;w.employees[10].sundayWork=true;render();
 return sundayCaixa().map(e=>sundayStationText(e))});
T('domingo: ninguém repete PDV (quem divide PDV na semana vai para um livre)',new Set(p).size===p.length,p.join(' | '));
// 2) recepção sem ninguém na terça
const r=await A.evaluate(()=>{state.selectedWeek=1;const w=week();w.employees[11].offDays=['terça'];w.employees[10].offDays=['segunda','terça'];render();
 const l=issues(),i=l.findIndex(t=>/sem Recepção o dia inteiro/.test(t));const txt=l[i];aplicaCorrecao(Object.keys(FIXES).find(k=>FIXES[k]===l.fix[i])||'');
 return {txt,fix:l.fix[i],depois:issues().filter(t=>/sem Recepção/.test(t)),o10:w.employees[10].offDays,o11:w.employees[11].offDays}});
T('acusa "terça sem Recepção o dia inteiro"',/^Ter \d\d\/\d\d sem Recepção o dia inteiro: Colaboradora e Colaboradora folgam no mesmo dia/.test(r.txt||''),r.txt);
T('tem correção',!!(r.fix&&r.fix.k==='postoVazio'));
await A.evaluate(()=>{state.selectedWeek=1;const l=issues();const i=l.findIndex(t=>/sem Recepção/.test(t));if(i>=0)corrigePostoVazio(1,'recepcao',l.fix[i].dia);render()});
const r2=await A.evaluate(()=>{state.selectedWeek=1;return {d:issues().filter(t=>/sem Recepção/.test(t)),o10:week().employees[10].offDays,o11:week().employees[11].offDays}});
T('depois de corrigir, a recepção tem alguém todo dia',r2.d.length===0&&!(r2.o10.includes('terça')&&r2.o11.includes('terça')),JSON.stringify(r2));
// 3) interjornada: a 5 (noite, sai 22:04 no sábado) trabalha o domingo seguinte às 07:40
const j=await A.evaluate(()=>{const ws=sector().weeks;ws[1].employees[5].offDays=['quarta'];ws[2].employees[5].sundayWork=true;ws[2].employees[5].offDays=['segunda','terça'];
 state.selectedWeek=2;render();const l=issues(),i=l.findIndex(t=>/art\. 66/.test(t));return {txt:l[i],fix:l.fix[i]}});
T('acusa descanso menor que 11h entre sábado e domingo, com a solução',/sai sábado .* às 22:04 e entra domingo .* às 07:40 — só 9h36 de descanso .* entrar às 09:04 no domingo, sair às 20:40 no sábado/.test(j.txt||''),j.txt);
await A.evaluate(()=>{corrigeInterjornada(2,5);state.selectedWeek=2;render()});
const j2=await A.evaluate(()=>({d:issues().filter(t=>/art\. 66/.test(t)),n:sector().weeks[2].employees.filter(e=>e.sundayWork).length,e5:sector().weeks[2].employees[5].sundayWork}));
T('Corrigir troca o domingo com uma colega e some o erro',j2.d.length===0&&!j2.e5&&j2.n>=1,JSON.stringify(j2));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
