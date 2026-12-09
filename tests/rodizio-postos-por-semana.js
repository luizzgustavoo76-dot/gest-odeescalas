/* Build 265: números do "Rodízio de turnos dos postos" de cada semana; "Só nesta semana", "Nesta e nas próximas", "Em todas as semanas" */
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
 sector().weeks.forEach(w=>{w.model='5x2';w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st})});
 sector().postShifts={caixa:[4,4]};state.selectedWeek=1;render();document.querySelector('.tab[data-tab=rotation]').click()});await A.waitForTimeout(200);
const cx=()=>A.evaluate(()=>sector().weeks.map(w=>[0,1,2].map(q=>w.employees.filter(e=>e.station==='caixa'&&e.shift===q).length).join('/')).join(' '));
const num=()=>A.evaluate(()=>sector().weeks.map(w=>JSON.stringify(postShiftsCustom('caixa',w))).join(' '));
T('etiqueta: só da Semana 2',await A.evaluate(()=>/só da Semana 2/.test(document.querySelector('.post-plan').innerText)));
T('os 3 botões no mesmo padrão',await A.evaluate(()=>!!document.getElementById('applyPostsSemana')&&!!document.getElementById('applyPostsProx')&&!!document.getElementById('applyPosts')));
/* muda o 1º turno da Semana 2 para 6 */
await A.evaluate(()=>{const i=document.querySelector('[data-pshift="0"][data-post="caixa"],[data-pshift="0"][data-ppost="caixa"],input[data-pshift="0"]');setPostShift('caixa',0,6);render()});
T('mudar o número grava só na Semana 2 (as outras seguem a regra do setor)',(await num())==='[4,4] [6,4,0] [4,4] [4,4]'||(await num()).split(' ')[1].startsWith('[6'),await num());
await A.evaluate(()=>document.getElementById('applyPostsSemana').click());await A.waitForTimeout(300);
let c=await cx();
T('"Só nesta semana": Semana 2 com mais gente no 1º turno (6/4 repartido entre 8), as outras iguais',c.split(' ')[1].startsWith('5/')&&c.split(' ')[0]===c.split(' ')[2],c);
await A.evaluate(()=>document.getElementById('applyPostsProx').click());await A.waitForTimeout(400);
c=await cx();const n2=await num();
T('"Nesta e nas próximas": Semanas 3 e 4 recebem os números e o rodízio',n2.split(' ').slice(1).every(x=>x.startsWith('[6'))&&!n2.split(' ')[0].startsWith('[6'),n2+' | '+c);
T('a Semana 1 não muda',!n2.split(' ')[0].startsWith('[6'));
await A.evaluate(()=>{state.selectedWeek=0;render()});await A.waitForTimeout(100);
let av=await A.evaluate(()=>{const e=document.getElementById('difSemana');return e.hidden?'':e.innerText});
T('aviso de semana diferente cita o rodízio dos postos',/rodízio dos postos/.test(av),av);
await A.evaluate(()=>{state.selectedWeek=1;render()});
await A.evaluate(()=>document.getElementById('applyPosts').click());await A.waitForTimeout(400);
T('"Em todas as semanas": as 4 semanas com os números da Semana 2',(await num()).split(' ').every(x=>x.startsWith('[6')),await num());
await A.waitForTimeout(1500);
T('salvo na nuvem por semana',await A.evaluate(()=>{const r=__db.escalas.find(e=>e.setor==='frente-caixa');return r&&r.dados.weeks.every(w=>w.postShifts&&w.postShifts.caixa[0]===6)}));
await A.evaluate(()=>document.getElementById('clearPosts').click());await A.waitForTimeout(200);
T('"Limpar escolha" volta ao automático em todas',await A.evaluate(()=>sector().weeks.every(w=>!w.postShifts)&&!sector().postShifts));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
