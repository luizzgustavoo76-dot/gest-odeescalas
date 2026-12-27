/* build 256: "Aplicar rodízio só nesta semana" — só a semana aberta muda; as outras ficam como estão */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-11-28T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>window.askConfirm=async()=>true); /* build 337: responde OK ao balão que essas ações agora mostram */
const st=[...Array(8).fill('caixa'),'fiscal','fiscal','recepcao','recepcao'];
await A.evaluate((st)=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-11-29';setActive(12);replicate('team');
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,k)=>{e.station=st[k];roster()[k].station=st[k];e.shift=0;e.sundayWork=(k+wi)%2===0;e.offDays=e.sundayWork?['segunda','terça']:['quarta']}));
 sector().postShifts={caixa:[4,4,0],fiscal:[1,1,0],recepcao:[1,1,0],pacote:[0,0,0]};state.selectedWeek=1;render()},st);
const turnos=()=>A.evaluate(()=>sector().weeks.map(w=>w.employees.map(e=>e.shift).join('')));
const antes=await turnos();
/* o que o rodízio das 4 semanas daria para a semana 2 */
const esperado=await A.evaluate(()=>{const s=JSON.stringify(sector().weeks);applyPostPlan(true);const r=sector().weeks[1].employees.map(e=>e.shift).join('');sector().weeks=JSON.parse(s);render();return r});
await A.evaluate(()=>document.querySelector('[data-tab=rotation]')&&document.querySelector('[data-tab=rotation]').click());
T('botão "só nesta semana" existe',await A.evaluate(()=>!!document.getElementById('applyPostsSemana')));
await A.evaluate(()=>document.getElementById('applyPostsSemana').click());await A.waitForTimeout(200);
const dep=await turnos();
T('semana 2 recebeu o rodízio',dep[1]===esperado&&dep[1]!==antes[1],antes[1]+' → '+dep[1]+' (esperado '+esperado+')');
T('semanas 1, 3 e 4 não mudaram',dep[0]===antes[0]&&dep[2]===antes[2]&&dep[3]===antes[3],JSON.stringify(dep));
T('Desfazer guardado antes de aplicar',await A.evaluate(()=>state.undo[state.selectedSector].weeks[1].employees.map(e=>e.shift).join(''))===antes[1]);
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
