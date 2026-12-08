/* Build 258: "Quem pode trocar de turno" no Ajustar escala por aqui */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* padaria (sem postos): 6 pessoas, turnos 1 e 2; ninguém de folga na terça → + no fim da tarde só com troca de turno */
await A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='padaria';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{e.name='P'+(k+1);roster()[k].name=e.name;e.sundayWork=k<3?wi%2===0:wi%2===1;e.folgaFixa=[];e.shift=k<4?0:1;e.offDays=e.sundayWork?['quarta','quinta']:['sexta']})});
 state.selectedWeek=0;render()});
const t2=await A.evaluate(()=>{const w=week();return {n:w.shifts.length,s:w.shifts.map(s=>s.start+'-'+s.end+' alm '+s.lunchStart)}});
console.log('turnos',JSON.stringify(t2));
/* liga o ajuste */
await A.evaluate(()=>document.querySelector('[data-ajuste]').click());await A.waitForTimeout(200);
T('com o ajuste ligado aparece "Quem pode trocar de turno"',await A.evaluate(()=>!!document.querySelector('.pt-box')&&/Quem pode trocar de turno/.test(document.querySelector('.pt-box').innerText)));
T('lista os turnos com as pessoas',await A.evaluate(()=>document.querySelectorAll('.pt-box [data-pt-turno]').length>=2&&document.querySelectorAll('.pt-box [data-pt-id]').length===6));
/* a faixa coberta só pelo 2º turno, terça */
const faixa=await A.evaluate(()=>{const w=week(),s1=w.shifts[0],s2=w.shifts[1];const a=Math.max(mins(s1.end),mins(s2.lunchEnd));const ini=time(Math.ceil(a/60)*60),fim=time(Math.ceil(a/60)*60+60);return {ini,fim,ok:mins(fim)<=Math.min(mins(s2.end),mins(fechaSem()))}});
console.log('faixa',JSON.stringify(faixa));
const antes=await A.evaluate(f=>coverDetalhe(DAYS.find(d=>d[0]==='terça'),f.ini,f.fim,week().employees).n,faixa);
/* sem ninguém marcado: erro */
let msg=await A.evaluate(f=>{window.__t=[];const o=window.toast;window.toast=function(m){__t.push(String(m));return o.apply(this,arguments)};
 const btn=document.querySelector(`[data-oa="faixa"][data-day="terça"][data-ini="${f.ini}"][data-dl="1"]`);if(!btn)return 'sem botão';btn.click();return __t.join(' | ')},faixa);
T('sem ninguém marcado: não troca turno e avisa',/Erro/.test(msg)&&await A.evaluate(f=>coverDetalhe(DAYS.find(d=>d[0]==='terça'),f.ini,f.fim,week().employees).n,faixa)===antes,msg);
/* marca o 1º turno inteiro */
await A.evaluate(()=>{const c=document.querySelector('.pt-box [data-pt-turno="0"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('marcar o turno marca as pessoas dele',await A.evaluate(()=>JSON.stringify(sector().podeTrocar))==='[1,2,3,4]',await A.evaluate(()=>JSON.stringify(sector().podeTrocar)));
msg=await A.evaluate(f=>{__t=[];document.querySelector(`[data-oa="faixa"][data-day="terça"][data-ini="${f.ini}"][data-dl="1"]`).click();return __t.join(' | ')},faixa);
const depois=await A.evaluate(f=>coverDetalhe(DAYS.find(d=>d[0]==='terça'),f.ini,f.fim,week().employees).n,faixa);
T('+ na faixa: uma pessoa marcada passa para o 2º turno e a cobertura sobe',depois===antes+1&&/passou do .* para o /.test(msg),antes+'→'+depois+' '+msg);
T('só na semana aberta',await A.evaluate(()=>{const n=k=>sector().weeks[k].employees.filter(e=>e.shift===1).length;return n(0)===3&&n(1)===2}));
T('sem erro novo na conformidade',await A.evaluate(()=>!compliance().some(x=>x.level==='erro')),await A.evaluate(()=>compliance().filter(x=>x.level==='erro').map(x=>x.text).join(' | ')));
await A.waitForTimeout(1500);
T('marcações salvas na nuvem com o setor',await A.evaluate(()=>{const r=__db.escalas.find(e=>e.setor==='padaria');return r&&JSON.stringify(r.dados.podeTrocar)==='[1,2,3,4]'}));
/* desmarcar uma pessoa */
await A.evaluate(()=>{const c=document.querySelector('.pt-box [data-pt-id="2"]');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(100);
T('desmarcar uma pessoa tira só ela',await A.evaluate(()=>JSON.stringify(sector().podeTrocar))==='[1,3,4]');
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
