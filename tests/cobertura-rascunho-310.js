/* build 310: cobertura por hora no formato das folgas: + e − anotam num rascunho, o quadro mostra como fica e só muda no "Aplicar" */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.evaluate(()=>window.TESTE_AUTO_OK=1);await A.waitForTimeout(600);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-11-08';setActive(12);week().employees.forEach((e,i)=>e.sundayWork=i<5);suggestOffFor(week());boardPosto='';modoAjuste=true;render()});
const toast=()=>A.evaluate(()=>{const t=document.getElementById('toast');return t.hidden?'':t.textContent});
const limpaToast=()=>A.evaluate(()=>{document.getElementById('toast').hidden=true;toastErroEm=0;toastEm=0});
const folgas=()=>A.evaluate(()=>JSON.stringify(week().employees.map(e=>e.offDays)));
/* faixa e grupo: quem cobre a faixa; precisa de alguém trabalhando na segunda e alguém de folga na sexta */
const alvo=await A.evaluate(()=>{const btns=[...document.querySelectorAll('#coverageBoardBody .oa-b[data-day="segunda"][data-dl="-1"]')];
 for(const bt of btns){const ini=bt.dataset.ini,fim=bt.dataset.fim,mem=cobMembros('',ini,fim);const seg=mem.filter(e=>worksOn(e,'segunda',0)).length,sexOff=mem.filter(e=>!worksOn(e,'sexta',0)&&!ausente(e,'sexta',0)).length;
  if(seg>0&&sexOff>0&&mem.some(e=>worksOn(e,'segunda',0)&&!worksOn(e,'sexta',0)))return {ini,fim,seg,sex:mem.filter(e=>worksOn(e,'sexta',0)).length,ids:mem.map(e=>e.id)}}
 return null});
