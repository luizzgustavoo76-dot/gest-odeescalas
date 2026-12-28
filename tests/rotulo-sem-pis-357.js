/* build 357: quem veio sem nome em versões antigas ficou com o rótulo "PIS 0123…" guardado; ao abrir o arquivo, o rótulo perde o número */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-22T20:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const N=['Ana Ribeiro','Bruno Costa'];
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=true;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-06';state.selectedSector='loja-deposito';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'})});
 /* guardado por uma versão antiga: chave e rótulo com o número */
 const f0=state.sectors[afdConferir.setoresConta()[0]];f0.pontoFora={nomes:{'000000000077':'PIS 000000000077','000000000088':'PIS 000000000088'},ponto:{'2026-12-18':{'000000000077':[420,720],'000000000088':[420]}}};
 state.selectedWeek=2;render()},N);
const fn=()=>A.evaluate(()=>{const f=state.sectors[afdConferir.setoresConta()[0]].pontoFora||{};return JSON.stringify(f)});
/* arquivo novo, também sem os nomes de quem não está na escala */
await A.evaluate(()=>{window.__rpc=window.__rpc||{};window.__rpc.codigos_ponto=a=>({data:(a.p_pis||[]).map(p=>({pis:p,codigo:'cfff'+p.split('').reverse().join('').slice(0,12)})),error:null})});
const pad=(s,n)=>String(s).padEnd(n,' '),P=i=>String(i).padStart(12,'0');
let k=0;const s=()=>String(++k).padStart(9,'0'),L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'221220262029'];
N.forEach((n,i)=>L.push(s()+'5'+'22122026'+'0800'+'I'+P(i+1)+pad(n.toUpperCase(),52)));
['21','22'].forEach(d=>[1,2,77,88].forEach(j=>['0700','1200','1400','1724'].forEach(h=>L.push(s()+'3'+d+'122026'+h+P(j)))));
fs.writeFileSync('/tmp/afd-357.txt',L.join('\r\n')+'\r\n');
await A.setInputFiles('#afdFile','/tmp/afd-357.txt');await A.waitForTimeout(600);
await A.evaluate(()=>document.querySelectorAll('#afdSemNomes [data-e="abre"]').forEach(b=>b.click()));await A.waitForTimeout(1200);
const j=await fn();
T('nenhum número de PIS sobra no que ficou guardado',!/0{6,}77|0{6,}88/.test(j),j.slice(0,300));
T('o rótulo vira "SEM NOME" com o fim do código',/SEM NOME [0-9a-f]{4}/.test(j)&&!/PIS\s*\d/.test(j),j.slice(0,300));
T('as batidas antigas continuam guardadas',/\[420,720\]/.test(j));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
