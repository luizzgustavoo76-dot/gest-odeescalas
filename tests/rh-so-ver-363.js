/* build 363: nível "RH, só visualização" — vê a escala e o ponto de todas as lojas e nada muda na nuvem, nem forçando pela tela */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
const N=['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves'];
const S=['frente-caixa','acougue-frios','loja-deposito','padaria','horti-fruit'];
const turnos=[['1º turno','07:00','11:00'],['2º turno','09:00','13:00']].map(t=>({name:t[0],start:t[1],lunchStart:t[2],color:'#ccc'}));
const semanas=(pre,n)=>[0,1,2,3].map(()=>JSON.parse(JSON.stringify({model:'5x2',activeCount:n,shifts:turnos,employees:N.slice(0,n).map((x,i)=>({id:i+1,name:pre+' '+x,shift:i%2,station:'equipe',sundayWork:false,offDays:['segunda'],pdv:1}))})));
const bat={'2026-12-28':Object.fromEntries(N.map(x=>['Loja1 '+x,['07:00','11:00','13:00','18:10']]))};
const setor=(pre,extra)=>({weeks:semanas(pre,4),_roster:N.map(x=>({name:pre+' '+x,restricted:false,station:'equipe'})),ciclos:[{inicio:'2026-11-08',guardado:'x',semanas:semanas(pre,4)}],...extra});
const cfg=()=>({baseMonday:'2026-12-06',settings:{semanaDom:true,weekClose:'21:00',rules:{}}});
const P=[{id:'rh',email:'rh@x',nome:'Pessoa do RH',papel:'rh'},{id:'adm',email:'a@a',nome:'Chefe',papel:'admin'},
 {id:'l1',email:'1@x',nome:'Um',papel:'usuario',cidade:'araruna'},{id:'l2',email:'2@x',nome:'Dois',papel:'usuario',cidade:'peabiru'},{id:'l3',email:'3@x',nome:'Velha',papel:'usuario',cidade:'peabiru'}];
const E=(dono,pre,em,extra)=>[{dono,setor:'_config',dados:cfg(),atualizado_em:em},...S.map(s=>({dono,setor:s,dados:setor(pre,extra),atualizado_em:em}))];
/* a loja 2 só tem um setor salvo: abrir como administrador criaria os outros; como RH, não */
const escalas=[...E('l1','Loja1','2026-12-29T10:00:00Z',{ponto:bat,pontoInfo:{empresa:'MERCADO',gerado:{dia:'2026-12-29',min:600}}}),...E('l2','Loja2','2026-12-28T10:00:00Z').slice(0,2),...E('l3','Velha','2026-12-01T10:00:00Z')];
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
/* como na internet: o que o app recebe é uma cópia, não o próprio banco */
const sim=fs.readFileSync(__dirname+'/supabase-simulado.js','utf8').replace(/data:rows\.map\(r=>\(\{\.\.\.r\}\)\)/g,'data:JSON.parse(JSON.stringify(rows))');
async function entra(vp,cel){
 const A=await (await b.newContext({viewport:vp,isMobile:!!cel,hasTouch:!!cel,locale:'pt-BR',timezoneId:'America/Sao_Paulo',acceptDownloads:true,deviceScaleFactor:process.env.FOTO?2:1})).newPage();
 A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
 await A.clock.setFixedTime(new Date('2026-12-29T15:30:00-03:00'));
 await A.addInitScript(()=>{window.__user='rh'});
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:'sessionStorage.getItem("mdb")||sessionStorage.setItem("mdb",'+JSON.stringify(JSON.stringify({escalas,perfis:P}))+');\n'+sim}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.fill('#loginEmail','rh@x');await A.fill('#loginPass','ok');await A.click('#loginBtn');
 await A.waitForFunction(()=>window.dadosProntos&&document.getElementById('loginOverlay').hidden);await A.waitForTimeout(500);return A}
