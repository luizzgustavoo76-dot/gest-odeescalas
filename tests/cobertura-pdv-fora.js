/* Build 262: PDV fora dos "PDVs de cada turno" aparece destacado na cobertura, com o motivo; Aplicar PDVs refaz também os dias */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* 1º turno com 9 operadoras e só 4 PDVs marcados (o 2º turno tem 4 marcados e ninguém): na sexta todas trabalham e a 9ª abre um PDV não marcado */
await A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(9);const w=week();w.model='5x2';w.pdvCount=12;
 const offs=[['segunda','terça'],['terça','quarta'],['quarta','quinta'],['segunda','quinta'],['terça','sábado'],['segunda','terça'],['quarta','quinta'],['segunda','sábado'],['terça','quarta']];
 w.employees.forEach((e,k)=>{e.station='caixa';roster()[k].station='caixa';e.name='Op'+(k+1);roster()[k].name=e.name;e.shift=0;e.sundayWork=true;e.offDays=offs[k];e.folgaFixa=[]});
 w.pdvPlan={0:[1,2,3,4],1:[5,6,7,8]};assignPdvs(w,0,true);render()});
const info=await A.evaluate(()=>({s:week().shifts.slice(0,2).map(s=>s.start+'-'+s.end),p:week().employees.map(e=>e.pdv).join(',')}));console.log(JSON.stringify(info));
const sexta=await A.evaluate(()=>{const di=DAYS.findIndex(d=>d[0]==='sexta');return [...document.querySelectorAll('#coverageBoardBody tr')].map(tr=>tr.children[di+1]&&tr.children[di+1].querySelector('.cov-pdv')).filter(Boolean).map(x=>x.innerHTML)});
const fora=sexta.find(h=>/pdv-fora/.test(h));
T('sexta: PDV fora dos marcados aparece destacado',!!fora,sexta.slice(0,3).join(' | '));
T('o destaque explica o motivo (mais operadoras que PDVs marcados)',!!fora&&/não está marcado em PDVs de cada turno/.test(fora)&&/9 operadoras/.test(fora),fora&&fora.slice(0,300));
const av=await A.evaluate(()=>{const a=document.querySelector('.cov-pdv-aviso');return a?a.textContent:''});
T('aviso visível embaixo do título (para o celular)',/na sex: fora dos PDVs marcados/.test(av),av);
T('nos outros dias (alguém do turno de folga) não destaca',await A.evaluate(()=>{const di=DAYS.findIndex(d=>d[0]==='quinta');return ![...document.querySelectorAll('#coverageBoardBody tr')].some(tr=>tr.children[di+1]&&tr.children[di+1].querySelector('.pdv-fora'))}));
/* troca à mão no dia */
await A.evaluate(()=>{const w=week(),e=w.employees[2];w.pdvDia={segunda:{[e.id]:11}};render()});
const seg=await A.evaluate(()=>{const di=DAYS.findIndex(d=>d[0]==='segunda');return [...document.querySelectorAll('#coverageBoardBody tr')].map(tr=>tr.children[di+1]&&tr.children[di+1].querySelector('.pdv-fora')).filter(Boolean).map(x=>x.title)[0]||''});
T('PDV trocado à mão no dia aparece como "trocado à mão"',/trocado à mão só neste dia/.test(seg),seg);
await A.evaluate(()=>{document.querySelector('.tab[data-tab=rules]').click()});await A.waitForTimeout(200);
await A.evaluate(()=>{window.__t=[];const o=window.toast;window.toast=function(m){__t.push(String(m));return o.apply(this,arguments)};document.getElementById('applyPdvPlan').click()});await A.waitForTimeout(200);
T('Aplicar PDVs nesta semana tira as trocas à mão dos dias',await A.evaluate(()=>!week().pdvDia));
T('e avisa',await A.evaluate(()=>__t.some(t=>/e os dias também \(1 troca feita à mão/.test(t))),await A.evaluate(()=>__t.join(' | ')));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
