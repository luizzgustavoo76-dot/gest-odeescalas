/* build 260: "Travar cadastro" da semana — ninguém muda nomes, quantidade, ficha, nem importação nessa semana */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{const N=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha','Fabi Costa'];e.name=N[k];roster()[k].name=N[k]}));state.selectedWeek=1;render()});
await A.evaluate(()=>{const c=document.getElementById('cadTravaChk');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(150);
T('caixinha marca o cadastro da semana aberta',await A.evaluate(()=>!!sector().weeks[1].cadTravado&&!sector().weeks[0].cadTravado));
T('fichas e nomes ficam bloqueados',await A.evaluate(()=>[...document.querySelectorAll('.operator-card input,.operator-card select,.operator-card button')].every(x=>x.disabled)));
T('quantidade de ativas bloqueada',await A.evaluate(()=>document.getElementById('increaseActive').disabled&&document.getElementById('activeEmployees').disabled));
T('setActive não muda',await A.evaluate(()=>{setActive(4);return week().activeCount===6}));
const nm=await A.evaluate(()=>{const el=document.querySelector('.operator-card [data-field=name]');el.disabled=false;el.value='Outro Nome';el.dispatchEvent(new Event('change',{bubbles:true}));return week().employees[0].name});
T('mudar nome é recusado',nm==='Ana Lima',nm);
T('excluir é recusado',await A.evaluate(async()=>{await removeEmployee(2);return sector().weeks.every(w=>w.employees.length===6)}));
T('adicionar não entra na semana travada',await A.evaluate(()=>{addEmployee(undefined,'Nova Pessoa');return sector().weeks.map(w=>w.employees.length).join(',')})==='6,6,7,7') /* build 277: só da semana aberta em diante */;
const imp=await A.evaluate(()=>{const L=['Ana Lima','Bia Souza Santos','Carla Reis'].map(n=>({name:n,restricted:false}));const t=textoPlanoImportacao(planoImportacao('frente-caixa',L));aplicarPlanilha({bySector:{'frente-caixa':L},warn:[]});return {t,s1:sector().weeks[1].employees.map(e=>e.name).join(',')}});
T('importação avisa e não mexe na semana com cadastro travado',/Semana 2 travada/.test(imp.t)&&imp.s1==='Ana Lima,Bia Souza,Carla Reis,Dani Melo,Eva Rocha,Fabi Costa',imp.s1);
await A.evaluate(()=>{const c=document.getElementById('cadTravaChk');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(150);
T('destravar libera de novo',await A.evaluate(()=>!week().cadTravado&&[...document.querySelectorAll('.operator-card [data-field=name]')].every(x=>!x.disabled)));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
