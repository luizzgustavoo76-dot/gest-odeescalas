/* Build 268: Todos os setores (visão geral) → "Imprimir todos os setores": a semana de todos os setores numa folha A4 deitada */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* tamanho real da loja: 19 + 14 + 11 + 8 + 3 */
await A.evaluate(()=>{state.baseMonday='2026-12-06';const n={'frente-caixa':19,'acougue-frios':14,'loja-deposito':11,'padaria':8,'horti-fruit':3};
 Object.keys(n).forEach(k=>{state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(n[k])}sector().weeks.forEach(w=>w.employees.forEach((e,j)=>{e.name='Fulana de Tal Sobrenome '+(j+1);e.offDays=['segunda','terça'];e.sundayWork=j%2===0}))});
 state.selectedSector='frente-caixa';state.selectedWeek=2;render()});
await A.evaluate(()=>{const s=document.getElementById('sectorSelect');s.value='__todos';s.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(300);
T('visão geral tem o botão "Imprimir todos os setores"',await A.evaluate(()=>!!document.getElementById('vgImprime')));
await A.evaluate(()=>{window.__ultimaImpressao='';document.getElementById('vgImprime').click()});await A.waitForTimeout(900);
const h=await A.evaluate(()=>window.__ultimaImpressao);
T('mesmo padrão da Escala semanal (cabeçalho, faixa do grupo, entrada/almoço/saída, folgas com data)',/class="brand"/.test(h)&&/class="grp"/.test(h)&&/Entrada/.test(h)&&/class="pc off"/.test(h));
T('folgas com o domingo, igual à Escala semanal (trabalhado ou folga)',/class="pc dom-(work|off)[^"]*">Dom 20\/12</.test(h)&&/Domingo trabalhado/.test(h),(h.match(/class="pc dom[^<]*/)||[''])[0]);
T('folha com os 5 setores',['Frente de Caixa','Açougue e Frios','Loja e Depósito','Padaria','Horti Fruit'].every(n=>h.includes(n)),h.slice(0,200));
T('semana escolhida (Semana 3: 20/12 a 26/12)',/20\/12\/26 a 26\/12\/26/.test(h));
const P=await ctx.newPage();await P.setContent(h);await P.pdf({path:'/tmp/todos.pdf',preferCSSPageSize:true,printBackground:true});
const pdf=fs.readFileSync('/tmp/todos.pdf','latin1');const pags=(pdf.match(/\/Type\s*\/Page[^s]/g)||[]).length;
T('uma coluna só, um setor embaixo do outro (55 pessoas em até 3 folhas)',pags>=1&&pags<=3&&(h.match(/<table>/g)||[]).length===1,pags+' página(s)');
T('o setor aberto não muda',await A.evaluate(()=>state.selectedSector==='frente-caixa'&&state.selectedWeek===2));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
