/* build 337: o que se faz num ciclo não muda os ciclos guardados nem a semana travada (excluir, ficha, Desfazer, data apagada) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const abre=async()=>{const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
 await A.clock.setFixedTime(new Date('2026-12-27T12:00:00-03:00'));
 await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'}]}));window.__user='u1';window.SEM_POPUP_RETORNO=1});
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
 await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
 await A.evaluate(()=>{state.baseMonday='2026-12-06';const D=['segunda','terça','quarta','quinta','sexta','sábado'];
  setActive(8);for(let k=1;k<4;k++){state.selectedWeek=k;setActive(8)}state.selectedWeek=0;roster().slice(0,8).forEach((r,i)=>{r.name='Pessoa '+'ABCDEFGH'[i];r.station=i<6?'caixa':'fiscal'});
  sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.sundayWork=(i+wi)%4===0;e.offDays=e.sundayWork?[D[(i+wi)%6]]:[D[(i+wi)%6],D[(i+wi+2)%6]].slice(0,2);e.shift=i%w.shifts.length}));render();
  window.__ve=()=>JSON.stringify(sector().weeks.map((w,wi)=>w.employees.map(e=>[e.name,w.shifts[e.shift].start,[...e.offDays].sort(),!!e.sundayWork,e.pdv,e.station,foraSemana(e,wi)])))});
 await A.waitForTimeout(700);return A};
const ok=(A,s)=>A.click('.ask-overlay:last-of-type '+s).then(()=>A.waitForTimeout(150));
{const A=await abre();
 for(const travado of [false,true]){
  if(travado)await A.evaluate(()=>{for(const [i,w] of sector().weeks.entries())if(!w.travada)alternaTrava(i)});
  const rot=travado?' (ciclo travado)':'';
  const antes=await A.evaluate(()=>{const v=__ve();window.__s=JSON.stringify([state.sectors,state.roster]);avancaCiclo();return v});
  await A.evaluate(()=>{removeEmployee(2)});await A.waitForTimeout(100);await ok(A,'[data-e="daqui"]');
  T('excluir some das 4 semanas do ciclo novo'+rot,await A.evaluate(()=>sector().weeks.every((w,wi)=>foraSemana(w.employees[2],wi))&&week().employees[3].name==='Pessoa D'));
  await A.evaluate(()=>{const r=roster();r[4].folgaFixa=['quarta'];r[5].fixo=0;r[1].station='fiscal';normalize();render()});
  const novo=await A.evaluate(()=>__ve());
  await A.evaluate(()=>voltaCiclo('2026-12-06'));
  T('ciclo anterior volta igual: nomes, folgas, turnos e postos'+rot,await A.evaluate(()=>__ve())===antes);
  await A.evaluate(()=>voltaCiclo('2027-01-03'));
  T('e o ciclo novo guarda o que mudou nele'+rot,await A.evaluate(()=>__ve())===novo);
  await A.evaluate(()=>{[state.sectors,state.roster]=JSON.parse(__s);state.baseMonday='2026-12-06';render()});
 }
 T('sem erro de script',!A.errs.length,A.errs.join('; '));await A.context().close()}
{const A=await abre();
 await A.evaluate(()=>{snapDesfazer();avancaCiclo()});
 T('ciclo novo não oferece "desfazer em lote" do ciclo anterior',await A.evaluate(()=>!state.undo[state.selectedSector]&&document.getElementById('undoTopBtn').disabled));
 await A.evaluate(()=>{snapDesfazer();voltaCiclo('2026-12-06')});
 T('nem ao voltar',await A.evaluate(()=>!state.undo[state.selectedSector]));
 await A.evaluate(()=>{const i=document.getElementById('weekStart');i.value='';i.dispatchEvent(new Event('change',{bubbles:true}))});
 T('apagar a data do ciclo não muda a data',await A.evaluate(()=>state.baseMonday==='2026-12-06'&&document.getElementById('weekStart').value==='2026-12-06'));
 await A.context().close()}
{const A=await abre();
 const muda=(s,v)=>A.evaluate(([s,v])=>{const c=document.querySelector(s);c.value=v;c.dispatchEvent(new Event('change',{bubbles:true}))},[s,v]);
 const s1=()=>A.evaluate(()=>JSON.stringify([!!sector().weeks[0].travada,sector().weeks[0].employees.map(e=>[e.shift,e.station,e.offDays])]));
 await muda('#scheduleTable [data-field="shift"][data-employee="0"]','1');await A.waitForTimeout(100);
 await A.evaluate(()=>alternaTrava(0));await A.waitForTimeout(100);const travada=await s1();
 await A.evaluate(()=>{state.selectedWeek=1;render()});
 await muda('#scheduleTable [data-field="station"][data-employee="1"]','fiscal');await A.waitForTimeout(100);
 T('mudar o posto noutra semana não muda a semana travada',await s1()===travada&&await A.evaluate(()=>sector().weeks[1].employees[1].station==='fiscal'));
 await A.click('#undoBtn');await A.waitForTimeout(100);
 T('Desfazer volta só a semana aberta',await s1()===travada&&await A.evaluate(()=>sector().weeks[1].employees[1].station==='caixa'));
 await A.click('#undoBtn');await A.waitForTimeout(100);
 const m=await A.evaluate(()=>(document.querySelector('.ask-overlay')||{innerText:''}).innerText);
 T('Desfazer não passa pelo cadeado: avisa e não muda',await s1()===travada&&/Semana 1 está travada/.test(m),m.slice(0,120));
 await ok(A,'button');
 await A.evaluate(()=>{delete sector().weeks[0].travada;render()});await A.waitForTimeout(100);
 await A.evaluate(()=>{for(let i=0;i<3;i++)document.getElementById('undoBtn').click()});await A.waitForTimeout(100);
 T('destravada, o Desfazer volta a funcionar',await A.evaluate(()=>sector().weeks[0].employees[0].shift===0));
 T('sem erro de script',!A.errs.length,A.errs.join('; '));await A.context().close()}
await b.close()})().catch(e=>{console.log('FALHA '+e.message);process.exit(1)});