const A=await entra({width:1366,height:900});
const nuvem=()=>A.evaluate(()=>JSON.stringify(__db.escalas));
const n0=await nuvem();
const gravou=()=>A.evaluate(()=>__calls.filter(c=>/^(insert|update|delete) /.test(c)));
const foto=async(p,n)=>{if(process.env.FOTO)await p.screenshot({path:process.env.FOTO+'/'+n+'.png'})};
T('abre direto na primeira loja, com o aviso',/Araruna/.test(await A.innerText('#lojaSel option:checked'))&&/Só visualização/.test(await A.innerText('#barraLojas')));
T('a conta velha da cidade fica separada',await A.evaluate(()=>[...document.querySelectorAll('#lojaSel>option')].map(o=>o.textContent).join()==='Araruna,Peabiru'&&/Peabiru · Velha/.test(document.querySelector('#lojaSel optgroup').textContent)));
T('mostra a escala da loja',/Loja1 Ana Ribeiro/.test(await A.innerText('#scheduleTable')));
T('sem Painel ADM, histórico, link nem backup',await A.evaluate(()=>['adminBtn','histBtn','linkEqBtn','bkMeuBtn'].every(i=>document.getElementById(i).hidden)));
const vis=()=>A.evaluate(()=>[...document.querySelectorAll('main button,main select,main input,header button,header label,header select')].filter(x=>x.offsetParent&&!x.disabled).map(x=>x.id||x.dataset.week&&'semana'||x.textContent.trim().slice(0,30)||x.className));
const v=await vis();
T('sem botões de mudar à vista',!v.some(x=>/Gerar|Importar|Desfazer|Travar|Adicionar|Remover|Ajustar|Excluir|fecharCiclo|corrigir/i.test(x)),[...new Set(v)].join(' | '));
await foto(A,'pc');
await A.click('#scheduleTable .employee-link');await A.waitForTimeout(250);
T('a ficha abre só para ver',await A.evaluate(()=>{const c=document.querySelector('.operator-card.flutua');return !!c&&![...c.querySelectorAll('input,select,textarea')].some(x=>!x.disabled)}),await A.evaluate(()=>[...document.querySelectorAll('.operator-card.flutua button')].filter(x=>x.offsetParent&&!x.disabled).map(x=>x.textContent.trim()).join(' | ')));
await foto(A,'ficha');await A.click('[data-ficha-fecha]');
/* forçando por dentro */
await A.evaluate(()=>{week().employees[0].offDays=['sexta'];render()});await A.waitForTimeout(300);
T('mudança forçada volta na hora',await A.evaluate(()=>week().employees[0].offDays.join())==='segunda'&&/só para visualizar/.test(await A.innerText('#toast')));
T('o banco recusa a gravação do RH',await A.evaluate(async()=>{const c=window.supabase.createClient('x','y');const u=await c.from('escalas').update({dados:{}}).eq('dono','l1').select();const i=await c.from('escalas').insert({dono:'rh',setor:'padaria',dados:{}}).select();return !(u.data||[]).length&&!!i.error}));
await A.evaluate(()=>{__calls=__calls.filter(c=>!/^(insert|update|delete) escalas/.test(c))});
/* ciclos */
await A.click('#cicloPrev');await A.waitForTimeout(300);
T('vê o ciclo anterior',await A.evaluate(()=>state.baseMonday)==='2026-11-08');
await A.click('[data-week="2"]');await A.waitForTimeout(100);
T('troca de semana no ciclo anterior',await A.evaluate(()=>state.selectedWeek===2&&state.baseMonday==='2026-11-08'));
await A.click('#cicloNext');await A.waitForTimeout(300);await A.click('#cicloNext');await A.waitForTimeout(300);
T('não cria ciclo novo',await A.evaluate(()=>state.baseMonday==='2026-12-06'&&!document.querySelector('.ask-overlay')));
/* ponto e relatório */
await A.click('#pontoBtn');await A.waitForTimeout(400);
const pt=await A.evaluate(()=>{const r=pontoPagina.shadowRoot;return{t:r.getElementById('app').innerText,b:[...r.querySelectorAll('#ptAbrir,#ptNomes,[data-ptcor]')].filter(x=>x.getClientRects().length).length,n:r.querySelectorAll('[data-ptcor]').length}});
T('conferência do ponto aparece sem corrigir nem abrir arquivo',/Loja1 Ana/i.test(pt.t)&&pt.b===0&&pt.n>0,JSON.stringify([pt.b,pt.n]));
await foto(A,'ponto');await A.evaluate(()=>pontoPainel.fecha());
await A.click('#relMesBtn');await A.waitForTimeout(400);
T('relatório do mês aparece',/Relatório do mês/.test(await A.innerText('#afdOv')));await foto(A,'mes');await A.click('#afdFechar');
await A.click('#hojeBtn');await A.waitForTimeout(300);
T('Hoje: tocar no nome não marca falta',await A.evaluate(()=>!!document.querySelector('.hj-p')&&!document.querySelector('[data-hj-p]')));await foto(A,'hoje');await A.click('#hojeFechar');
/* imprimir não deixa marca */
await A.evaluate(()=>marcaImpressa([3]));T('imprimir não deixa marca na loja',await A.evaluate(()=>!sector().impressoes));
/* troca de loja */
await A.selectOption('#lojaSel',{label:'Peabiru'});await A.waitForTimeout(900);
T('troca para Peabiru',/Loja2 Ana/.test(await A.innerText('#scheduleTable'))&&await A.evaluate(()=>document.getElementById('lojaSel').selectedOptions[0].textContent)==='Peabiru');
/* a loja salva enquanto o RH olha */
await A.evaluate(()=>{const l=__db.escalas.find(e=>e.dono==='l2'&&e.setor==='frente-caixa');l.dados=JSON.parse(JSON.stringify(l.dados));l.dados.weeks.forEach(w=>w.employees[0].offDays=['quinta']);l.atualizado_em='2026-12-29T18:31:00Z';window.__antes=JSON.stringify(__db.escalas);__rt({new:JSON.parse(JSON.stringify(l))})});await A.waitForTimeout(1900);
T('mostra o que a loja acabou de salvar',await A.evaluate(()=>week().employees[0].offDays.join())==='quinta');
T('nada foi gravado na nuvem',await A.evaluate(()=>JSON.stringify(__db.escalas)===__antes)&&!(await gravou()).length,(await gravou()).join());
T('as escalas da outra loja seguem iguais',await A.evaluate(n=>JSON.stringify(__db.escalas.filter(e=>e.dono==='l1'))===JSON.stringify(JSON.parse(n).filter(e=>e.dono==='l1')),n0));
T('sem erros de página',A.errs.length===0,A.errs.join(';'));
const C=await entra({width:390,height:800},true);
T('no celular a lista de lojas cabe na tela',await C.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.getElementById('lojaSel').getBoundingClientRect().right<=innerWidth));
await foto(C,'cel');T('celular sem erros',C.errs.length===0,C.errs.join(';'));
await b.close()})();
