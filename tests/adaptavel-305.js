/* build 305: topo numa linha só em qualquer monitor, números do topo em faixa baixa, trocar setor pela barra fixa */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
async function abre(b,vp,mob){const A=await (await b.newContext({viewport:vp,isMobile:!!mob,hasTouch:!!mob})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());document.getElementById('userWho').textContent='Luiz Gustavo Gunther da Costa · administrador';state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}state.selectedWeek=0;render()});
await A.waitForTimeout(400);return A}
(async()=>{const b=await chromium.launch();
for(const [w,h] of [[1024,700],[1280,620],[1366,657],[1536,730],[1920,950],[2560,1300]]){const A=await abre(b,{width:w,height:h});
 const r=await A.evaluate(()=>{const ys=[...document.querySelector('.top-main').children].filter(c=>c.offsetParent).map(c=>Math.round(c.getBoundingClientRect().top));return {linhas:new Set(ys.map(y=>Math.round(y/30))).size,top:document.querySelector('.top-main').offsetHeight,met:document.querySelector('.metrics').offsetHeight,main:document.querySelector('main').getBoundingClientRect().width,sx:document.documentElement.scrollWidth>innerWidth}});
 T(w+'x'+h+': topo numa linha só',r.top<=90,JSON.stringify(r));
 T(w+'x'+h+': números do topo em faixa baixa (até 60px)',r.met<=60,JSON.stringify(r));
 T(w+'x'+h+': sem rolagem para o lado',!r.sx);
 if(w>=1800)T(w+': conteúdo usa a largura do monitor',r.main>1500,JSON.stringify(r));
 T(w+': sem erros de script',!A.errs.length,A.errs.join(' | '));await A.context().close()}
const M=await abre(b,{width:390,height:844},true);
T('celular: números do topo compactos (até 150px)',await M.evaluate(()=>document.querySelector('.metrics').offsetHeight<=150),String(await M.evaluate(()=>document.querySelector('.metrics').offsetHeight)));
await M.context().close();
const A=await abre(b,{width:1366,height:700});
await A.evaluate(()=>scrollTo(0,2500));await A.waitForTimeout(400);
const s=await A.evaluate(()=>{const s=document.querySelector('#weekSticky select.ws-setor');return s&&{v:s.value,n:s.options.length,vis:s.offsetParent!==null}});
T('barra fixa tem o seletor de setor',s&&s.v==='frente-caixa'&&s.n>=5&&s.vis,JSON.stringify(s));
await A.selectOption('#weekSticky select.ws-setor','padaria');await A.waitForTimeout(500);
T('trocar ali muda o setor da tela',await A.evaluate(()=>state.selectedSector==='padaria'&&document.getElementById('sectorSelect').value==='padaria'&&/Padaria/.test(document.getElementById('mainTitle').textContent)));
T('a página não volta para o topo',await A.evaluate(()=>scrollY>1000),String(await A.evaluate(()=>scrollY)));
T('seletor da barra acompanha o setor',await A.evaluate(()=>document.querySelector('#weekSticky select.ws-setor').value==='padaria'));
T('sem erros de script',!A.errs.length,A.errs.join(' | '));
await b.close()})();