T('achou uma faixa com gente na segunda e folga na sexta',!!alvo,JSON.stringify(alvo));
const trab=(d)=>A.evaluate(([a,d])=>week().employees.filter(e=>a.ids.includes(e.id)&&worksOn(e,d,0)).length,[alvo,d]);
const f0=await folgas();const outros0=[];for(const d of ['terça','quarta','quinta','sábado'])outros0.push(await trab(d));
await limpaToast();
await A.click(`#coverageBoardBody .oa-b[data-day="segunda"][data-ini="${alvo.ini}"][data-dl="-1"]`);await A.waitForTimeout(200);
T('− na segunda não muda a escala',await folgas()===f0);
T('− na segunda não dá erro',!/^Erro/.test(await toast()),await toast());
const cel=await A.evaluate(a=>{const tr=[...document.querySelectorAll('#coverageBoardBody tr')].find(t=>t.children[0].textContent===a.ini+'–'+a.fim);return tr.children[2].innerText},alvo);
T('célula da segunda mostra "−1 no rascunho"',/−1 no rascunho/.test(cel),cel.replace(/\n/g,' '));
const bar1=await A.evaluate(()=>({txt:document.querySelector('.cob-rasc').innerText,dis:document.getElementById('cobAplicar').disabled}));
T('barra pede o dia que ganha a pessoa e o Aplicar fica bloqueado',/falta escolher o dia que ganha/.test(bar1.txt)&&bar1.dis,bar1.txt.replace(/\n/g,' '));
await A.click(`#coverageBoardBody .oa-b[data-day="sexta"][data-ini="${alvo.ini}"][data-dl="1"]`);await A.waitForTimeout(200);
T('+ na sexta também não muda a escala',await folgas()===f0);
const prev=await A.evaluate(a=>{const tr=[...document.querySelectorAll('#coverageBoardBody tr')].find(t=>t.children[0].textContent===a.ini+'–'+a.fim);return {seg:tr.children[2].innerText,sex:tr.children[6].innerText,dis:document.getElementById('cobAplicar').disabled,bar:document.querySelector('.cob-rasc').innerText}},alvo);
T('prévia: segunda com 1 a menos ("era")',new RegExp('^'+(alvo.seg-1)+'\\b[\\s\\S]*era '+alvo.seg).test(prev.seg),prev.seg.replace(/\n/g,' '));
T('prévia: sexta com 1 a mais ("era")',new RegExp('^'+(alvo.sex+1)+'\\b[\\s\\S]*era '+alvo.sex).test(prev.sex),prev.sex.replace(/\n/g,' '));
T('prévia lista quem muda e libera o Aplicar',!prev.dis&&/passa para/.test(prev.bar),prev.bar.replace(/\n/g,' '));
T('Ainda nada mudou na escala antes do Aplicar',await folgas()===f0);
await limpaToast();
await A.click('#cobAplicar');await A.waitForTimeout(300);
const ap=await toast();
T('Aplicar dá retorno verde',/Cobertura aplicada/.test(ap),ap);
T('depois do Aplicar: segunda com 1 a menos e sexta com 1 a mais',await trab('segunda')===alvo.seg-1&&await trab('sexta')===alvo.sex+1);
{const o=[];for(const d of ['terça','quarta','quinta','sábado'])o.push(await trab(d));T('os outros dias do grupo não mudam',o.join()===outros0.join(),outros0+' → '+o)}
T('total de folgas igual',await A.evaluate(f=>week().employees.reduce((t,e)=>t+e.offDays.length,0)===JSON.parse(f).reduce((t,x)=>t+x.length,0),f0));
T('rascunho some depois do Aplicar',await A.evaluate(()=>!cobRascAtivo()&&!document.getElementById('cobAplicar')));
T('Desfazer em lote volta para antes',await A.evaluate(()=>!!(state.undo&&state.undo[state.selectedSector])));
/* descartar */
const f1=await folgas();
await A.click(`#coverageBoardBody .oa-b[data-day="segunda"][data-ini="${alvo.ini}"][data-dl="1"]`).catch(()=>{});
await A.click(`#coverageBoardBody .oa-b[data-day="sexta"][data-ini="${alvo.ini}"][data-dl="-1"]`).catch(()=>{});
await A.waitForTimeout(200);
T('rascunho de volta aparece',await A.evaluate(()=>!!cobRascAtivo()));
await A.click('#cobDescartar');await A.waitForTimeout(200);
T('Descartar: escala igual e rascunho limpo',await folgas()===f1&&await A.evaluate(()=>!cobRascAtivo()));
/* semana travada */
await A.evaluate(()=>{week().travada=true;render()});await limpaToast();
await A.click(`#coverageBoardBody .oa-b[data-day="segunda"][data-ini="${alvo.ini}"][data-dl="-1"]`);await A.waitForTimeout(200);
T('semana travada: avisa e não anota',/travada/.test(await toast())&&await A.evaluate(()=>!cobRascAtivo()),await toast());
await A.evaluate(()=>{delete week().travada;render()});
/* rascunho é da semana: trocar de semana não leva junto */
await A.click(`#coverageBoardBody .oa-b[data-day="segunda"][data-ini="${alvo.ini}"][data-dl="-1"]`);await A.waitForTimeout(100);
T('trocar de semana não leva o rascunho',await A.evaluate(()=>{state.selectedWeek=1;render();const r=!cobRascAtivo();state.selectedWeek=0;render();return r&&!!cobRascAtivo()}));
/* "Quem pode trocar de turno" fica recolhido: não abre sozinho ao mexer na cobertura ou nas folgas */
T('"Quem pode trocar de turno" começa recolhido',await A.evaluate(()=>!document.querySelector('.pt-box').open));
await A.click(`#coverageBoardBody .oa-b[data-day="sexta"][data-ini="${alvo.ini}"][data-dl="-1"]`);await A.waitForTimeout(150);
await A.evaluate(()=>{const b=document.querySelector('#offAnalysis [data-oa="dia"][data-dl="1"]');if(b)b.click()});await A.waitForTimeout(150);
T('continua recolhido depois de mexer na cobertura e nas folgas',await A.evaluate(()=>!document.querySelector('.pt-box').open));
await A.evaluate(()=>{const d=document.querySelector('.pt-box');d.open=true});await A.waitForTimeout(100);await A.evaluate(()=>render());
T('se o gerente abrir, fica aberto',await A.evaluate(()=>document.querySelector('.pt-box').open));
await A.evaluate(()=>{const d=document.querySelector('.pt-box');d.open=false});await A.waitForTimeout(100);await A.evaluate(()=>render());
T('se fechar, fica fechado',await A.evaluate(()=>!document.querySelector('.pt-box').open));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
