/* build 329: quem saiu da empresa (marcado no ✏️ corrigir da conferência) não gera mais alerta da data em diante; volta se bater ponto; a escala não muda */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-22T20:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.__rpc=window.__rpc||{};window.__rpc.codigos_ponto=a=>({data:(a.p_pis||[]).map(p=>({pis:p,codigo:'cfff'+p.split('').reverse().join('').slice(0,12)})),error:null})});
const N=['Ana Ribeiro','Bruno Costa','Carla Nunes'];
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=true;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-06';state.selectedSector='loja-deposito';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'})});
 state.selectedWeek=2;render()},N);
const pad=(s,n)=>String(s).padEnd(n,' '),P=i=>String(i).padStart(12,'0');
/* Ana bate de 14 a 18 e para; Bruno e Carla batem todo dia de 14 a 22 */
let k=0;const s=()=>String(++k).padStart(9,'0'),L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'221220262029'];
N.forEach((n,i)=>L.push(s()+'5'+'22122026'+'0800'+'I'+P(i+1)+pad(n.toUpperCase(),52)));
['14','15','16','17','18','21','22'].forEach(d=>N.forEach((n,j)=>{if(j===0&&d>'18')return;['0700','1200','1400','1724'].forEach(h=>L.push(s()+'3'+d+'122026'+h+P(j+1)))}));
fs.writeFileSync('/tmp/afd-329.txt',L.join('\r\n')+'\r\n');
const foto=()=>A.evaluate(()=>JSON.stringify([state.sectors['loja-deposito'].weeks,(state.roster['loja-deposito']||[]).map(r=>r&&{...r,afdCod:0})]));
await A.setInputFiles('#afdFile','/tmp/afd-329.txt');await A.waitForTimeout(1500);
const e0=await foto();
const falta=d=>A.evaluate(d=>pontoPainel.conferirDia(pontoPainel.carregarPonto(d),d,1440,true).al.filter(a=>a.k==='FALTA').map(a=>a.n),d);
const faltas=()=>A.evaluate(()=>Object.fromEntries(afdRelatorio.relatorio('2026-12','loja-deposito').lista.map(p=>[p.nome.split(' ')[0],[...p.faltas].sort().map(d=>d.slice(8)).join()]).filter(x=>x[1])));
T('antes: Ana tem falta no dia 21',(await falta('2026-12-21')).some(n=>/Ana/.test(n)),JSON.stringify(await falta('2026-12-21')));
/* marca pelo ✏️ corrigir, como o gerente faz */
await A.evaluate(()=>{const R=pontoPainel.carregarPonto('2026-12-21');window.__pisAna=Object.keys(R.nomes).find(p=>/Ana/i.test(R.nomes[p]))});
const pis=await A.evaluate(()=>window.__pisAna);
T('a Ana fica num setor (dá para marcar)',!!pis&&!pis.startsWith('fora|'),pis);
await A.evaluate(()=>{const o=state.sectors['loja-deposito'];o.pontoSaiu={'Ana Ribeiro':'2026-12-21'}});
T('marcada: sem falta da Ana no dia 21',!(await falta('2026-12-21')).some(n=>/Ana/.test(n)));
T('nem no dia 22',!(await falta('2026-12-22')).some(n=>/Ana/.test(n)));
T('o dia 18 (antes de sair) continua igual',JSON.stringify(await falta('2026-12-18'))==='[]');
let f=await faltas();T('Relatório do mês: sem falta da Ana depois da saída',!f.Ana,JSON.stringify(f));
T('a lista de quem saiu aparece com o botão de voltar',await A.evaluate(()=>{pontoPainel.fecha&&pontoPainel.fecha();pontoPainel.abre();return new Promise(r=>setTimeout(()=>{const x=pontoPagina.shadowRoot.getElementById('ptSaiu');r(!!x&&/Ana Ribeiro/.test(x.textContent)&&!!x.querySelector('[data-ptvolta]'))},700))}));
/* bateu ponto de novo: volta a aparecer */
await A.evaluate(()=>{const o=state.sectors['loja-deposito'];o.ponto['2026-12-22']=o.ponto['2026-12-22']||{};o.ponto['2026-12-22']['Ana Ribeiro']=[420,720,840,1044]});
T('bateu de novo: a Ana volta a ser acompanhada',await A.evaluate(()=>!Object.keys(pontoPainel.carregarPonto('2026-12-22').saiu).length));
await A.evaluate(()=>{delete state.sectors['loja-deposito'].ponto['2026-12-22']['Ana Ribeiro']});
/* "voltar a acompanhar" tira a marca */
await A.evaluate(()=>new Promise(r=>{pontoPainel.fecha&&pontoPainel.fecha();pontoPainel.abre();setTimeout(()=>{pontoPagina.shadowRoot.querySelector('[data-ptvolta]').click();setTimeout(r,500)},700)}));
T('"voltar a acompanhar" tira a marca e a falta volta',await A.evaluate(()=>!state.sectors['loja-deposito'].pontoSaiu)&&(await falta('2026-12-21')).some(n=>/Ana/.test(n)));
T('a escala não mudou em nada',await foto()===e0);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
