/* Build 263: no dia, a operadora do 1º turno fica no PDV marcado para o turno dela; quem entra mais tarde (2º turno no PDV 1 por revezamento) é quem muda.
   Caso real (Segunda 14/12): Anne (1º turno, PDV 1) ia para o PDV 11 porque a Kelyn (2º turno) estava no PDV 1. */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
for (const plano2 of [[], [1,5,8,11]]) {
 const r=await A.evaluate(p2=>{state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(8);const w=week();w.model='5x2';w.pdvCount=12;
  const nomes=['Anne','Ellen','Bia','Juliana','Daiana','Kelyn','Mirian','Rose'];
  w.employees.forEach((e,k)=>{e.station='caixa';roster()[k].station='caixa';e.name=nomes[k];roster()[k].name=e.name;e.shift=k<4?0:1;e.sundayWork=false;e.folgaFixa=[];e.offDays=['terça','quarta']});
  if(!p2.length)w.employees[2].offDays=['segunda','terça']; /* sem plano no 2º turno: dona do PDV 3 folga na segunda (PDV livre) */
  w.pdvPlan=p2.length?{0:[1,2,3,4],1:p2}:{0:[1,2,3,4]};
  w.employees.forEach((e,k)=>e.pdv=[1,2,3,4,5,1,8,9][k]); /* Kelyn (2º turno) no PDV 1 da semana, como no print */
  delete w.pdvDia;render();
  const p=pessoasDoDia(0,'segunda').trab;const pv=n=>{const x=p.find(y=>y.e.name===n);return x&&x.pdv};
  return {anne:pv('Anne'),kelyn:pv('Kelyn'),todos:p.map(x=>x.e.name+':'+x.pdv).join(' ')}},plano2);
 const rot=plano2.length?'(PDV 1 marcado nos dois turnos, como no print)':'(2º turno sem PDVs marcados)';
 T('Anne (1º turno) fica no PDV 1 '+rot,r.anne===1,r.todos);
 T('Kelyn (2º turno, entra depois) é quem sai do PDV 1, sem duas no mesmo PDV '+rot,r.kelyn!==1&&!r.todos.split(' ').some((a,i,l)=>l.findIndex(b=>b.split(':')[1]===a.split(':')[1])!==i),r.todos);
}
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
