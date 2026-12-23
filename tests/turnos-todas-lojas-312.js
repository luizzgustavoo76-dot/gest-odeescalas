/* build 312: Painel ADM → "Todos os turnos" — turnos de todas as lojas por setor, só leitura, com impressão */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
const turno=(nome,ini,alm,extra={})=>({name:nome,start:ini,lunchStart:alm,color:'#ccc',...extra});
const gente=l=>l.map(([name,shift,station,sundayWork],i)=>({id:i+1,name,shift,station,sundayWork:!!sundayWork,offDays:['segunda'],pdv:1}));
const setor=(shifts,emps,extra={},aus={})=>{const {semana={},...resto}=extra;return {weeks:[0,1,2,3].map(()=>JSON.parse(JSON.stringify({model:'5x2',activeCount:emps.length,shifts,employees:emps,...semana}))),_roster:emps.map(e=>({name:e.name,restricted:false,station:e.station,...(aus[e.name]?{aus:[aus[e.name]]}:{})})),...resto}};
const cfg=(rules={},base='2026-12-06')=>({baseMonday:base,settings:{semanaDom:true,weekClose:'21:00',rules}});
const P=[
 {id:'u1',email:'a@a',nome:'Chefe',papel:'admin'},
 {id:'pea',email:'p@x',nome:'Gerente Peabiru',papel:'usuario',cidade:'peabiru',ed:'2026-12-22T10:00:00Z'},
 {id:'ar1',email:'r@x',nome:'Conta Nova',papel:'usuario',cidade:'araruna',ed:'2026-12-23T10:00:00Z'},
 {id:'ar2',email:'s@x',nome:'Conta <b>Velha</b>',papel:'usuario',setor:'padaria',cidade:'araruna',ed:'2026-11-26T10:00:00Z'},
 {id:'ter',email:'t@x',nome:'Bloqueada',papel:'usuario',cidade:'terra-boa',ed:'2026-12-23T10:00:00Z',bloq:true}];
