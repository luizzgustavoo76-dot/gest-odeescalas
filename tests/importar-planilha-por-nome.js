/* build 259: importar planilha casa pelo nome — ninguém troca de escala, ninguém é tirado, semana travada não muda, e avisa antes */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const NOMES=['Ana Souza','Bia Lima','Carla Reis','Dani Costa','Eva Melo','Fabi Rocha','Kauanny Proencio Vicente','Kelyn Soares'];
await A.evaluate((NOMES)=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(8)}
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,k)=>{e.name=NOMES[k];e.station='caixa';e.pdv=k+1;e.offDays=[DAYS[1+((k+wi)%6)][0]];e.sundayWork=(k+wi)%2===0}));
 NOMES.forEach((n,k)=>{roster()[k].name=n;roster()[k].station='caixa'});
 state.selectedWeek=0;sector().weeks[0].activeCount=8;render();
 state.selectedWeek=1;render();document.getElementById('lockWeekBtn').click();state.selectedWeek=0;render()},NOMES);
const foto=()=>A.evaluate(()=>{const o={};sector().weeks.forEach((w,wi)=>w.employees.forEach(e=>{o[wi+'|'+e.name.split(' ')[0]]=JSON.stringify([e.offDays,e.pdv,e.sundayWork,e.shift])}));return o});
const antes=await foto();
/* planilha em outra ordem, com "Kauany" (um n), sem a Kelyn e com uma nova */
const L=[['Fabi Rocha'],['Carla Reis'],['Ana Souza'],['Eva Melo'],['Kauany Proencio Vicente'],['Dani Costa'],['Bia Lima'],['Nova Pessoa']].map(([n])=>({name:n,restricted:false,post:{station:'caixa'}}));
const txt=await A.evaluate((L)=>textoPlanoImportacao(planoImportacao('frente-caixa',L)),L);
T('alerta: 7 continuam com a escala delas',/7 já estão no app/.test(txt),txt);
T('alerta: nome atualizado Kauanny → Kauany',/Kauanny Proencio Vicente → Kauany Proencio Vicente/.test(txt));
T('alerta: avisa quem não veio (Kelyn) e que continua',/NÃO vieram na planilha.*Kelyn Soares/.test(txt));
T('alerta: avisa a semana travada',/Semana 2 travada/.test(txt));
T('alerta: avisa quem entra',/Entram 1 novas: Nova Pessoa/.test(txt));
await A.evaluate((L)=>aplicarPlanilha({bySector:{'frente-caixa':L},warn:[]}),L);
const dep=await foto();
const mudou=Object.keys(antes).filter(k=>!k.startsWith('1|')&&dep[k.replace('Kauanny','Kauany')]!==undefined&&dep[k]!==undefined&&dep[k]!==antes[k]);
T('ninguém trocou de folga/PDV/domingo com outra pessoa',mudou.length===0,mudou.join(' '));
T('Kauanny virou Kauany com a mesma escala',['0','2','3'].every(w=>dep[w+'|Kauany']===antes[w+'|Kauanny']));
T('Kelyn continua no app e na escala',await A.evaluate(()=>sector().weeks.every(w=>w.employees.some(e=>e.name==='Kelyn Soares'))));
T('semana travada não mudou (só o nome)',['Ana','Bia','Carla','Dani','Eva','Fabi','Kelyn'].every(n=>dep['1|'+n]===antes['1|'+n])&&dep['1|Kauany']===antes['1|Kauanny']);
T('semana travada não recebeu a nova',await A.evaluate(()=>!sector().weeks[1].employees.some(e=>e.name==='Nova Pessoa')));
T('nova entrou nas semanas não travadas',await A.evaluate(()=>[0,2,3].every(i=>sector().weeks[i].employees.some(e=>e.name==='Nova Pessoa'))));
T('lista com 9 nomes na mesma ordem de antes + nova no fim',await A.evaluate(()=>roster().slice(0,9).map(r=>r.name.split(' ')[0]).join(','))==='Ana,Bia,Carla,Dani,Eva,Fabi,Kauany,Kelyn,Nova');
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
