/* build 323: arquivo do relógio sem os nomes — avisa antes de abrir e não transforma quem não foi reconhecido em falta */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-22T20:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* build 328: como no site de verdade, o banco devolve o código de cada PIS (o mesmo código com ou sem nome no arquivo) */
await A.evaluate(()=>{window.__rpc=window.__rpc||{};window.__rpc.codigos_ponto=a=>({data:(a.p_pis||[]).map(p=>({pis:p,codigo:'cfff'+p.split('').reverse().join('').slice(0,12)})),error:null})});
const N=['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves','Elisa Moura','Fabio Prado','Gilda Reis','Helena Dias'];
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=true;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-06';state.selectedSector='loja-deposito';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'})});
 state.selectedWeek=2;render()},N);
const pad=(s,n)=>String(s).padEnd(n,' '),P=i=>String(i).padStart(12,'0');
/* comNome: quem tem cadastro no arquivo; Ana (1) falta dia 17; todos os outros batem todo dia de 14 a 22 */
const arq=(nome,comNome)=>{let k=0;const s=()=>String(++k).padStart(9,'0'),L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'221220262029'];
 comNome.forEach(i=>L.push(s()+'5'+'22122026'+'0800'+'I'+P(i)+pad(N[i-1].toUpperCase(),52)));
 ['14','15','16','17','18','21','22'].forEach(d=>N.forEach((n,j)=>{if(d==='17'&&j===0)return;['0700','1200','1400','1724'].forEach(h=>L.push(s()+'3'+d+'122026'+h+P(j+1)))}));
 fs.writeFileSync('/tmp/'+nome,L.join('\r\n')+'\r\n')};
