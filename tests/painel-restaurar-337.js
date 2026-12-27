/* Build 337: Restaurar do Painel ADM não passa pelo cadeado nem troca o ciclo da loja */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';for(const s of Object.keys(state.sectors)){state.selectedSector=s;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}}state.selectedWeek=0;render();save()});
await A.waitForTimeout(2500);
/* a versão 7 da lista: igual à atual, menos o que cada caso muda */
const caso=async(muda)=>{await A.evaluate((m)=>{const setor=document.querySelector('#admConteudo button[data-h]')?document.querySelector('#adminOverlay select[id*=etor], #adminOverlay #hSetor')?.value:null;
  const linha=__db.escalas.find(x=>x.setor===(setor||'frente-caixa'));const d=JSON.parse(JSON.stringify(linha.dados));linha.dados.weeks.forEach(w=>delete w.travada);
  if(m==='travada'){linha.dados.weeks[1].travada={em:'x'};d.weeks[1].employees[0].shift=(d.weeks[1].employees[0].shift+1)%2}
  if(m==='ciclo'){linha.dados.ciclos=[{inicio:'2026-11-08',guardado:'x',semanas:linha.dados.weeks}];d.ciclos=[]}else delete linha.dados.ciclos;
  __db.escalas_historico=[{id:7,dono:linha.dono,setor:linha.setor,dados:d}];__calls.length=0;document.getElementById('admMsg').textContent='';},muda);
 const bt='#admConteudo button[data-h]';await A.click(bt);await A.waitForTimeout(80);await A.click(bt);await A.waitForTimeout(500);
 return A.evaluate(()=>({foi:__calls.includes('fn restaurar'),msg:document.getElementById('admMsg').textContent}))};
await A.evaluate(()=>{const x=[...document.querySelectorAll('button')].find(e=>/Painel ADM|Usuários/.test(e.textContent));x.click()});await A.waitForTimeout(600);
await A.click('#adminOverlay [data-aba="historico"]');await A.waitForTimeout(500);
let r=await caso('travada');T('semana travada que mudaria: avisa e não restaura',!r.foi&&/semana travada \(2\)/.test(r.msg),JSON.stringify(r));
r=await caso('ciclo');T('versão de outro ciclo: avisa e não restaura',!r.foi&&/ciclo aberto era outro/.test(r.msg),JSON.stringify(r));
r=await caso('livre');T('sem trava e do mesmo ciclo: restaura',r.foi,JSON.stringify(r));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
