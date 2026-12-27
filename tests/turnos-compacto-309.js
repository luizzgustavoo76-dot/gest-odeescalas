/* build 309: aba Turnos compacta: carga horária, quantidade de turnos e domingo com vários turnos na mesma linha;
   domingo com tipo, entrada e saída na mesma linha; texto longo do "Domingo com vários turnos" com "Saiba mais" */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
async function abre(b,vp,mob){const A=await (await b.newContext({viewport:vp,isMobile:!!mob,hasTouch:!!mob})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}state.selectedWeek=0;render()});
await A.evaluate(()=>{const t=document.getElementById('toggleSettings');if(t.getAttribute('aria-expanded')==='false')t.click()});await A.click('.tab[data-tab="shifts"]');await A.waitForTimeout(500);return A}
const topo=(A,q)=>A.evaluate(q=>{const e=document.querySelector(q);return e?Math.round(e.getBoundingClientRect().top):null},q);
(async()=>{const b=await chromium.launch();
for(const w of [1366,1920]){const A=await abre(b,{width:w,height:900});
 const [c,q,d]=[await topo(A,'#cargaInfo .load-info'),await topo(A,'#shiftCount'),await topo(A,'#domVariosPanel')];
 T(w+': carga horária vem primeiro, na linha da quantidade de turnos e do domingo com vários turnos',c!==null&&Math.abs(c-d)<6&&q-c<60&&await A.evaluate(()=>{const a=document.querySelector('#cargaInfo').getBoundingClientRect(),b=document.querySelector('#domVariosPanel').getBoundingClientRect();return a.left<b.left}),[c,q,d].join(','));
 T(w+': carga horária só aparece uma vez',await A.evaluate(()=>document.querySelectorAll('[data-panel="shifts"] .load-info').length===1));
 const s=await A.evaluate(()=>{const g=document.querySelector('.sunday-card:not([hidden]) .time-grid'),/* distância exata: arredondar cada posição fazia o resultado mudar conforme a altura do topo */ y=q=>+g.querySelector(q).getBoundingClientRect().top.toFixed(2);return [y('[data-sunday="mode"]'),y('[data-sunday="start"]'),y('[data-sunday="end"]')]});
 T(w+': domingo com tipo, entrada e saída na mesma linha',Math.max(...s)-Math.min(...s)<4,s.join(','));
 const af=await A.evaluate(()=>{const a=document.querySelector('.shifts-top>.auto-flags').getBoundingClientRect(),d=document.querySelector('.sunday-card:not([hidden])').getBoundingClientRect();return Math.abs(a.top-d.top)<4&&a.right<d.left});
 T(w+': cálculos automáticos ao lado do domingo',af);
 T(w+': aba Turnos mais baixa (até 620px)',await A.evaluate(()=>document.querySelector('[data-panel="shifts"]').offsetHeight<=620),String(await A.evaluate(()=>document.querySelector('[data-panel="shifts"]').offsetHeight)));
 T(w+': sem rolagem para o lado',!(await A.evaluate(()=>document.documentElement.scrollWidth>innerWidth)));
 T(w+': sem erros de script',!A.errs.length,A.errs.join(' | '));
 if(w===1366){
  const bt=await A.$('#domVariosPanel .ajuda-mais:not([hidden])');
  T('texto do "Domingo com vários turnos" resumido com "Saiba mais"',!!bt&&await A.evaluate(()=>document.querySelector('#domVariosPanel p.helper').classList.contains('ajuda-curta')));
  if(bt){await bt.click();await A.waitForTimeout(200);T('"Saiba mais" mostra o texto inteiro',await A.evaluate(()=>!document.querySelector('#domVariosPanel p.helper').classList.contains('ajuda-curta')))}
  await A.evaluate(()=>{week().sunday.mode='dia';render()});await A.waitForTimeout(200);
  const h=await A.evaluate(()=>document.querySelector('.sunday-card:not([hidden]) .helper').textContent);
  T('dia todo: dica mostra a carga (sem texto de código)',/8h24/.test(h)&&!/\$\{/.test(h),h);
 }
 await A.context().close()}
const M=await abre(b,{width:390,height:844},true);
T('celular: um cartão por linha, sem rolagem para o lado',await M.evaluate(()=>{const a=document.querySelector('#cargaInfo').getBoundingClientRect(),q=document.querySelector('#shiftCount').getBoundingClientRect();return q.top>a.bottom&&document.documentElement.scrollWidth<=innerWidth}));
T('celular: sem erros de script',!M.errs.length,M.errs.join(' | '));
await b.close()})();