arq('afd-323-sem.txt',[1]);arq('afd-323-com.txt',[1,2,3,4,5,6,7,8]);
/* build 328: o código do relógio guardado na ficha (afdCod) liga a pessoa ao ponto e não é escala, como no semTocarNaEscala */
const foto=()=>A.evaluate(()=>JSON.stringify([state.sectors['loja-deposito'].weeks,(state.roster['loja-deposito']||[]).map(r=>r&&{...r,afdCod:0})])),e0=await foto();
const guardado=()=>A.evaluate(()=>!!(state.sectors['loja-deposito'].ponto||Object.values(state.sectors).some(s=>s.pontoFora)));
const faltas=()=>A.evaluate(()=>Object.fromEntries(afdRelatorio.relatorio('2026-12','loja-deposito').lista.map(p=>[p.nome.split(' ')[0],[...p.faltas].sort().map(d=>d.slice(8)).join()]).filter(x=>x[1])));
const painel=d=>A.evaluate(d=>pontoPainel.conferirDia(pontoPainel.carregarPonto(d),d,1440,true).al.filter(a=>a.k==='FALTA').map(a=>a.n),d);
await A.setInputFiles('#afdFile','/tmp/afd-323-sem.txt');await A.waitForSelector('#afdSemNomes');
const tx=(await A.innerText('#afdSemNomes')).replace(/\s+/g,' ');
T('avisa que veio sem os nomes, com a contagem',/7 de 8 pessoas/.test(tx),tx);
T('orienta a data inicial e a final',/data inicial: 01\/01\/2014/.test(tx)&&/data final: hoje/.test(tx));
if(process.env.FOTO)await A.screenshot({path:process.env.FOTO+'-aviso.png'});
await A.click('#afdSemNomes [data-e="nao"]');await A.waitForTimeout(300);
T('"Vou gerar de novo" não guarda nada',!(await guardado())&&!(await A.evaluate(()=>document.getElementById('afdSemNomes'))));
await A.setInputFiles('#afdFile','/tmp/afd-323-sem.txt');await A.waitForSelector('#afdSemNomes');await A.click('#afdSemNomes [data-e="abre"]');await A.waitForTimeout(900);
T('"Abrir assim mesmo" abre a conferência com o aviso',await A.evaluate(()=>/sem os nomes de 7 de 8 pessoas/.test((pontoPagina.shadowRoot.getElementById('ptSemNomes')||{}).textContent||'')));
let f=await faltas();T('só a falta de quem tem nome aparece no Relatório do mês',JSON.stringify(f)==='{"Ana":"17"}',JSON.stringify(f));
T('e na conferência do dia',JSON.stringify(await painel('2026-12-17'))==='["Ana Ribeiro"]');
/* faltas falsas que já estavam guardadas de uma importação antiga deixam de aparecer, sem apagar o guardado */
await A.evaluate(()=>{state.sectors['loja-deposito'].confDia['2026-12-10']={'Bruno Costa':{p:'',a:[['erro','Sem nenhuma batida (faltou ou não bateu o ponto)']],s:null}}});
f=await faltas();T('falta falsa já guardada não aparece',!f.Bruno,JSON.stringify(f));
T('o que estava guardado continua lá',await A.evaluate(()=>!!state.sectors['loja-deposito'].confDia['2026-12-10']['Bruno Costa']));
await A.evaluate(()=>{pontoPainel.fecha&&pontoPainel.fecha();document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());afdRelatorio.abreRelatorio()});
T('Relatório do mês mostra o aviso',/sem os nomes de 7 de 8/.test(await A.innerText('.afd-sem-nomes')));
if(process.env.FOTO)await A.screenshot({path:process.env.FOTO+'-relatorio.png'});
await A.evaluate(()=>delete state.sectors['loja-deposito'].confDia['2026-12-10']);
/* o arquivo completo resolve tudo, sem perguntar */
await A.setInputFiles('#afdFile','/tmp/afd-323-com.txt');await A.waitForTimeout(1200);
T('arquivo com os nomes abre direto, sem o aviso',await A.evaluate(()=>!document.getElementById('afdSemNomes')&&!pontoPagina.shadowRoot.getElementById('ptSemNomes')&&!afdConferir.semNomes()));
f=await faltas();T('a falta de verdade continua aparecendo',f.Ana==='17'&&Object.keys(f).length===1,JSON.stringify(f));
/* depois do completo, um arquivo curto sem nomes não cria falta para quem já era conhecido */
await A.evaluate(()=>{const s=state.sectors['loja-deposito'];['2026-12-21','2026-12-22'].forEach(d=>{delete s.ponto[d]['Bruno Costa']});delete s.confDia['2026-12-21'];
 /* build 358: o app agora lembra das pessoas pelo código; aqui é uma conta que ainda não tem essa lembrança */
 Object.values(state.sectors).forEach(x=>{delete x.pontoNomes;delete x.pontoFora});Object.values(state.roster).forEach(l=>l.forEach(r=>r&&delete r.afdCod))});
await A.setInputFiles('#afdFile','/tmp/afd-323-sem.txt');await A.waitForSelector('#afdSemNomes');await A.click('#afdSemNomes [data-e="abre"]');await A.waitForTimeout(900);
f=await faltas();T('quem já era conhecido não vira falta nos dias novos',!f.Bruno,JSON.stringify(f));
T('nem na conferência do dia',!(await painel('2026-12-21')).some(n=>/Bruno/.test(n)));
/* build 358: com a lembrança do arquivo completo, o mesmo arquivo curto abre direto, sem aviso */
await A.setInputFiles('#afdFile','/tmp/afd-323-com.txt');await A.waitForTimeout(1200);
await A.setInputFiles('#afdFile','/tmp/afd-323-sem.txt');await A.waitForTimeout(1200);
T('depois do arquivo completo, o curto abre sem o aviso',await A.evaluate(()=>!document.getElementById('afdSemNomes')&&!afdConferir.semNomes()));
f=await faltas();T('e só a falta de verdade aparece',JSON.stringify(f)==='{"Ana":"17"}',JSON.stringify(f));
T('a escala não mudou em nada',await foto()===e0);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
