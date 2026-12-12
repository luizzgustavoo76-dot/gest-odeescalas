/* Build 271: excluir colaboradora com semanas travadas → tira só das destravadas; as travadas não mudam */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(8)}
 sector().weeks.forEach(w=>w.employees.forEach((e,j)=>e.name='Pessoa '+(j+1)));
 sector().weeks[0].travada=true;sector().weeks[1].travada=true;sector().weeks[3].travada=true;state.selectedWeek=2;render()});
const antes=await A.evaluate(()=>JSON.stringify([0,1,3].map(i=>sector().weeks[i])));
await A.evaluate(()=>{removeEmployee(3)});await A.waitForTimeout(300);
const txt=await A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();return o?o.textContent:''});
/* build 273: a pergunta agora é "Tirar da Semana N" (da semana aberta em diante, sem as travadas) */
T('oferece tirar só da semana destravada',/Tirar da Semana 3/.test(txt)&&/Semana travada \(1, 2, 4\) não muda/.test(txt)&&!/Excluir de todas/.test(txt),txt.slice(0,200));
await A.evaluate(()=>[...document.querySelectorAll('.ask-overlay')].pop().querySelector('[data-e="daqui"]').click());await A.waitForTimeout(500);
const r=await A.evaluate(()=>({fora:foraSemana(sector().weeks[2].employees[3],2),dentro4:!foraSemana(sector().weeks[3].employees[3],3),
 n:sector().weeks.map(w=>w.employees.length),aus:roster()[3].aus,dom:sector().weeks[2].employees[3].sundayWork,
 trav:JSON.stringify([0,1,3].map(i=>sector().weeks[i]))}));
T('fora da Semana 3',r.fora&&!r.dom,JSON.stringify(r.aus));
T('continua na Semana 4 (travada) e ninguém foi apagado',r.dentro4&&r.n.every(x=>x===8),r.n.join(','));
T('semanas travadas não mudaram',r.trav===antes);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
