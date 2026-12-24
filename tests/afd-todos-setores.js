/* Builds 272 e 316: Conferir ponto mostra todos os setores da conta juntos, e quem não está em nenhuma escala também */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-08T18:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const ter=await A.evaluate(()=>{
 state.selectedSector='acougue-frios';state.selectedWeek=0;setActive(3);roster()[0].name='Rafael Silva';roster()[1].name='Izael Souza';roster()[2].name='Bruno Lima';render();week().employees.forEach(e=>{e.offDays=['sexta'];e.shift=0});
 state.selectedSector='loja-deposito';setActive(2);roster()[0].name='Kauane Franca';roster()[1].name='Maicon Oliveira';render();week().employees.forEach(e=>{e.offDays=['sexta'];e.shift=0});
 state.selectedSector='acougue-frios';render();return iso(date('terça',0))});
const [y,m,d]=ter.split('-');let nsr=0;const L=[];const pad=(s,n)=>String(s).padEnd(n,' ');
const emp=(pis,nome)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+d+m+y+'0800'+'I'+pis+pad(nome,52))};
const bat=(pis,h)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+d+m+y+h+pis)};
emp('000000000001','RAFAEL SILVA');emp('000000000002','IZAEL SOUZA');emp('000000000003','KAUANE FRANCA');emp('000000000004','MAICON OLIVEIRA');emp('000000000009','FULANA NOVA');
['0740','1100','1300','1724'].forEach(h=>bat('000000000001',h));['0700','1100','1300','1724'].forEach(h=>bat('000000000002',h));
['0700','1100','1300','1724'].forEach(h=>bat('000000000003',h));['0700','1100','1330','1724'].forEach(h=>bat('000000000004',h));['0800','1200'].forEach(h=>bat('000000000009',h));
fs.writeFileSync('/tmp/afd-todos.txt',L.join('\r\n')+'\r\n');
await A.setInputFiles('#afdFile','/tmp/afd-todos.txt');await A.waitForTimeout(600);
await A.evaluate(d=>{const r=pontoPagina.shadowRoot,e=r.getElementById('ptDia');e.value=d;e.dispatchEvent(new Event('change'))},ter);await A.waitForTimeout(200);
const quem=await A.evaluate(()=>Object.fromEntries(Object.entries(pontoPainel.estado._ptCache.A.nomes).map(([p,n])=>[n,p])));
T('junta os setores e quem não está em nenhuma escala',/^acougue-frios\|/.test(quem['Rafael Silva'])&&/^loja-deposito\|/.test(quem['Maicon Oliveira'])&&/^fora\|/.test(quem['FULANA NOVA']),JSON.stringify(quem));
const t=await A.innerText('#pontoPagina #app');
T('os cinco estão na tabela',['Rafael Silva','Izael Souza','Kauane Franca','Maicon Oliveira','Fulana Nova'].every(n=>t.includes(n)));
T('Bruno (sem batida nenhuma) vai para "ligar nomes", e não vira falta',/Ligar nomes da escala \(1\)/.test(t)&&!/Bruno Lima/.test(t));
T('o setor aberto no app não muda',await A.evaluate(()=>state.selectedSector==='acougue-frios'));
/* conta presa a um setor não vê os outros */
await A.evaluate(()=>{window.SETOR_TRAVADO='loja-deposito';pontoPainel.abre()});
const n=await A.evaluate(()=>Object.values(pontoPainel.estado._ptCache.A.nomes).sort().join());
T('conta presa a um setor vê só o dela',n==='Kauane Franca,Maicon Oliveira',n);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
