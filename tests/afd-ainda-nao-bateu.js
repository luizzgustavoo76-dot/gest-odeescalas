/* build 284: ponto coletado de manhã — quem entra depois da tolerância e não bateu aparece como atenção (antes saía ✓) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-18T10:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const r=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-13';state.selectedSector='loja-deposito';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(3)}
 const w=sector().weeks[0];const N=['Ana Cedo','Beto Tarde','Caio Tarde'];w.employees.forEach((e,k)=>{e.name=N[k];roster()[k].name=N[k];e.offDays=['sábado'];e.sundayWork=false});
 w.shifts[0].start='07:00';w.shifts[0].end='17:24';w.employees[0].shift=0;
 w.shifts[1]=Object.assign({},w.shifts[0],{start:'09:06',end:'19:30',lunchStart:'13:00',lunchEnd:'15:00'});w.employees[1].shift=1;w.employees[2].shift=1;
 const at=(m)=>window.afdConferir.analisa({punches:{'2026-12-14':{'1':[420],'3':[564]}},names:{'1':'Ana Cedo','3':'Caio Tarde'},dias:['2026-12-14']},'2026-12-14','loja-deposito');
 return at().linhas.map(l=>l.nome+': '+l.alertas.map(a=>a[0]+' '+a[1]).join('; '))});
const beto=r.find(x=>/Beto/.test(x))||'';
T('quem entra 09:06 e não bateu (ponto coletado até 09:24) aparece com atenção',/atenção Ainda não bateu o ponto \(entrada 09:06/.test(beto),beto);
T('não vira falta antes de 1h',!/Sem nenhuma batida/.test(beto),beto);
T('quem bateu não tem esse aviso',!/Ainda não bateu/.test(r.find(x=>/Caio/.test(x))),r.join(' | '));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
