/* Build 264: limite de dias seguidos pelo modelo de cada semana. Antes, uma semana em 6x1 fazia o setor todo aceitar 7 dias
   e sumia o quadro "Dias seguidos" da aba Regras (caso Maria Luísa: 15 a 20/12 = 6 dias no 5x2 sem erro). */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const erroSeq=()=>A.evaluate(()=>compliance().filter(x=>/dias seguidos/.test(x.text)&&x.text.startsWith('Maria')).map(x=>x.level+': '+x.text).join(' | '));
await A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='padaria';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 const ws=sector().weeks;ws.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{e.name=k?'P'+k:'Maria Luísa';roster()[k].name=e.name;e.folgaFixa=[];e.sundayWork=(k+wi)%2===0;e.offDays=e.sundayWork?['quarta','quinta']:['sexta']})});
 /* Maria: domingo 13 trabalha, folga 14, trabalha 15–19 e domingo 20, folga 21 */
 const m=k=>ws[k].employees[0];m(0).sundayWork=false;m(0).offDays=['quarta'];m(1).sundayWork=true;m(1).offDays=['segunda','sábado'];m(2).sundayWork=true;m(2).offDays=['segunda','terça'];m(3).sundayWork=false;m(3).offDays=['sexta'];
 state.selectedWeek=1;render()});
T('base 5x2: sábado de folga, sem 6 dias seguidos',(await erroSeq())==='',await erroSeq());
await A.evaluate(()=>{sector().weeks[1].employees[0].offDays=['segunda','sábado'].slice(0,1);render()});
const so5x2=await erroSeq();
T('todo 5x2: 15 a 20 (6 dias) dá erro com limite 5',/^erro: Maria Luísa: 6 dias seguidos/.test(so5x2)&&/no máximo 5/.test(so5x2),so5x2);
/* uma semana em 6x1 (semana 4) não pode afrouxar as outras */
await A.evaluate(()=>{const w=sector().weeks[3];w.model='6x1';w.employees.forEach(e=>e.offDays=e.offDays.slice(0,1));render()});
const com6x1=await erroSeq();
T('com a Semana 4 em 6x1, as semanas 2–3 (5x2) continuam com limite 5',/^erro: Maria Luísa: 6 dias seguidos/.test(com6x1),com6x1);
await A.evaluate(()=>document.querySelector('.tab[data-tab=rules]').click());await A.waitForTimeout(200);
T('o quadro "Dias seguidos de trabalho" continua na aba Regras',await A.evaluate(()=>/Dias seguidos de trabalho/.test(document.getElementById('seguidosPanel').innerText)));
T('limite por semana: Semana 2 = 5, Semana 4 (6x1) = 7',await A.evaluate(()=>maxSeguidos(1)===5&&maxSeguidos(3)===7));
/* setor todo em 6x1: o quadro some */
await A.evaluate(()=>{sector().weeks.forEach(w=>w.model='6x1');render()});
T('setor todo em 6x1: quadro some',await A.evaluate(()=>document.getElementById('seguidosPanel').innerHTML===''));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
