/* Build 266: tirar/pôr alguém no domingo pergunta o que fazer com as folgas: só as dela, não mexer, ou recalcular todo mundo */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const monta=()=>A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='padaria';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(8)}
 const offs=[['segunda','terça'],['terça','quarta'],['quarta','quinta'],['quinta','sexta'],['segunda'],['terça'],['quarta'],['quinta']];
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{e.name='P'+(k+1);roster()[k].name=e.name;e.folgaFixa=[];e.sundayWork=k<4?wi%2===0:wi%2===1;e.offDays=(k<4)===(wi%2===0)?offs[k%4]:offs[4+k%4]})});
 state.selectedWeek=2;render();return JSON.stringify(week().employees.map(e=>e.offDays))});
const offs=()=>A.evaluate(()=>week().employees.map(e=>e.offDays.join('+')));
/* 1) só as dela */
await monta();let antes=await offs();
await A.evaluate(()=>document.querySelector('[data-ei="0"] .off-chip.dom input').click());await A.waitForTimeout(200);
T('abre o balão com as 3 opções',await A.evaluate(()=>{const b=document.querySelector('.ask-escolha');return !!b&&!!b.querySelector('[data-e="dela"]')&&!!b.querySelector('[data-e="manual"]')&&!!b.querySelector('[data-e="todos"]')&&/sai do domingo/.test(document.querySelector('.ask-box p').textContent)}));
await A.click('.ask-escolha [data-e="dela"]');await A.waitForTimeout(300);
let dep=await offs();
T('"Ajustar só as folgas dela": P1 fica com 1 folga na semana',dep[0].split('+').length===1&&antes[0].split('+').length===2,antes[0]+' → '+dep[0]);
T('as outras pessoas não mudam',dep.slice(1).join('|')===antes.slice(1).join('|'));
T('domingo de P1 vira folga',await A.evaluate(()=>week().employees[0].sundayWork===false));
/* desfazer existe */
T('dá para desfazer',await A.evaluate(()=>!!state.undo&&!!state.undo.padaria));
/* 2) não mexer */
await monta();antes=await offs();
await A.evaluate(()=>document.querySelector('[data-ei="1"] .off-chip.dom input').click());await A.waitForTimeout(200);
await A.click('.ask-escolha [data-e="manual"]');await A.waitForTimeout(300);
dep=await offs();
T('"Não mexer": nenhuma folga muda',dep.join('|')===antes.join('|')&&await A.evaluate(()=>week().employees[1].sundayWork===false));
/* 3) recalcular todo mundo */
await monta();antes=await offs();
await A.evaluate(()=>{window.__bo=0;const o=window.balanceOffs;window.balanceOffs=function(){window.__bo++;return o.apply(this,arguments)};document.querySelector('[data-ei="2"] .off-chip.dom input').click()});await A.waitForTimeout(200);
await A.click('.ask-escolha [data-e="todos"]');await A.waitForTimeout(300);
T('"Recalcular todo mundo": recalcula as folgas da semana',await A.evaluate(()=>window.__bo>=1&&week().employees[2].sundayWork===false));
/* 4) cancelar */
await monta();antes=await offs();
await A.evaluate(()=>document.querySelector('[data-ei="3"] .off-chip.dom input').click());await A.waitForTimeout(200);
await A.click('.ask-escolha [data-e=""]');await A.waitForTimeout(300);
T('Cancelar: nada muda e a caixinha volta',await A.evaluate(()=>week().employees[3].sundayWork===true&&!document.querySelector('[data-ei="3"] .off-chip.dom input').checked)&&(await offs()).join('|')===antes.join('|'));
/* 5) pôr no domingo (quem folgou o anterior) só a dele: ganha 1 folga */
await monta();
await A.evaluate(()=>{const ws=sector().weeks;ws[1].employees[4].sundayWork=false;ws[1].employees[4].offDays=['segunda','terça'];ws[3].employees[4].sundayWork=false;ws[3].employees[4].offDays=['segunda','terça'];state.selectedWeek=2;render()});antes=await offs();
const i5=await A.evaluate(()=>week().employees.findIndex((e,k)=>!e.sundayWork&&!sundayEligible(k)));
await A.evaluate(i=>document.querySelector(`[data-ei="${i}"] .off-chip.dom input`).click(),i5);await A.waitForTimeout(200);
await A.click('.ask-escolha [data-e="dela"]');await A.waitForTimeout(300);
dep=await offs();
T('entrar no domingo com "só as dela": ganha a 2ª folga e as outras pessoas não mudam',i5>=0&&dep[i5].split('+').length===2&&dep.filter((x,k)=>k!==i5).join('|')===antes.filter((x,k)=>k!==i5).join('|'),i5+': '+antes[i5]+' → '+dep[i5]);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
