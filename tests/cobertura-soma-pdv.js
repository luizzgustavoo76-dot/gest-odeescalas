/* Build 258: cobertura por horário soma certo (confere minuto a minuto com a "Escala do dia") e mostra os PDVs ativos em cada faixa */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st;e.sundayWork=(k+wi)%2===0;e.offDays=[];e.folgaFixa=[];e.shift=k%3;e.pdv=k<8?k+1:0})});
 sector().weeks.forEach((w,wi)=>{state.selectedWeek=wi;balanceOffs(w,true)});
 /* uma de férias na terça para ter ausência */
 state.selectedWeek=0;render()});
for(const passo of [60,30]){
 await A.evaluate(p=>{try{localStorage.setItem('bd_board_passo',String(p))}catch(e){};render()},passo);
 const r=await A.evaluate(()=>{const erros=[];const fs=mins(fechaSem());
  DAYS.forEach(d=>{if(closedDay(d[0]))return;const pd=pessoasDoDia(state.selectedWeek,d[0]);const v=new Array(1441).fill(0);
   pd.trab.forEach(x=>{const fim=d[0]==='domingo'?x.fim:Math.min(x.fim,fs);for(let m=x.ini;m<fim;m++){if(x.alm&&x.alm[0]<x.alm[1]&&m>=x.alm[0]&&m<x.alm[1])continue;v[m]++}});
   const c=cobMinuto(d,week().employees);for(let m=0;m<1440;m++)if(c[m]!==v[m]){erros.push(d[0]+' '+time(m)+': quadro '+c[m]+' x escala do dia '+v[m]);break}});
  return erros});
 T('cobertura ('+passo+' min) bate minuto a minuto com a Escala do dia',r.length===0,r.join(' | '));
 const cel=await A.evaluate(()=>{const rows=[...document.querySelectorAll('#coverageBoardBody tr')];return rows.map(tr=>[...tr.children].map(td=>td.textContent))});
 T('quadro tem números em todas as faixas',cel.length>5&&cel.every(r=>r.length===8));
}
const pv=await A.evaluate(()=>{const tds=[...document.querySelectorAll('#coverageBoardBody td .cov-pdv')];return tds.map(x=>x.textContent)});
T('células mostram os PDVs ativos',pv.length>10&&pv.every(t=>/^PDV \d+( · \d+)*$/.test(t)),pv.slice(0,5).join(' | '));
/* confere uma célula: PDVs = operadoras de caixa trabalhando (Escala do dia) na faixa */
const ok=await A.evaluate(()=>{const row=[...document.querySelectorAll('#coverageBoardBody tr')].find(tr=>/^10:00/.test(tr.children[0].textContent));if(!row)return 'sem linha 10:00';
 const di=DAYS.findIndex(d=>d[0]==='terça');const td=row.children[di+1];const tag=td.querySelector('.cov-pdv');
 const pd=pessoasDoDia(state.selectedWeek,'terça');const esp=pd.trab.filter(x=>x.e.station==='caixa'&&x.ini<=600&&x.fim>=660&&!(x.alm&&x.alm[0]<660&&x.alm[1]>600&&Math.min(x.alm[1],660)-Math.max(x.alm[0],600)>30)).map(x=>+pdvN(x.pdv)).sort((a,b)=>a-b);
 return (tag?tag.textContent:'')===(esp.length?'PDV '+esp.join(' · '):'')||(tag&&tag.textContent)+' x '+esp.join(',')});
T('terça 10h: PDVs da célula = operadoras de caixa trabalhando nessa hora',ok===true,String(ok));
await A.evaluate(()=>{boardPosto='pacote';render()});
T('filtro de posto sem caixa: não mostra PDV',await A.evaluate(()=>!document.querySelector('#coverageBoardBody .cov-pdv')));
await A.evaluate(()=>{boardPosto='';render()});
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
