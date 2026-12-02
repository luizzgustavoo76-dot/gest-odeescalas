const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.settings.maxSeguidos=6;state.baseMonday='2026-11-22';state.selectedWeek=0;setActive(12);const ps=sundayPosts();ps.filter(p=>p!=='caixa').forEach((p,k)=>{[8+2*k,9+2*k].forEach(i=>{roster()[i].station=p;week().employees[i].station=p})});
 week().employees.forEach(e=>{e.sundayWork=false;e.offDays=[]});sector().weeks.slice(1).forEach(w=>{w.employees=[]});render()});
await A.click('[data-complete]');await A.waitForTimeout(500);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(500)}
// (teste da virada no limite da lei: 6 dias; o padrão das contas é 5)
// força uma virada difícil: quem folgou domingo 13/12 e trabalhou o resto da semana 4 até sábado (6 dias seguidos no fim)
const info=await A.evaluate(()=>{const ws=sector().weeks;const i=ws[3].employees.findIndex(e=>!e.sundayWork);ws[3].employees[i].offDays=['segunda'];render();
 return {i,ultDomTrab:ws[3].employees.map(e=>e.sundayWork),errosAntes:(()=>{let n=0;for(let k=0;k<4;k++){state.selectedWeek=k;n+=issues().length}state.selectedWeek=0;return n})()}});
T('ciclo atual montado sem erros',info.errosAntes===0,String(info.errosAntes));
const ant=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.shift,e.station]))));
await A.click('#cicloNext');await A.waitForTimeout(300);await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(800);
const r=await A.evaluate(()=>{const ws=sector().weeks,out={};
 out.base=state.baseMonday;
 out.natal=ws.some((w,wi)=>w.employees.some(e=>e.offDays.some(d=>closedDay(d,wi))));
 out.folgasRuins=[];ws.forEach((w,wi)=>{state.selectedWeek=wi;w.employees.forEach(e=>{if(!ausSemana(e,wi)&&(w.model==='6x1'?effOff(e,wi).length<1:effOff(e,wi).length!==2))out.folgasRuins.push(wi+':'+e.name+':'+e.offDays+':'+e.sundayWork)})});state.selectedWeek=0;out.folgasOk=!out.folgasRuins.length;
 let n=0;const lista=[];for(let k=0;k<4;k++){state.selectedWeek=k;const l=issues();n+=l.length;lista.push(...l)}state.selectedWeek=0;out.erros=n;out.lista=lista.slice(0,4);
 out.seq=compliance().filter(x=>/dias seguidos/.test(x.text)).map(x=>x.text);
 out.toast=document.getElementById('toast').textContent;
 out.prim=ws[0].employees.map(e=>e.sundayWork);
 return out});
T('foi para o ciclo 20/12 a 16/01',r.base==='2026-12-20');
T('ninguém com folga no Natal (25/12) nem no Ano-Novo (01/01)',!r.natal);
T('todo mundo com as folgas certas em todas as semanas',r.folgasOk,r.folgasRuins.join(' | '));
T('quem trabalhou o último domingo (13/12) folga o primeiro (20/12)',info.ultDomTrab.every((t,k)=>!t||!r.prim[k]));
T('ninguém passa de 6 dias seguidos, nem na virada do ciclo',r.seq.length===0,r.seq.join(' | '));
T('ciclo novo sem erros',r.erros===0,r.lista.join(' | '));
T('a mensagem fala que partiu da última semana e dos erros',/a partir da última semana do anterior/.test(r.toast)&&/Sem erros|não tem como arrumar/.test(r.toast),r.toast);
T('postos continuam os mesmos',await A.evaluate((ant)=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>e.station)))===JSON.stringify(JSON.parse(ant).map(w=>w.map(x=>x[1]))),ant));
{const q=await A.evaluate((ant)=>{const a=JSON.parse(ant)[3],w=sector().weeks[0].employees;const cnt=(l)=>{const o={};l.forEach(([sh,st])=>{o[st]=o[st]||[0,0,0,0];o[st][sh]++});return JSON.stringify(o)};return {a:cnt(a),n:cnt(w.map(e=>[e.shift,e.station])),ps:JSON.stringify(sector().postShifts),rod:sector().rodizio,mesmas:cnt(a)===cnt(w.map(e=>[e.shift,e.station])),girou:w.some((e,i)=>e.shift!==a[i][0])}},ant);
T('semana 1 do ciclo novo gira a partir da última semana do anterior',q.girou,JSON.stringify(q))}
// a regra dos 6 dias enxerga o fim do ciclo anterior
const v=await A.evaluate(i=>{const w=sector().weeks[0],e=w.employees[i];const antes=diasAntesDoCiclo(i);e.sundayWork=true;e.offDays=['sexta','sábado'];render();const t=compliance().find(x=>/dias seguidos/.test(x.text)&&x.text.startsWith(roster()[i].name+':'));return {antes,t:t&&t.text}},info.i);
T('fim do ciclo anterior conta na sequência (aviso "contando o fim do ciclo anterior")',v.antes===5&&/contando o fim do ciclo anterior/.test(v.t||''),JSON.stringify(v));
// voltar continua como antes
await A.click('#cicloPrev');await A.waitForTimeout(600);
T('voltar ao ciclo anterior funciona como antes',await A.evaluate(()=>state.baseMonday==='2026-11-22'));
// ciclo já feito (guardado): ▶ abre como está, sem perguntar e sem gerar de novo
await A.evaluate(()=>{const s=sector();const c=s.ciclos.find(x=>x.inicio==='2026-12-20');c.semanas[1].employees[0].offDays=['sexta','sábado'];c.semanas[0].travada={em:'x',foto:null};});
await A.click('#cicloNext');await A.waitForTimeout(600);
T('▶ abre o ciclo guardado direto, sem opção de gerar de novo',!(await A.$('[data-e="novo"]'))&&await A.evaluate(()=>state.baseMonday==='2026-12-20'));
T('o ciclo guardado volta exatamente como estava (folgas e cadeado)',await A.evaluate(()=>sector().weeks[1].employees[0].offDays.join()==='sexta,sábado'&&!!sector().weeks[0].travada));
await A.evaluate(()=>{delete sector().weeks[0].travada});
// "Avançar para o próximo ciclo" com o próximo já guardado também só abre
await A.click('#cicloPrev');await A.waitForTimeout(600);
await A.evaluate(()=>{document.querySelector('[data-tab="gen"]').click();document.getElementById('cicloAvancar').click()});await A.waitForTimeout(600);
T('"Avançar" com o próximo ciclo já feito abre ele sem refazer',await A.evaluate(()=>state.baseMonday==='2026-12-20'&&sector().weeks[1].employees[0].offDays.join()==='sexta,sábado'));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
