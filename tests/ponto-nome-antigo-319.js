/* build 319: nome escrito de outro jeito em dias antigos (ou em outro setor) não pode esconder a batida de hoje */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-24T18:50:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';
 const monta=(k,N)=>{state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}N.forEach((n,i)=>roster()[i].name=n);sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado']}))};
 monta('loja-deposito',['Julia Dias da Rocha','Marcos Lima','Rita Melo']);monta('padaria',['Gena dos Santos','Paula Reis']);monta('horti-fruit',['Nadia Souza','Olavo Pires']);
 const V=[423,663,784,1046],S=state.sectors;
 /* dias antigos com o nome de outro jeito; Marcos era do Horti */
 S['loja-deposito'].ponto={'2026-11-30':{'Julia Dias Da Rocha':V,'Marcos Lima':V},'2026-12-23':{'Julia Dias da Rocha':V,'Marcos Lima':V},'2026-12-24':{'Julia Dias da Rocha':V,'Marcos Lima':V}};
 S['padaria'].ponto={'2026-11-30':{'GENA DOS SANTOS':V,'Paula  Reis':V},'2026-12-24':{'Gena dos Santos':V,'Paula Reis':V}};
 S['horti-fruit'].ponto={'2026-11-28':{'Marcos Lima':V},'2026-12-24':{'Nadia Souza':V}};
 S['loja-deposito'].ponto['2026-11-30']['Rita Melo']=V;S['horti-fruit'].ponto['2026-12-23']={'Olavo Pires':V};
 ['loja-deposito','padaria','horti-fruit'].forEach(k=>S[k].pontoInfo={lido:'2026-12-24T21:50:00Z',gerado:{dia:'2026-12-24',min:1114},arquivo:'a.txt',empresa:'X'});
 state.selectedSector='loja-deposito';state.selectedWeek=3;render()});
await A.evaluate(()=>pontoPainel.abre());await A.waitForTimeout(500);
const r=await A.evaluate(()=>{const X=pontoPainel.estado._ptCache.A,d='2026-12-24';return {bat:Object.keys(X.bat).filter(p=>X.bat[p][d]).sort(),esc:Object.keys(X.esc).filter(p=>X.esc[p][d]).sort()}});
T('todo mundo que bateu hoje aparece com batida, no setor da escala',r.bat.join()==='horti-fruit|Nadia Souza,loja-deposito|Julia Dias da Rocha,loja-deposito|Marcos Lima,padaria|Gena dos Santos,padaria|Paula Reis',r.bat.join());
const al=await A.evaluate(()=>{const h=[...document.querySelectorAll('*')].find(x=>x.shadowRoot&&x.shadowRoot.querySelector('#ptBusca'));return [...h.shadowRoot.querySelectorAll('.pp-i')].map(x=>x.textContent).filter(t=>/Não chegou/.test(t))});
T('só quem não bateu aparece em "Não chegou"',al.length===2&&/Olavo/.test(al.join())&&/Rita/.test(al.join()),al.join(' | '));
T('sem erros de página',!errs.length,errs.join('; '));
await b.close()})();
