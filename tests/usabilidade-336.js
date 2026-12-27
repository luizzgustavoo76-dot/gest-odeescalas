/* build 336: conta nova não perde folgas ao reabrir; a tela não pula na configuração; imprimir com erro explica; trocar folga abre pronta; dia no celular */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const abre=async(vp)=>{const A=await (await b.newContext({viewport:vp})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
 await A.clock.setFixedTime(new Date('2026-12-16T10:00:00-03:00'));
 await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'},{id:'u2',email:'g@g',papel:'gerente',nome:'Gerente'}]}));window.__user='u2';window.SEM_POPUP_RETORNO=1});
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
 await A.fill('#loginEmail','g@g');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1200);return A};
const monta=(A)=>A.evaluate(()=>{sector().weeks.forEach((w,k)=>{state.selectedWeek=k;setActive(8)});
 const D=['segunda','terça','quarta','quinta','sexta','sábado'];
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.sundayWork=(i+wi)%2===0;e.offDays=e.sundayWork?[D[i%6],D[(i+2)%6]]:[D[i%6]];e.shift=i%w.shifts.length}));state.selectedWeek=1;render()});
const ve=(A)=>A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.name,!!e.sundayWork,[...e.offDays].sort(),e.shift]))));
const P=await abre({width:1366,height:768});
T('conta nova: nada é gravado antes de mexer',await P.evaluate(()=>__db.escalas.length===0));
await monta(P);await P.waitForTimeout(1600);const antes=await ve(P);
T('conta nova: grava também as configurações',await P.evaluate(()=>__db.escalas.some(e=>e.setor==='_config')));
await P.evaluate(()=>__persist());await P.reload();await P.waitForTimeout(1500);
T('conta nova: ao reabrir, folgas e domingos continuam iguais',await ve(P)===antes);
await P.evaluate(()=>{state.selectedWeek=1;render()});
/* a tela não pula */
for(const [nome,V] of [['computador',P],['celular',null]]){const A=V||await abre({width:390,height:844});if(!V){await monta(A)}
 for(const [aba,sel] of [['team','#increaseActive'],['team','#decreasePdv'],['shifts','#shiftCount'],['shifts','#domVarios']]){
  await A.evaluate(()=>{sector().weeks.forEach((w,k)=>{w.pdvCount=10;w.domVarios=false});state.selectedWeek=1;try{localStorage.removeItem('bd_dif_ign')}catch(e){}render()});
  const r=await A.evaluate(async([aba,sel])=>{activateTab(aba);if(document.querySelector('.settings').classList.contains('collapsed'))document.getElementById('toggleSettings').click();const q=()=>document.querySelector(sel);q().scrollIntoView({block:'center'});await new Promise(r=>setTimeout(r,50));const y=q().getBoundingClientRect().top;
   if(q().tagName==='SELECT'){q().value='4';q().dispatchEvent(new Event('change',{bubbles:true}))}else q().click();
   await new Promise(r=>setTimeout(r,200));return Math.round(q().getBoundingClientRect().top-y)},[aba,sel]);
  T(nome+': '+sel+' fica no lugar',Math.abs(r)<=2,r+' px')}
 if(!V){
  /* escala do dia no celular */
  await A.evaluate(()=>abreDia('quarta'));await A.waitForTimeout(200);
  T('celular: a hora da saída aparece inteira na escala do dia',await A.evaluate(()=>{const c=document.querySelector('.ds-box').getBoundingClientRect(),l=[...document.querySelectorAll('.ds-tab tbody tr td:last-child')];return l.length>0&&l.every(x=>x.getBoundingClientRect().right<=c.right-4)}));
  T('sem erros de página (celular)',A.errs.length===0,A.errs.join(';'))}}
/* imprimir com erro */
await P.evaluate(()=>{week().employees.forEach(e=>e.offDays=[]);render();scrollTo(0,0)});
await P.click('#impAbre');await P.click('#printFileButton');await P.waitForTimeout(150);
T('imprimir com erro diz o motivo',await P.evaluate(()=>{const t=document.getElementById('toast');return !t.hidden&&/Semana 2 tem \d+ erro/.test(t.textContent)}),await P.innerText('#toast'));
/* trocar folga */
await P.evaluate(()=>{const w=week();w.employees.forEach((e,i)=>{e.sundayWork=false;e.offDays=[['segunda'],['segunda'],['quarta']][i]||['sexta']});render()});const s0=await ve(P);
await P.evaluate(()=>{trocaFolga()});await P.waitForTimeout(100);
T('trocar folga já abre numa troca possível',await P.evaluate(()=>!document.getElementById('trOk').disabled&&document.getElementById('trB').value==='2'));
await P.keyboard.press('Escape');await P.waitForTimeout(100);
T('Esc fecha sem trocar nada',await P.evaluate(()=>!document.querySelector('.troca-box'))&&await ve(P)===s0);
await P.evaluate(()=>{window.__r=null;askConfirm('x').then(v=>window.__r=v)});await P.keyboard.press('Escape');await P.waitForTimeout(50);
T('Esc na pergunta vale como Cancelar',await P.evaluate(()=>window.__r===false&&!document.querySelector('.ask-overlay')));
T('sem erros de página (computador)',P.errs.length===0,P.errs.join(';'));
await b.close()})();
