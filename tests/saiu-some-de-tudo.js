/* build 280: quem saiu da escala não aparece em lugar nenhum das semanas em que saiu (varredura de todas as abas, dia, feriado, domingo) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-12T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(8)}
 const ps=postKeys();sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.name='Pessoa'+String.fromCharCode(65+k)+' Silva';roster()[k].name=e.name;e.station=k<6?'caixa':ps.find(p=>p!=='caixa');roster()[k].station=e.station;e.shift=0}));
 roster()[2].name='Zuleica Saiu';sector().weeks.forEach(w=>w.employees[2].name='Zuleica Saiu');state.selectedWeek=1;render();window.__r=removeEmployee(2)});
await A.waitForTimeout(200);await A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();o.querySelector('[data-e="daqui"]').click()});await A.waitForTimeout(300);
for(const wi of [1,2,3]){await A.evaluate(wi=>{state.selectedWeek=wi;render()},wi);
 for(const t of ['team','shifts','rotation','gen','rules']){await A.evaluate(t=>document.querySelector('[data-tab='+t+']').click(),t);await A.waitForTimeout(120);
  const hits=await A.evaluate(()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(/Zuleica/.test(n.textContent)&&n.parentElement.offsetParent&&!n.parentElement.closest('#sairamBox,#resumoCiclo,.notice-line,option[selected]'))out.push(n.textContent.trim().slice(0,60))}return out});
  T('Semana '+(wi+1)+' aba '+t+': não aparece',!hits.length,hits.join(' | '))}
 const dia=await A.evaluate(wi=>DAYS.some(d=>{const p=pessoasDoDia(wi,d[0]);return [...p.trab,...p.folga,...p.aus].some(x=>/Zuleica/.test(x.e.name))}),wi);
 T('Semana '+(wi+1)+': escala do dia sem ela',!dia);
 T('Semana '+(wi+1)+': feriado não lista ela',await A.evaluate(()=>!gruposFeriado().some(([k,l])=>l.some(e=>/Zuleica/.test(e.name)))));
 T('Semana '+(wi+1)+': PDVs de cada turno conta 5 operadoras',await A.evaluate(()=>/5 operadoras neste horário/.test(pdvPlanPanel().replace(/<[^>]+>/g,' '))));
 T('Semana '+(wi+1)+': 7 ativas',await A.evaluate(()=>document.getElementById('operatorsTag').textContent==='7 ativas'));}
await A.evaluate(()=>{state.selectedWeek=0;render()});
T('Semana 1 continua com ela',await A.evaluate(()=>document.getElementById('scheduleTable').innerText.includes('Zuleica')));
/* quem entra depois também não aparece nas semanas anteriores */
await A.evaluate(()=>{state.selectedWeek=2;render();addEmployee('caixa','Nova Entrada')});
for(const wi of [0,1]){await A.evaluate(wi=>{state.selectedWeek=wi;render()},wi);
 for(const t of ['team','shifts','rotation','gen','rules']){await A.evaluate(t=>document.querySelector('[data-tab='+t+']').click(),t);await A.waitForTimeout(120);
  const hits=await A.evaluate(()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while(n=w.nextNode()){if(/Nova Entrada/.test(n.textContent)&&n.parentElement.offsetParent&&!n.parentElement.closest('.notice-line,#resumoCiclo'))out.push(n.textContent.trim().slice(0,60))}return out});
  T('Semana '+(wi+1)+' aba '+t+': quem entra na Semana 3 não aparece',!hits.length,hits.join(' | '))}
 T('Semana '+(wi+1)+': escala do dia sem ela',await A.evaluate(wi=>!DAYS.some(d=>{const p=pessoasDoDia(wi,d[0]);return [...p.trab,...p.folga,...p.aus].some(x=>/Nova Entrada/.test(x.e.name))}),wi));}
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
