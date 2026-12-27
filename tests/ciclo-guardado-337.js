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
{const A=await abre();
 /* quem entrou depois da Semana 1 é conferida e aparece no resumo */
 await A.evaluate(()=>{const r=roster();r[8].name='Pessoa Nova';r[8].station='caixa';sector().weeks.forEach((w,wi)=>{if(wi)w.employees.push({...JSON.parse(JSON.stringify(w.employees[0])),id:9,name:'Pessoa Nova',offDays:['segunda','sábado'],sundayWork:false})&&(w.activeCount=9)});
  const e=k=>sector().weeks[k].employees[8];e(1).offDays=['segunda'];e(1).sundayWork=true;e(2).sundayWork=true;e(2).offDays=['sábado'];render()});await A.waitForTimeout(100);
 const c=await A.evaluate(()=>compliance().map(x=>x.text).filter(t=>/Pessoa Nova/.test(t)).join(' | '));
 T('quem entrou depois: domingos seguidos e dias seguidos viram erro',/dois domingos seguidos/.test(c)&&/dias seguidos sem descanso/.test(c),c.slice(0,250));
 T('e aparece no Resumo por colaboradora',await A.evaluate(()=>/Pessoa Nova/.test(document.getElementById('resumoCiclo').textContent)&&/mais de 5 dias/.test(document.getElementById('resumoCiclo').textContent)));
 await A.evaluate(()=>{window.TESTE_AUTO_OK=1;corrigirTodos()});await A.waitForTimeout(300);
 T('Corrigir resolve para ela também',await A.evaluate(()=>!compliance().some(x=>x.level==='erro'&&/Pessoa Nova.*(seguidos|domingo)/.test(x.text))),await A.evaluate(()=>compliance().filter(x=>/Pessoa Nova/.test(x.text)).map(x=>x.text).join('|')));
 /* restaurar mantém o tamanho da equipe */
 await A.evaluate(()=>{state.selectedWeek=1;render();document.getElementById('resetButton').click()});await ok(A,'[data-a="1"]');
 T('Restaurar semana mantém a equipe do mesmo tamanho',await A.evaluate(()=>week().employees.length===9&&week().employees[8].name==='Pessoa Nova'));
 await A.evaluate(()=>document.getElementById('resetAllButton').click());await ok(A,'[data-a="1"]');
 T('Restaurar as 4 semanas também',await A.evaluate(()=>sector().weeks.map(w=>w.employees.length).join()==='8,9,9,9'),await A.evaluate(()=>sector().weeks.map(w=>w.employees.length).join()));
 T('sem erro de script',!A.errs.length,A.errs.join('; '));await A.context().close()}
{const A=await abre();
 /* Histórico: "Voltar tudo" não troca o ciclo, não mexe em semana travada nem nos ciclos guardados */
 const volta=async(sem)=>{await A.evaluate(()=>{const id=__db.escalas_historico.filter(x=>x.setor===state.selectedSector)[0].id;window.__rpc={historico_mudancas:()=>({data:[{id,versao_em:'2026-12-18T12:00:00Z',mudou_em:'2026-12-18T13:24:00Z',quem:'X',mudancas:['Semana 1: folgas']}]})}});
  await A.click('#userMenuBtn');await A.click('#histBtn');await A.waitForTimeout(400);await A.evaluate(()=>document.querySelector('#histLista [data-volta]').click());await A.waitForTimeout(150);await ok(A,'[data-a="1"]');await A.waitForTimeout(400);
  return A.evaluate(()=>{const o=document.querySelector('.ask-overlay');const t=o?o.innerText:'';if(o)o.remove();return t})};
 await A.evaluate(()=>{save()});await A.waitForTimeout(1500);
 const v0=await A.evaluate(()=>__ve());
 await A.evaluate(()=>{const r=__db.escalas.find(x=>x.setor===state.selectedSector);__db.escalas_historico=[{id:1,dono:'u1',setor:state.selectedSector,dados:JSON.parse(JSON.stringify(r.dados))}];week().employees[0].shift=1;render();alternaTrava(0)});
 const v1=await A.evaluate(()=>__ve());
 let m=await volta();
 T('voltar versão com semana travada diferente: avisa e não muda',/semana travada \(1\)/.test(m)&&await A.evaluate(()=>__ve())===v1,m.slice(0,120));
 await A.evaluate(()=>{delete week().travada;avancaCiclo()});const v2=await A.evaluate(()=>__ve());
 m=await volta();
 T('versão de outro ciclo: avisa e não muda',/ciclo aberto era outro/.test(m)&&await A.evaluate(()=>__ve())===v2,m.slice(0,160));
 await A.evaluate(()=>{voltaCiclo('2026-12-06')});m=await volta();
 T('no ciclo certo volta, e o ciclo novo continua guardado',!m&&await A.evaluate(()=>__ve())===v0&&await A.evaluate(()=>(sector().ciclos||[]).some(c=>c.inicio==='2027-01-03')),m.slice(0,160));
 T('sem erro de script',!A.errs.length,A.errs.join('; '));await A.context().close()}
await b.close()})().catch(e=>{console.log('FALHA '+e.message);process.exit(1)});
