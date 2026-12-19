/* build 291: tela Hoje · build 299: pessoa por linha, bolinha, ordem dos turnos */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.addInitScript(()=>{window.TESTE_HOJE=1});
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2200);
T('abre sozinha ao entrar (1x por dia)',await A.evaluate(()=>!!document.getElementById('hojeOv')));
await A.evaluate(()=>document.getElementById('hojeFechar').click());
await A.evaluate(()=>{state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(5)}
 const w=sector().weeks[0];const R=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha'];w.employees.forEach((e,k)=>{e.name=R[k];roster()[k].name=R[k];e.offDays=['sábado']});w.employees[1].offDays=['quarta'];
 roster()[2].aus=[{tipo:'falta',de:'2026-12-16',ate:'2026-12-16'}];w.employees.forEach((e,k)=>e.shift=k%2?1:0);render()});
await A.click('#hojeBtn');await A.waitForTimeout(300);
const t=await A.evaluate(()=>document.getElementById('hojeOv').innerText);
T('título com o dia',/Hoje · Quarta, 16\/12/.test(t),t.slice(0,80));
T('frente de caixa: 2 trabalhando? (5 - folga - falta)',/Frente de Caixa[\s\S]*3 trabalhando/.test(t),t.slice(0,600));
T('mostra quem folga e quem está ausente',/Folga: Bia Souza/.test(t)&&/Ausentes: Carla Reis \(Falta\)/.test(t));
T('mostra quem está na loja agora',/Agora: \d+ na loja/.test(t));
/* build 299: uma pessoa por linha, nome em negrito, só o PDV, bolinha e turnos em ordem de entrada */
const L=await A.evaluate(()=>{const s=[...document.querySelectorAll('#hojeOv .hj-set')].find(x=>/Frente de Caixa/.test(x.innerText));
 const ini=[...s.querySelectorAll('.hj-tn small')].map(x=>x.textContent.trim().slice(0,5));
 const ps=[...s.querySelectorAll('.hj-p')].map(li=>({n:(li.querySelector('b')||{}).textContent,f:(li.querySelector('small')||{}).textContent||'',dot:!!li.querySelector('.hj-dot')}));
 return {ini,ps,leg:!!document.querySelector('#hojeOv .hj-leg')}});
T('uma pessoa por linha, nome em negrito',L.ps.length===3&&L.ps.every(x=>x.n&&x.n.length>2),JSON.stringify(L.ps));
T('Frente de Caixa sem "Operadora Caixa" no nome',L.ps.every(x=>!/Operadora/.test(x.f)),JSON.stringify(L.ps));
T('bolinha de situação em cada pessoa e legenda no topo',L.ps.every(x=>x.dot)&&L.leg);
T('turnos em ordem de entrada',L.ini.every((x,i)=>!i||L.ini[i-1]<=x),L.ini.join(' '));
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());document.querySelector('#hojeOv [data-hj-dia="frente-caixa"]').click()});await A.waitForTimeout(400);
T('Ver o dia abre o dia no setor',await A.evaluate(()=>state.selectedSector==='frente-caixa'&&!document.getElementById('hojeOv')));
await A.screenshot({path:'/tmp/hoje.png'});
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
