const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.evaluate(()=>window.TESTE_AUTO_OK=1);await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// 6 dias seguidos (folga dom+seg na sem 3; trabalha dom na sem 4 e folga ter): Ter..Dom..Seg = 7? monta exatamente 6
await A.evaluate(()=>{state.baseMonday='2026-11-22';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6);week().employees.forEach((e,k)=>{e.sundayWork=k%2===0;e.offDays=e.sundayWork?['segunda','terça']:['quarta']})}
 const ws=sector().weeks;ws[2].employees[1].sundayWork=false;ws[2].employees[1].offDays=['segunda'];ws[3].employees[1].sundayWork=true;ws[3].employees[1].offDays=['segunda','terça'];state.selectedWeek=0;render()});
const seq=()=>A.evaluate(()=>compliance().filter(x=>/dias seguidos/.test(x.text)&&x.text.startsWith(roster()[1].name+':')).map(x=>x.text));
T('padrão: 5 dias — 6 dias seguidos já é erro',(await seq()).length===1&&/regra da loja/.test((await seq())[0]),(await seq()).join('|'));
await A.evaluate(()=>{document.querySelector('[data-tab="regras"]')?.click()});
const op=await A.$$('[data-max-seg]');T('em Regras aparecem as 2 caixinhas',op.length===2);
T('vem marcada a de 5 (padrão)',await A.evaluate(()=>document.querySelector('[data-max-seg="5"]').checked&&!document.querySelector('[data-max-seg="6"]').checked));
T('botão Recalcular as semanas aparece com a contagem',await A.evaluate(()=>!!document.querySelector('[data-recalc-seg]')&&/1 <\/b>|<b>1<\/b>/.test(document.getElementById('seguidosPanel').innerHTML)));
await A.evaluate(()=>{document.querySelector('[data-recalc-seg]').click()});await A.waitForTimeout(300);
T('Recalcular resolve os dias seguidos',(await seq()).length===0,await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>[w.employees[1].sundayWork,w.employees[1].offDays]))));
T('Recalcular deixa Desfazer',await A.evaluate(()=>!!(state.undo&&state.undo[state.selectedSector])));
await A.evaluate(()=>{const c=document.querySelector('[data-max-seg="6"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('marcar 6 desmarca a de 5',await A.evaluate(()=>maxSeguidos()===6&&document.querySelector('[data-max-seg="6"]').checked&&!document.querySelector('[data-max-seg="5"]').checked));
await A.evaluate(()=>{const c=document.querySelector('[data-max-seg="6"]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('desmarcar as duas volta para o padrão (5)',await A.evaluate(()=>maxSeguidos()===5&&document.querySelector('[data-max-seg="5"]').checked));
/* build 297: semanas vindas do 6x1 viram 5x2 e o quadro continua */
await A.evaluate(()=>{sector().weeks.forEach(w=>w.model='6x1');normalize();render()});await A.waitForTimeout(200);
T('semanas vindas do 6x1 viram 5x2: limite 5 e o quadro continua',await A.evaluate(()=>maxSeguidos()===5&&sector().weeks.every(w=>w.model==='5x2')&&/Dias seguidos de trabalho/.test(document.querySelector('.regra[data-regra=seguidos]').textContent)));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
