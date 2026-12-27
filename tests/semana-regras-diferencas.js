/* Build 260: regras dos postos por semana, botões iguais ("Em todas as semanas" / "Nesta e nas próximas") e aviso de semana diferente */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.askConfirm=async()=>true;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st})});
 replicate('shifts','todas');state.selectedWeek=1;render()});await A.waitForTimeout(300);
T('semanas iguais: sem aviso',await A.evaluate(()=>document.getElementById('difSemana').hidden));
/* mínimo no domingo na Semana 2 */
await A.evaluate(()=>document.querySelector('.tab[data-tab=rules]').click());await A.waitForTimeout(150);
const mins0=await A.evaluate(()=>sector().weeks.map(w=>sundayPostMin('caixa',w)).join(','));
await A.evaluate(()=>{const b=document.querySelector('[data-spm="caixa"][data-d="1"]');b.click()});await A.waitForTimeout(150);
const mins1=await A.evaluate(()=>sector().weeks.map(w=>sundayPostMin('caixa',w)).join(','));
T('mínimo no domingo muda só a Semana 2',mins1.split(',')[1]===String(+mins0.split(',')[1]+1)&&mins1.split(',').filter((x,i)=>i!==1).join()===mins0.split(',').filter((x,i)=>i!==1).join(),mins0+' → '+mins1);
/* evitar folga e pode ficar vazio só na semana */
await A.evaluate(()=>{const c=document.querySelector('[data-rule-avoid="pacote|quarta"]');c.checked=!c.checked;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(100);
T('"Evitar folga em" muda só a Semana 2',await A.evaluate(()=>sector().weeks.map(w=>diasEvitar('pacote',w).includes('quarta')?1:0).join(''))==='0100');
await A.evaluate(()=>{const c=document.querySelector('[data-rule-vazio="recepcao"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(100);
T('"Pode ficar sem ninguém" muda só a Semana 2',await A.evaluate(()=>sector().weeks.map(w=>podeVazio('recepcao',w)?1:0).join(''))==='0100');
T('o Gerar da Semana 2 usa os dias a evitar dela',await A.evaluate(()=>evitaDia('pacote','quarta',sector().weeks[1])&&!evitaDia('pacote','quarta',sector().weeks[2])));
T('aba Regras explica o que é da semana e tem os 2 botões',await A.evaluate(()=>/Só da Semana 2/.test(document.getElementById('regrasSemanaTit').textContent)&&!!document.querySelector('[data-replicate="postos"][data-alvo="todas"]')&&!!document.querySelector('[data-replicate="postos"][data-alvo="prox"]')));
/* aviso */
let av=await A.evaluate(()=>{const e=document.getElementById('difSemana');return e.hidden?'':e.innerText});
T('aviso: Semana 2 diferente nas regras dos postos',/Semana 2 está diferente/.test(av)&&/regras dos postos/.test(av),av);
/* Nesta e nas próximas */
await A.evaluate(()=>document.querySelector('[data-replicate="postos"][data-alvo="prox"]').click());await A.waitForTimeout(300);
T('"Nesta e nas próximas" leva para as Semanas 3 e 4, não para a 1',await A.evaluate(()=>sector().weeks.map(w=>diasEvitar('pacote',w).includes('quarta')?1:0).join(''))==='0111');
av=await A.evaluate(()=>{const e=document.getElementById('difSemana');return e.hidden?'':e.innerText});
T('aviso agora só cita a Semana 1',/Semana 1 \(regras dos postos\)/.test(av)&&!/Semana 3/.test(av),av);
/* Igualar */
await A.evaluate(()=>document.querySelector('[data-dif-igualar]').click());await A.waitForTimeout(500);
T('"Igualar as outras semanas" copia para a Semana 1 e o aviso some',await A.evaluate(()=>sector().weeks.map(w=>diasEvitar('pacote',w).includes('quarta')?1:0).join('')==='1111'&&document.getElementById('difSemana').hidden));
/* turnos diferentes + Está certo assim */
await A.evaluate(()=>{sector().weeks[3].shifts[0].start='06:30';render()});await A.waitForTimeout(100);
av=await A.evaluate(()=>{const e=document.getElementById('difSemana');return e.hidden?'':e.innerText});
T('turno mudado na Semana 4 aparece no aviso',/Semana 4 \(turnos\)/.test(av),av);
await A.evaluate(()=>document.querySelector('[data-dif-ok]').click());await A.waitForTimeout(100);
T('"Está certo assim" esconde o aviso',await A.evaluate(()=>document.getElementById('difSemana').hidden));
/* equipe: botões na aba Equipe */
await A.evaluate(()=>{document.querySelector('.tab[data-tab=team]').click();setActive(10)});await A.waitForTimeout(150);
T('aba Equipe tem os 2 botões',await A.evaluate(()=>!!document.querySelector('#repEquipe [data-alvo="todas"]')&&!!document.querySelector('#repEquipe [data-alvo="prox"]')));
await A.evaluate(()=>document.querySelector('#repEquipe [data-alvo="todas"]').click());await A.waitForTimeout(300);
T('"Em todas as semanas" copia a quantidade',await A.evaluate(()=>sector().weeks.map(w=>w.activeCount).join(','))==='10,10,10,10');
T('aba Turnos tem os 2 botões (sem o botão antigo)',await A.evaluate(()=>!!document.querySelector('#repTurnos [data-replicate="shifts"][data-alvo="todas"]')&&document.querySelectorAll('[data-replicate="shifts"]').length===2));
await A.waitForTimeout(1500);
T('regras da semana salvas na nuvem',await A.evaluate(()=>{const r=__db.escalas.find(e=>e.setor==='frente-caixa');return r&&r.dados.weeks[2].regrasPosto&&r.dados.weeks[2].regrasPosto.avoidDays.pacote.includes('quarta')}));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
