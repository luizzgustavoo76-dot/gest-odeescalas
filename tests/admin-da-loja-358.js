/* build 358: nível "admin da loja" — vê as contas da própria cidade e abre as escalas delas; não vê outras lojas nem muda contas */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
const turno=(nome,ini,alm)=>({name:nome,start:ini,lunchStart:alm,color:'#ccc'});
const gente=l=>l.map((name,i)=>({id:i+1,name,shift:0,station:'equipe',sundayWork:false,offDays:['segunda'],pdv:1}));
const setor=emps=>({weeks:[0,1,2,3].map(()=>JSON.parse(JSON.stringify({model:'5x2',activeCount:emps.length,shifts:[turno('1º turno','07:00','12:00')],employees:emps}))),_roster:emps.map(e=>({name:e.name,restricted:false,station:'equipe'}))});
const cfg=()=>({baseMonday:'2026-12-06',settings:{semanaDom:true,weekClose:'21:00',rules:{}}});
const P=[{id:'u1',email:'a@a',nome:'Chefe',papel:'admin'},
 {id:'lj',email:'l@x',nome:'Admin Araruna',papel:'admin_loja',cidade:'araruna'},
 {id:'ar1',email:'r@x',nome:'Conta Araruna',papel:'usuario',cidade:'araruna'},
 {id:'pea',email:'p@x',nome:'Conta Peabiru',papel:'usuario',cidade:'peabiru'}];
const linha=(dono,s,dados)=>({dono,setor:s,dados,atualizado_em:'v1'});
const escalas=[linha('ar1','_config',cfg()),linha('ar1','padaria',setor(gente(['EVA ARARUNA','FABI ARARUNA']))),
 linha('pea','_config',cfg()),linha('pea','padaria',setor(gente(['NAO PODE VER']))),linha('lj','_config',cfg())];
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900},timezoneId:'America/Sao_Paulo'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-23T10:30:00-03:00'));
const sim=fs.readFileSync(__dirname+'/supabase-simulado.js','utf8');
await A.addInitScript(()=>{window.__user='lj';window.SEM_POPUP_RETORNO=1});
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:'window.__db=JSON.parse(sessionStorage.getItem("mdb")||"null")||'+JSON.stringify({escalas,perfis:P})+';try{sessionStorage.getItem("mdb")||sessionStorage.setItem("mdb",JSON.stringify(window.__db))}catch(e){}\n'+sim}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','l@x');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(o=>o.remove()));
/* a escala de cada pessoa (nome, folgas, turno, domingo) das outras contas; o app pode gravar campos de controle ao abrir a conta */
/* só os setores que já tinham escala: abrir a conta grava os setores vazios que faltam, como acontece com o administrador geral */
const nuvem=()=>A.evaluate(()=>JSON.stringify(__db.escalas.filter(e=>e.dono!=='lj'&&e.setor==='padaria').map(e=>[e.dono,e.setor,(e.dados.weeks||[]).map(w=>(w.employees||[]).map(x=>[x.name,x.offDays,x.shift,x.sundayWork]))])));
const chaves=()=>A.evaluate(()=>JSON.stringify(__db.escalas.filter(e=>e.dono==='ar1').map(e=>[e.setor,Object.keys(e.dados).sort()])));
const n0=await nuvem();
T('admin da loja vê o botão do painel',await A.evaluate(()=>!document.getElementById('adminBtn').hidden));
await A.click('#userMenuBtn');await A.click('#adminBtn');await A.waitForTimeout(500);
const abas=await A.evaluate(()=>[...document.querySelectorAll('.adm-abas button')].map(b=>b.dataset.aba).join());
T('só as abas Usuários e Todos os turnos',abas==='usuarios,turnos',abas);
const txt=await A.innerText('#admConteudo');
T('lista só as contas da mesma cidade',/Conta Araruna/.test(txt)&&!/Peabiru/.test(txt)&&!/Chefe/.test(txt),txt.replace(/\n+/g,' | '));
T('sem criar, salvar, senha ou bloquear',await A.evaluate(()=>!document.querySelector('#admConteudo [data-a=salvar],#admConteudo [data-a=senha],#admConteudo [data-a=bloquear],#nvNome,[data-mark]')));
await A.click('#admConteudo [data-abrir="ar1"]');await A.waitForTimeout(1200);
T('abre os dados da conta da loja',/Conta Araruna/.test(await A.innerText('#verComoTxt'))&&await A.evaluate(()=>!document.getElementById('verComo').hidden));
T('as escalas da conta aparecem',await A.evaluate(()=>JSON.stringify(state.sectors).includes('EVA ARARUNA')));
T('não abre conta de outra cidade',await A.evaluate(async()=>{const r=await window.supabase.createClient('x','y').from('escalas').select('*').eq('dono','pea');return !(r.data||[]).length}));
await A.waitForTimeout(1500);
T('nenhuma escala mudou na nuvem',await nuvem()===n0,await chaves());
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