const linha=(dono,s,dados)=>({dono,setor:s,dados,atualizado_em:'v1'});
const escalas=[
 linha('pea','_config',cfg({padaria:{custom:[{k:'c_forno',name:'Forneiro'}],posts:['producao','atendimento','c_forno']}})),
 linha('pea','padaria',setor([turno('1º turno','07:00','12:00'),turno('2º turno','09:00','14:00')],gente([['ANA SILVA',0,'producao',1],['BIA <i>SOUZA</i>',1,'atendimento'],['CARLA LIMA',1,'c_forno'],['DORA FERIAS',0,'producao']]),{},{'DORA FERIAS':{tipo:'ferias',de:'2026-12-01',ate:'2027-01-10'}})),
 linha('ar1','_config',cfg()),
 linha('ar1','frente-caixa',setor([turno('1º turno','07:45','11:00',{posto:'caixa'}),turno('2º turno','09:20','13:00',{posto:'caixa'}),turno('1º turno','08:30','12:00',{posto:'fiscal'})],gente([['EVA',0,'caixa'],['FABI',1,'caixa',1],['GABI',2,'fiscal']]),{turnoPorPosto:true,pdvRevez:1})),
 linha('ar2','_config',cfg({},'2026-11-08')),
 linha('ar2','padaria',setor([turno('1º turno','06:00','11:00')],gente([['VELHA',0,'producao']]))),
 linha('ar2','horti-fruit',setor([turno('1º turno','06:00','11:00')],gente([['NAO MOSTRAR',0,'equipe']]))),
 linha('ter','_config',cfg()),linha('ter','padaria',setor([turno('1º turno','05:00','11:00')],gente([['BLOQ',0,'producao']])))];
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900},timezoneId:'America/Sao_Paulo'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-23T10:30:00-03:00'));
const sim=fs.readFileSync(__dirname+'/supabase-simulado.js','utf8').replace('ultima_edicao:null','ultima_edicao:x.ed||null,cidade:x.cidade||null');
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__db=JSON.parse(sessionStorage.getItem("mdb")||"null")||'+JSON.stringify({escalas,perfis:P})+';try{sessionStorage.getItem("mdb")||sessionStorage.setItem("mdb",JSON.stringify(window.__db))}catch(e){}\n'+sim}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(o=>o.remove()));
const foto=()=>A.evaluate(()=>JSON.stringify([state,window.cidadeConta||null,POST_NAMES,toastMudo]));
const nuvem=()=>A.evaluate(()=>JSON.stringify(__db.escalas));
const antes=await foto(),nAntes=await nuvem();
await A.click('#userMenuBtn');await A.click('#adminBtn');await A.waitForTimeout(400);
await A.evaluate(()=>{__calls.length=0});
await A.click('[data-aba=turnos]');await A.waitForTimeout(500);
const lojas=()=>A.evaluate(()=>[...document.querySelectorAll('.tl-loja')].map(d=>d.dataset.tlLoja).join());
T('uma conta por cidade, a mexida por último; sem cidade e bloqueada ficam de fora',await lojas()==='ar1,pea',await lojas());
const linhasDe=id=>A.evaluate(i=>[...document.querySelectorAll('#tl-'+i+' tbody tr')].map(r=>[...r.children].map(c=>c.textContent.trim()).join('|')),id);
const pad=await linhasDe('pea-padaria');
T('turno com entrada, almoço, saída (8h24 + 2h), quantidade e quem',pad.length===2&&pad[0]==='1º turno|07:00|12:00–14:00|17:24|1|Produção: Ana Silva',pad.join(' // '));
T('posto criado pelo gerente e nome com sinal saem como texto',/Forneiro: Carla Lima/.test(pad[1])&&/<i>/i.test(pad[1]),pad[1]);
const txt=await A.evaluate(()=>document.getElementById('tl-pea-padaria').textContent);
T('domingo e ausente a semana toda aparecem embaixo',/Domingo:.*1 pessoa/.test(txt)&&/Ausente a semana toda: Dora Ferias/.test(txt));
const cx=await linhasDe('ar1-frente-caixa');
T('turnos por posto: cada posto com o seu',cx.length===3&&/^1º turnoOperadora Caixa\|07:45/.test(cx[0])&&/^1º turnoFiscal\|08:30/.test(cx[2]),cx.join(' // '));
T('mostra o feriado da semana',await A.evaluate(()=>/25\/12 Natal \(loja fechada\)/.test(document.querySelector('.tl-loja').textContent)));
await A.click('[data-tl-ir=pea]');await A.waitForTimeout(200);
T('clicar no quadro abre a loja',await A.evaluate(()=>document.querySelector('[data-tl-loja=pea]').open));
await A.click('.tl-contas summary');await A.click('[data-tl-conta=ar2]');await A.waitForTimeout(200);
T('marcar outra conta inclui no relatório; fora do ciclo avisa',(await lojas()).includes('ar2')&&await A.evaluate(()=>/fora do ciclo/.test(document.querySelector('[data-tl-loja=ar2]').textContent)&&/sem mudanças desde 26\/11\/2026/.test(document.querySelector('[data-tl-loja=ar2]').textContent)));
await A.selectOption('#tlSemana','2026-11-15');await A.waitForTimeout(200);
T('conta presa a um setor só mostra o setor dela',await A.evaluate(()=>[...document.querySelectorAll('[data-tl-loja=ar2] .tl-setor')].map(s=>s.id).join())==='tl-ar2-padaria');
await A.selectOption('#tlSemana','2026-12-20');await A.selectOption('#tlSetor','padaria');await A.uncheck('#tlNomes');await A.waitForTimeout(200);
T('filtro de setor e esconder nomes',await A.evaluate(()=>!document.querySelector('#tl-ar1-frente-caixa')&&!/Ana Silva|Dora/.test(document.getElementById('tlFolha').textContent)));
await A.check('#tlNomes');await A.selectOption('#tlSetor','');await A.waitForTimeout(200);
const r=await A.evaluate(()=>{let v=null;window.print=()=>{v={cls:document.body.classList.contains('imprimindo-turnos'),abertas:[...document.querySelectorAll('.tl-loja')].every(d=>d.open),pg:!!document.getElementById('tlPrintPage')}};document.getElementById('tlImprimir').click();return v});
T('ao imprimir abre todas as lojas, em A4',r&&r.cls&&r.abertas&&r.pg,JSON.stringify(r));
await A.emulateMedia({media:'print'});
const v=await A.evaluate(()=>{const vis=q=>[...document.querySelectorAll(q)].some(e=>e.getClientRects().length);return{setor:vis('.tl-setor'),quadro:vis('.tl-quadro'),app:vis('main')||vis('.topbar'),bts:vis('#tlImprimir')||vis('.adm-abas')||vis('.tl-abrir')||vis('.tl-contas')}});
T('no papel só o relatório, sem botões',v.setor&&v.quadro&&!v.app&&!v.bts,JSON.stringify(v));
await A.emulateMedia({media:'screen'});
await A.evaluate(()=>window.dispatchEvent(new Event('afterprint')));await A.waitForTimeout(300);
T('depois de imprimir volta ao normal',await A.evaluate(()=>!document.body.classList.contains('imprimindo-turnos')&&!document.getElementById('tlPrintPage')&&!document.querySelector('[data-tl-loja=ar1]').open));
await A.setViewportSize({width:390,height:844});await A.waitForTimeout(200);
T('no celular cabe na largura',await A.evaluate(()=>{document.querySelectorAll('.tl-loja').forEach(d=>d.open=true);const x=document.querySelector('.adm-box');return x.scrollWidth<=x.clientWidth+1}));
await A.click('#admFechar');await A.waitForTimeout(1500);
T('não muda nada da conta aberta',await foto()===antes);
T('não grava nada na nuvem',await nuvem()===nAntes&&!(await A.evaluate(()=>__calls.some(c=>/^(insert|update|delete) escalas/.test(c)))));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
