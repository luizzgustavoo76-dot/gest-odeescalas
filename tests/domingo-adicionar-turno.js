/* Build 267: no "Adicionar ao domingo", cada pessoa mostra o turno da semana (com horário) e embaixo o horário que ela faria no domingo */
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
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st;e.name='Pessoa '+(k+1);roster()[k].name=e.name;e.sundayWork=k<8?(k+wi)%2===0:false;e.folgaFixa=[];e.shift=k%2})});
 state.selectedWeek=1;render()});await A.waitForTimeout(200);
const op=await A.evaluate(()=>[...document.querySelectorAll('#addSunSel option:not([disabled])')].map(o=>o.textContent));
T('cada opção mostra posto e turno da semana com horário',op.length>0&&op.filter(t=>!/Nenhuma/.test(t)).every(t=>/ · \S.* · \d+º turno \d\d:\d\d–\d\d:\d\d/.test(t)),op.slice(0,3).join(' | '));
let info=await A.evaluate(()=>document.getElementById('addSunInfo').textContent);
T('embaixo: horário que ela faria no domingo (horário único)',/No domingo: \d\d:\d\d–\d\d:\d\d/.test(info),info);
/* com turnos no domingo: pré-seleciona o turno lembrado da pessoa */
await A.evaluate(()=>{const w=week();w.domVarios=true;w.domTurnos=[{nome:'Manhã',ini:'07:45',fim:'12:20',alm:null,min:1},{nome:'Tarde',ini:'12:00',fim:'18:00',alm:null,min:1}];
 const s=document.getElementById('addSunBar');if(s)s.remove();render()});await A.waitForTimeout(200);
const nome=await A.evaluate(()=>{const sel=document.getElementById('addSunSel');const e=week().employees[+sel.value];sector().domTurnoPref={[e.name]:1};sel.dispatchEvent(new Event('change',{bubbles:true}));return e.name});
info=await A.evaluate(()=>document.getElementById('addSunInfo').textContent);
T('com turnos no domingo: escolhe o turno lembrado dela e mostra o horário',await A.evaluate(()=>document.getElementById('addSunTurno').value)==='1'&&/No domingo: Tarde 12:00–18:00/.test(info),info);
await A.evaluate(()=>{const t=document.getElementById('addSunTurno');t.value='0';t.dispatchEvent(new Event('change',{bubbles:true}))});
T('trocar o "Turno" atualiza o horário',/Manhã 07:45–12:20/.test(await A.evaluate(()=>document.getElementById('addSunInfo').textContent)));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
