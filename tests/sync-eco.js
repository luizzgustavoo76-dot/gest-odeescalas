/* Build 258: o eco do que eu mesmo salvei (chaves em outra ordem, chegando antes da resposta) não pode apagar minhas alterações
   nem mostrar "Outra pessoa alterou". */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:850}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2500);
await A.evaluate(()=>{window.__toasts=[];const o=window.toast;window.toast=function(m){window.__toasts.push(String(m));return o.apply(this,arguments)}});
/* inverte a ordem das chaves (como o jsonb do banco faz) */
const prep=()=>A.evaluate(()=>{window.__rev=o=>Array.isArray(o)?o.map(__rev):o&&typeof o==='object'?Object.keys(o).reverse().reduce((a,k)=>(a[k]=__rev(o[k]),a),{}):o;
 window.__linha=s=>__db.escalas.find(e=>e.setor===s)});
await prep();
const avisos=()=>A.evaluate(()=>__toasts.filter(t=>/Outra pessoa alterou/.test(t)).length);
const setor=await A.evaluate(()=>state.selectedSector);

// 1) muda algo, salva; o eco chega com chaves invertidas e versão nova
await A.evaluate(()=>{state.sectors[state.selectedSector].weeks[0].employees[0].name='Eco Teste 1';save()});
await A.waitForTimeout(2000);
let salvo=await A.evaluate(s=>{const l=__linha(s);return l&&l.dados.weeks[0].employees[0].name},setor);
T('alteração foi salva na nuvem',salvo==='Eco Teste 1',String(salvo));
await A.evaluate(s=>{const l=__linha(s);__rt({new:{...l,dados:__rev(JSON.parse(JSON.stringify(l.dados))),atualizado_em:'eco-x1'}})},setor);
await A.waitForTimeout(300);
T('eco com as chaves em outra ordem: sem aviso "Outra pessoa alterou"',await avisos()===0,JSON.stringify(await A.evaluate(()=>__toasts)));

// 2) eco atrasado de uma gravação anterior chega enquanto há alteração nova pendente → a nova não some
await A.evaluate(()=>{state.sectors[state.selectedSector].weeks[0].employees[0].name='Eco Teste 2';save()});
await A.evaluate(s=>{const l=__linha(s);__rt({new:{...l,dados:__rev(JSON.parse(JSON.stringify(l.dados))),atualizado_em:'eco-x2'}})},setor);
await A.waitForTimeout(200);
T('alteração pendente continua na tela depois do eco',await A.evaluate(()=>state.sectors[state.selectedSector].weeks[0].employees[0].name)==='Eco Teste 2');
T('e sem aviso',await avisos()===0);
await A.waitForTimeout(2000);
salvo=await A.evaluate(s=>__linha(s).dados.weeks[0].employees[0].name,setor);
T('e é salva depois (mesmo com a versão do eco diferente da minha)',salvo==='Eco Teste 2',String(salvo)+' / '+JSON.stringify(await A.evaluate(()=>__toasts)));

// 3) alteração de verdade de outra pessoa, sem nada pendente: aplica a dela, sem aviso de perda
await A.waitForTimeout(500);
await A.evaluate(s=>{const l=__linha(s),d=JSON.parse(JSON.stringify(l.dados));d.weeks.forEach(w=>w.employees[0].name='Mudou Outra');if(d._roster&&d._roster[0])d._roster[0].name='Mudou Outra';l.dados=d;l.atualizado_em='outra-1';__rt({new:{...l,dados:__rev(JSON.parse(JSON.stringify(d)))}})},setor);
await A.waitForTimeout(300);
T('mudança de outra pessoa aparece',await A.evaluate(()=>state.sectors[state.selectedSector].weeks[0].employees[0].name)==='Mudou Outra');
T('sem aviso de alteração perdida (eu não tinha nada pendente)',await avisos()===0);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
