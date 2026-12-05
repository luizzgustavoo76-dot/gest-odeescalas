const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(10);setShiftCount(2);
 const ps=postKeys();sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station=i<6?'caixa':i<8?ps.find(p=>p!=='caixa'):ps.filter(p=>p!=='caixa')[1]||ps[1];e.shift=i%2}));
 sector().weeks[0].employees.forEach((e,i)=>roster()[i].station=e.station);render()});
await A.click('[data-tab="shifts"]').catch(()=>{});
const geral=await A.evaluate(()=>JSON.stringify({s:sector().weeks.map(w=>w.shifts.map(x=>x.start+'/'+x.lunchStart)),e:sector().weeks.map(w=>w.employees.map(e=>e.shift))}));
const P=await A.evaluate(()=>postKeys());
T('checkbox "Turnos por posto" aparece na aba Turnos',await A.evaluate(()=>!!document.querySelector('[data-porposto]')));
await A.evaluate(()=>{const c=document.querySelector('[data-porposto]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
const on=await A.evaluate(()=>{const w=week();return {n:w.shifts.length,postos:[...new Set(w.shifts.map(s=>s.posto))],ok:w.employees.every(e=>w.shifts[e.shift].posto===e.station),hor:w.employees.map(e=>w.shifts[e.shift].start+'/'+w.shifts[e.shift].lunchStart)}});
const horAntes=await A.evaluate((g)=>{g=JSON.parse(g);return week().employees.map((e,i)=>{const s=g.s[0][g.e[0][i]];return s})},geral);
T('ligado: cada posto ganha uma cópia dos turnos (2 por posto)',on.n===2*P.length&&on.postos.length===P.length,JSON.stringify(on));
T('cada pessoa fica num turno do seu posto',on.ok);
T('ninguém muda de horário ao ligar',JSON.stringify(on.hor)===JSON.stringify(horAntes),JSON.stringify([on.hor,horAntes]));
T('quantidade de turnos geral some (é por posto)',await A.evaluate(()=>document.getElementById('shiftCount').closest('.setting-block').hidden));
T('um cartão por posto com "Editar turnos deste posto"',await A.evaluate((n)=>document.querySelectorAll('.ppt-card [data-pp-edit]').length===n,P.length));
const F=P.find(p=>p!=='caixa');
await A.click(`[data-pp-edit="${F}"]`);await A.waitForTimeout(200);
T('abre a janela do posto',await A.evaluate(()=>!!document.querySelector('#ppModal .pp-box')));
// muda a entrada do 1º turno desse posto
const idxF=await A.evaluate((F)=>week().shifts.findIndex(s=>s.posto===F),F);
await A.evaluate((i)=>{const el=document.querySelector(`#ppModal [data-shift="${i}"][data-field="start"]`);el.value='08:00';el.dispatchEvent(new Event('change',{bubbles:true}))},idxF);await A.waitForTimeout(200);
const mud=await A.evaluate((F)=>{const w=week();return {f:w.shifts.filter(s=>s.posto===F).map(s=>s.start),c:w.shifts.filter(s=>s.posto==='caixa').map(s=>s.start)}},F);
T('mudar o turno de um posto não mexe no caixa',mud.f[0]==='08:00'&&JSON.stringify(mud.c)===JSON.stringify(JSON.parse(geral).s[0].map(x=>x.split('/')[0])),JSON.stringify(mud));
T('a janela continua aberta e atualizada',await A.evaluate((i)=>document.querySelector(`#ppModal [data-shift="${i}"][data-field="start"]`)?.value==='08:00',await A.evaluate((F)=>week().shifts.findIndex(s=>s.posto===F),F)));
// adicionar e remover turno no posto
await A.click(`#ppModal [data-pp-add="${F}"]`);await A.waitForTimeout(200);
T('+ Adicionar turno cria o 3º turno só nesse posto',await A.evaluate((F)=>week().shifts.filter(s=>s.posto===F).length===3&&week().shifts.filter(s=>s.posto==='caixa').length===2,F));
const del=await A.evaluate((F)=>week().shifts.map((s,i)=>[s,i]).filter(x=>x[0].posto===F)[2][1],F);
await A.click(`#ppModal [data-pp-del="${del}"]`);await A.waitForTimeout(200);
T('Remover tira o turno',await A.evaluate((F)=>week().shifts.filter(s=>s.posto===F).length===2,F));
// seletor de turno da pessoa só mostra turnos do posto dela
const opts=await A.evaluate((F)=>{const i=week().employees.findIndex(e=>e.station===F);return [...document.querySelectorAll(`#scheduleTable select[data-field="shift"][data-employee="${i}"] option`)].map(o=>week().shifts[+o.value].posto)},F);
T('seletor de turno da pessoa só tem turnos do posto dela',opts.length===2&&opts.every(p=>p===F),JSON.stringify(opts));
// almoço coincidente só olha o posto
const ci=await A.evaluate(()=>week().shifts.map((s,i)=>[s,i]).filter(x=>x[0].posto==='caixa').map(x=>x[1]));
await A.evaluate(()=>{toastErroEm=0});
await A.evaluate(([a,b])=>{const w=week();const v=w.shifts[a].lunchStart;const el=document.querySelector(`[data-shift="${b}"][data-field="lunchStart"]`)||null;w.autoAlmoco=false;render()},ci);
await A.evaluate((F)=>{const i=week().shifts.findIndex(s=>s.posto==='caixa');abrePpModal('caixa')},F);
await A.evaluate((ci)=>{const w=week();const el=document.querySelector(`#ppModal [data-shift="${ci[1]}"][data-field="lunchStart"]`);el.value=w.shifts[ci[0]].lunchStart;el.dispatchEvent(new Event('change',{bubbles:true}))},ci);await A.waitForTimeout(200);
T('alerta amarelo diz qual posto fica sem ninguém',await A.evaluate(()=>/o posto Operadora Caixa fica sem nenhuma/.test(document.getElementById('toast').textContent)),await A.evaluate(()=>document.getElementById('toast').textContent));
await A.click('#ppModal [data-pp-close]');
// replicar o posto
await A.evaluate((F)=>{abrePpModal(F)},F);await A.click(`#ppModal [data-pp-rep="${F}"]`);await A.waitForTimeout(200);
T('replicar leva os turnos do posto às próximas semanas',await A.evaluate((F)=>sector().weeks.every(w=>w.shifts.filter(s=>s.posto===F)[0].start==='08:00'),F));
await A.click('#ppModal [data-pp-close]');
// desligar: volta tudo como era
await A.evaluate(()=>{const c=document.querySelector('[data-porposto]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
const back=await A.evaluate(()=>JSON.stringify({s:sector().weeks.map(w=>w.shifts.map(x=>x.start+'/'+x.lunchStart)),e:sector().weeks.map(w=>w.employees.map(e=>e.shift))}));
T('desligar volta exatamente os turnos gerais de antes',back===geral,back+' vs '+geral);
// ligar de novo: volta a configuração por posto
await A.evaluate(()=>{const c=document.querySelector('[data-porposto]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('ligar de novo traz os turnos por posto guardados',await A.evaluate((F)=>sector().weeks.every(w=>w.shifts.filter(s=>s.posto===F)[0].start==='08:00')&&week().employees.every(e=>week().shifts[e.shift].posto===e.station),F));
// gerar não tira ninguém do posto
await A.evaluate(()=>{window.confirm=()=>true});
await A.evaluate(async()=>{try{await generateAll()}catch(e){}});await A.waitForTimeout(1500);
const ask=await A.$('.ask-actions [data-a="1"]');if(ask){await ask.click();await A.waitForTimeout(1500)}
T('depois do Gerar, todo mundo continua em turno do seu posto',await A.evaluate(()=>sector().weeks.every(w=>w.employees.every(e=>w.shifts[e.shift]&&w.shifts[e.shift].posto===e.station))));
// trocar o posto da pessoa: vai para um turno do novo posto
await A.evaluate((F)=>{const w=week();w.employees[0].station=F;roster()[0].station=F;render()},F);
T('trocou de posto: vai para um turno do novo posto',await A.evaluate((F)=>week().shifts[week().employees[0].shift].posto===F,F));
// impressão e WhatsApp sem erro
await A.evaluate(async()=>{await buildPrintHtml(false);textoWhats()});
await A.evaluate(()=>renderOffAnalysis());
const quadro=await A.evaluate(()=>{const t=document.querySelector('.oa-unif');if(!t)return null;const r={};let g='';[...t.querySelectorAll('tr')].forEach(tr=>{if(tr.classList.contains('oa-grp'))g=tr.textContent.trim();else if(g&&!tr.classList.contains('oa-subtotal')&&tr.querySelector('th.oa-row')&&!/^Total/.test(tr.querySelector('th.oa-row').textContent))(r[g]=r[g]||[]).push(tr.querySelector('th.oa-row').textContent)});return r});
T('análise de folgas: cada posto lista só os turnos dele',quadro&&Object.values(quadro).every(l=>l.length===2),JSON.stringify(quadro));
T('Pessoas por posto e turno: cada posto só com os turnos dele',await A.evaluate(()=>[...document.querySelectorAll('.oa-turnos tbody tr')].every(tr=>tr.querySelectorAll('td').length===2)));
T('PDVs de cada turno: só os turnos da Operadora Caixa',await A.evaluate(()=>{const h=pdvPlanPanel?pdvPlanPanel():'';const n=(h.match(/class="pdv-shift"/g)||[]).length;return n===week().shifts.filter(s=>s.posto==='caixa').length}));
T('WhatsApp mostra o posto junto do turno',await A.evaluate(()=>textoWhats().split('\n').filter(l=>/º turno\*/.test(l)).every(l=>/\* ?[^*]+ · \d+º turno\*/.test(l)||/^\*[A-ZÀ-ú][^*]* · \dº turno\*/.test(l))));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
