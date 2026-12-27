/* build 257: etiqueta ao lado das configurações — "só da Semana N" ou "vale para as 4 semanas" */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';setActive(8);state.selectedWeek=1;render()});
const tag=(tab,titulo)=>A.evaluate(([tab,titulo])=>{document.querySelector('[data-tab='+tab+']').click();return new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>{const l=[...document.querySelectorAll('[data-panel='+tab+'] label')].find(x=>x.textContent.trim().startsWith(titulo));r(l&&l.querySelector('.escopo')?l.querySelector('.escopo').textContent:null)})))},[tab,titulo]);
/* aba Regras: em vez de etiqueta, cada regra fica num dos dois grupos */
const grupo=id=>A.evaluate(id=>document.querySelector('.regra[data-regra="'+id+'"]').closest('.regras-grupo').querySelector('.regras-titulo').textContent,id);
T('PDVs de cada turno: só da Semana 2',(await grupo('pdvTurno'))==='Só da Semana 2');
T('Regras não tem mais etiquetas',await A.evaluate(()=>!document.querySelector('[data-panel=rules] .escopo')));
T('Rodízio de turnos dos postos: só da semana (build 265)',/^só da Semana \d/.test(await tag('rotation','Rodízio de turnos dos postos')));
T('Quantidade de turnos: só da semana',(await tag('shifts','Quantidade de turnos'))==='só da Semana 2');
T('Horário de funcionamento: 4 semanas',(await grupo('func'))==='Vale sempre');
T('Dias seguidos: todos os setores',(await grupo('seguidos'))==='Vale sempre'&&await A.evaluate(()=>/todos os setores/.test(document.querySelector('[data-regra=seguidos] .regra-val').textContent)));
await A.evaluate(()=>{state.selectedWeek=3;render()});
T('troca o número da semana',(await grupo('pdvTurno'))==='Só da Semana 4');
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
