/* build 353: janelas no iPhone: Fechar sempre à vista na escala do dia, menu Imprimir inteiro na tela estreita, Esc fecha os erros */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x&&!ok?' → '+x:''));if(!ok)process.exitCode=1};
for(const [w,h] of [[390,664],[320,568]]){
const A=await (await b.newContext({viewport:{width:w,height:h},isMobile:true,hasTouch:true})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(16)}state.selectedWeek=0;render()});
await A.evaluate(()=>document.getElementById('impAbre').click());await A.waitForTimeout(150);
const m=await A.evaluate(()=>{const e=document.getElementById('impMenu'),r=e.getBoundingClientRect();e.scrollTop=9999;const u=[...e.querySelectorAll('.imp-item')].pop().getBoundingClientRect();return {l:r.left,r:r.right,b:u.bottom,W:innerWidth,H:innerHeight}});
T(w+': menu Imprimir dentro da tela, até o último item',m.l>=0&&m.r<=m.W&&m.b<=m.H,JSON.stringify(m));
await A.evaluate(()=>{document.getElementById('impMenu').hidden=true;document.querySelector('.ds-dia[data-dia="terça"]').click()});await A.waitForTimeout(200);
const f=()=>A.evaluate(()=>{const x=document.querySelector('[data-ds-fecha]').getBoundingClientRect();return !!document.elementFromPoint(x.left+x.width/2,x.top+x.height/2)?.closest('[data-ds-fecha]')});
T(w+': Fechar da escala do dia à vista sem rolar',await f());
const s=await A.evaluate(()=>{document.querySelector('.ds-box').scrollTop=150;const a=document.querySelector('.ds-box').scrollTop,e=[...document.querySelectorAll('.ds-pdv')].pop();e.selectedIndex=1;e.dispatchEvent(new Event('change',{bubbles:true}));return [a,document.querySelector('.ds-box').scrollTop]});
T(w+': trocar o PDV do dia não volta a lista para o começo',s[0]>0&&s[0]===s[1],s.join());
await A.click('[data-ds-fecha]');
await A.evaluate(()=>{errPainelAberto=true;renderErrChip()});await A.keyboard.press('Escape');
T(w+': Esc fecha a lista de erros',await A.evaluate(()=>!errPainelAberto));
T(w+': sem erro de código',!errs.length,errs.join(' | '))}
await b.close()})();
