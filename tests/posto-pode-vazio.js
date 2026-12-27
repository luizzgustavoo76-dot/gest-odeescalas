// Aba Regras → "Pode ficar sem ninguém no dia (folga junta)": posto liberado (ex.: Depósito com folga fixa no sábado) não gera o alerta de posto vazio
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-01T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// Loja e Depósito: 4 na Reposição e 2 no Depósito, os dois do Depósito de folga no sábado
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='loja-deposito';setActive(6);replicate('team');
 const st=['reposicao','reposicao','reposicao','reposicao','deposito','deposito'],off=[['segunda'],['terça'],['quarta'],['quinta'],['sábado'],['sábado']];
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station=st[i];roster()[i].station=st[i];e.offDays=[...off[i]];e.sundayWork=false}));state.selectedWeek=0;render()});
const vazio=()=>A.evaluate(()=>errosQueSobraram().filter(x=>/sem Depósito o dia inteiro/.test(x)).length);
T('sem a opção: acusa Depósito vazio no sábado',(await vazio())>0);
await A.click('.tab[data-tab="rules"]');await A.evaluate(()=>document.querySelectorAll('[data-panel=rules] .fechado>.regra-head').forEach(h=>h.click()));await A.waitForTimeout(300);
T('Regras mostra "Pode ficar sem ninguém no dia" no Depósito',await A.evaluate(()=>!!document.querySelector('[data-rule-vazio="deposito"]')));
await A.click('[data-rule-vazio="deposito"]');await A.waitForTimeout(300);
T('opção gravada na semana aberta (build 260)',await A.evaluate(()=>JSON.stringify(week().regrasPosto.podeVazio)==='["deposito"]'&&!podeVazio('deposito',sector().weeks[1])));
await A.evaluate(()=>{window.askConfirm=async()=>true;document.querySelector('[data-replicate="postos"][data-alvo="todas"]').click()});await A.waitForTimeout(300);
T('"Em todas as semanas" leva para as 4 semanas',await A.evaluate(()=>sector().weeks.every(w=>podeVazio('deposito',w))));
T('com a opção: o alerta de Depósito vazio some',(await vazio())===0);
T('as folgas do Depósito continuam no sábado',await A.evaluate(()=>week().employees.slice(4,6).every(e=>e.offDays.join()==='sábado')));
// Sugerir folgas: com o Depósito preferindo o sábado (evitar os outros dias), sem a opção ele separa os dois; com a opção, os dois ficam no sábado
await A.evaluate(()=>{sector().weeks.forEach(w=>delete w.regrasPosto);regraDoSetor().podeVazio=['deposito']});
const sugere=()=>A.evaluate(()=>{regraDoSetor().avoidDays={deposito:['segunda','terça','quarta','quinta','sexta']};const w=JSON.parse(JSON.stringify(week()));w.employees.forEach(e=>{e.offDays=[];e.folgaFixa=[]});suggestOffFor(w);return w.employees.slice(4,6).map(e=>e.offDays.join('+')).join(' | ')});
T('com a opção: Sugerir folgas deixa os dois do Depósito no sábado',(await sugere())==='sábado | sábado',await sugere());
await A.evaluate(()=>{regraDoSetor().podeVazio=[]});
const sep=await sugere();
T('sem a opção: Sugerir folgas separa as folgas do Depósito',sep.split(' | ')[0]!==sep.split(' | ')[1],sep);
await A.evaluate(()=>{regraDoSetor().podeVazio=['deposito'];delete regraDoSetor().avoidDays;render()});
// Reposição não foi liberada: continua com a regra
T('posto não marcado continua com a regra',await A.evaluate(()=>!podeVazio('reposicao')&&podeVazio('deposito')));
// marcar "Não folgam no mesmo dia" no Depósito desmarca a liberação (as duas se excluem)
await A.click('[data-rule-nso="deposito"]');await A.waitForTimeout(300);
T('"Não folgam no mesmo dia" desliga "Pode ficar sem ninguém"',await A.evaluate(()=>!podeVazio('deposito')&&noSameOff().includes('deposito')));
T('e o alerta de Depósito vazio volta',(await vazio())>0);
await A.click('[data-rule-vazio="deposito"]');await A.waitForTimeout(300);
T('e marcar de novo tira o Depósito de "Não folgam no mesmo dia"',await A.evaluate(()=>podeVazio('deposito')&&!noSameOff().includes('deposito')));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
