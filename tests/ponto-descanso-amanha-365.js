/* build 365: quem fica com menos de 11h até amanhã se sair na hora escolhida, antes de bater a saída */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
/* terça, 22/12/2026, 15:30 */
await A.clock.setFixedTime(new Date('2026-12-22T15:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const N=['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves','Elisa Moura','Fabio Prado','Gilda Reis','Helena Dias','Igor Matos'];
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='loja-deposito';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
  Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'});Object.assign(w.shifts[1],{start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30'});
  w.employees[2].shift=1;w.employees[5].offDays=['quarta'];w.employees[6].shift=1;w.employees[7].shift=1});
 state.selectedWeek=2;render()},N);
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'221220261530'];
const P=i=>String(i).padStart(12,'0');
N.forEach((n,i)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+'22122026'+'0800'+'I'+P(i+1)+pad(n.toUpperCase(),52))});
const bat=(d,i,hs)=>hs.forEach(h=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+d+'122026'+h+P(i))});
N.forEach((n,i)=>bat('21',i+1,[2,6,7].includes(i)?['0906','1300','1500','1930']:['0700','1200','1400','1724']));
bat('22',1,['0700','1200','1400']);          /* Ana: trabalhando, amanhã 07:00 → até 20:00 */
bat('22',2,['0700','1200','1400','1525']);   /* Bruno: já saiu */
bat('22',3,['0906','1300','1500']);          /* Carla: amanhã 09:06 → até 22:06 */
bat('22',4,['0700','1330']);                 /* Diego: no almoço, amanhã 07:00 */
bat('22',5,['0700','1200','1400']);          /* Elisa: trabalhando */
bat('22',6,['0700','1200','1400']);          /* Fabio: amanhã é folga */
/* Gilda e Helena sem batida e já passou do horário; Igor sem batida e entra só às 17:00 */
fs.writeFileSync('/tmp/afd-365.txt',L.join('\r\n')+'\r\n');
await A.evaluate(()=>{sector().weeks.forEach(w=>{const s=w.shifts[2]||(w.shifts[2]={...w.shifts[1],name:'3º Turno'});Object.assign(s,{start:'15:30',lunchStart:'18:00',lunchEnd:'19:00',end:'22:00'});w.employees[8].shift=2});render()});
const escala=()=>A.evaluate(()=>JSON.stringify([state.sectors['loja-deposito'].weeks,state.roster['loja-deposito']]));
await A.click('#pontoBtn');await A.waitForTimeout(100);const e0=await escala();
await A.setInputFiles('#afdFile','/tmp/afd-365.txt');await A.waitForTimeout(1200);
const hora=async h=>{await A.fill('#ptEst',h);await A.press('#ptEst','Tab');await A.waitForTimeout(150)};
const am=()=>A.evaluate(()=>{const o={};const h=[...pontoPagina.shadowRoot.querySelectorAll('#ptEstCard h3')].find(x=>/^Amanhã/.test(x.textContent));o.t=h.textContent;const w=h.nextElementSibling;o.l={};w.querySelectorAll('tbody tr').forEach(r=>{const c=[...r.children].map(x=>x.textContent);o.l[c[0].split(' ')[0]]=c.slice(1).join('|').replace(/\u00a0/g,' ')});return o});
await A.click('#ptEstVer');await hora('23:00');let g=await am();const J=JSON.stringify(g);
T('Ana até 23:00: tinha até 20:00, descansa 8h00, só entra 10:00',/^20:00\|8h00\|07:00\|10:00/.test(g.l.Ana||''),J);
T('Carla: até 22:06, descansa 10h06',/^22:06\|10h06\|09:06\|10:00/.test(g.l.Carla||''));
T('Diego, no almoço, também entra',/^20:00/.test(g.l.Diego||''));
T('quem já saiu, folga amanhã ou faltou não entra',!g.l.Bruno&&!g.l.Fabio&&!g.l.Gilda&&!g.l.Helena);
T('título com a conta',/sair às 23:00/.test(g.t));
await A.click('[data-pttipo="est:amanha"]');await A.waitForTimeout(100);
T('filtro Amanhã deixa só essa lista',await A.locator('#ptEstCard tbody tr').count()===Object.keys(g.l).length);
if(process.env.FOTO){await A.click('[data-pttipo="est:"]');await A.waitForTimeout(200);await A.locator('#ptEstCard').screenshot({path:process.env.FOTO})}
await A.click('[data-pttipo="est:"]').catch(()=>{});
await hora('22:00');g=await am();T('às 22:00 a Carla ainda tem 11h',!g.l.Carla&&!!g.l.Ana,JSON.stringify(g.l));
await hora('20:00');g=await am();T('às 20:00 em ponto dá 11h certas: ninguém',Object.keys(g.l).length===0,JSON.stringify(g.l));
await hora('23:00');await A.evaluate(()=>{window.print=()=>{}});await A.click('#ptEstImp');await A.waitForTimeout(400);
T('sai na folha impressa',await A.evaluate(()=>/Amanhã: menos de 11h de descanso se sair às 23:00/.test(window.__ultimaImpressaoPonto)&&/amanhã entra às 07:00/.test(window.__ultimaImpressaoPonto)));
/* sem batida, mas ainda não deu o horário: conta; sem escala amanhã: avisa à parte */
const x=await A.evaluate(()=>{const A=pontoPainel.carregarPonto('2026-12-22'),H=23*60,r=E=>({a:E.amanha.map(x=>x.n.split(' ')[0]),s:E.semAmanha,igor:E.amanha.find(x=>/Igor/.test(x.n))});
 const e1=r(pontoPainel.preverEstouro(A,'2026-12-22',H,930));const p=Object.keys(A.esc).find(k=>/Ana/.test(k));delete A.esc[p]['2026-12-23'];
 return {e1,e2:r(pontoPainel.preverEstouro(A,'2026-12-22',H,930)),igorEsc:A.esc[Object.keys(A.esc).find(k=>/Igor/.test(k))]['2026-12-23'].entrada}});
T('sem escala amanhã é contada à parte',x.e1.s===0&&x.e2.s===1&&!x.e2.a.includes('Ana'),JSON.stringify(x));
/* Igor entra 15:30 hoje e amanhã: tem 11h mesmo saindo 23:00; com entrada amanhã às 08:00, entra na lista sem ter batida */
const y=await A.evaluate(()=>{const A=pontoPainel.carregarPonto('2026-12-22');A.esc[Object.keys(A.esc).find(k=>/Igor/.test(k))]['2026-12-23'].entrada=480;return pontoPainel.preverEstouro(A,'2026-12-22',1380,930).amanha.filter(x=>/Igor/.test(x.n)).map(x=>[x.v.length,x.t])});
T('sem batida ainda, antes do horário dele: avisa',JSON.stringify(y)==='[[0,1260]]',JSON.stringify(y));
/* alerta: quem está no almoço e pela previsão só sai depois do limite */
const z=await A.evaluate(()=>{const A=pontoPainel.carregarPonto('2026-12-22');A.esc[Object.keys(A.esc).find(k=>/Diego/.test(k))]['2026-12-23'].entrada=240;return pontoPainel.conferirDia(A,'2026-12-22',930,false).al.filter(a=>a.k==='DESCANSO ATÉ AMANHÃ').map(a=>a.n+': '+a.d)});
T('alerta também para quem está no almoço',z.length===1&&/Diego.*tem que sair até 17:00/.test(z[0]),z.join());
T('a escala não mudou em nada',await escala()===e0);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
