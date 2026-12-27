const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T09:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>window.askConfirm=async()=>true); /* build 337: responde OK ao balão que essas ações agora mostram */
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';setActive(8);state.selectedSector='padaria';setActive(4);state.selectedSector='frente-caixa';
 sector().weeks[3].travada={em:'x',foto:fotoSemana(sector().weeks[3])};render();state.sectors['padaria'].weeks.forEach(w=>w.shifts.forEach(s=>{delete s.end;delete s.lunchEnd}));window.__t=[];const o=window.toast;window.toast=(m,...a)=>{__t.push(m);return o(m,...a)}});
const turnos=(sk,wi)=>A.evaluate(([sk,wi])=>state.sectors[sk].weeks[wi].shifts.map(s=>s.start+'-'+s.lunchStart+'/'+s.lunchEnd+'-'+s.end).join(' | '),[sk,wi]);
const antes0=await turnos('frente-caixa',0),antes3=await turnos('frente-caixa',3);
await A.click('.tab[data-tab="rules"]');await A.evaluate(()=>document.querySelectorAll('[data-panel=rules] .fechado>.regra-head').forEach(h=>h.click()));await A.waitForTimeout(300);
await A.fill('#weekClose','20:10');await A.dispatchEvent('#weekClose','change');await A.waitForTimeout(500);
const d0=await turnos('frente-caixa',0),p0=await turnos('padaria',1);
T('fechamento 20:10: turnos que fechavam a loja passam a sair 20:10',/09:46-[0-9:]+\/[0-9:]+-20:10/.test(d0)&&!/19:30/.test(d0),antes0+' → '+d0);
T('1º turno não muda',d0.split(' | ')[0]===antes0.split(' | ')[0],d0.split(' | ')[0]);
T('build 212: fechamento é do setor — os outros setores não mudam (e a tela não trava)',!/20:10/.test(p0)&&errs.length===0,p0+' '+errs.join(';'));
T('semana travada não muda',await turnos('frente-caixa',3)===antes3);
T('aviso explica o que mudou',await A.evaluate(()=>__t.some(m=>/terminar no novo horário/.test(m))),await A.evaluate(()=>__t.join(' || ')));
T('saída = entrada + 8h24 + 2h',await A.evaluate(()=>week().shifts.every(s=>mins(s.end)-mins(s.start)===504+120)));
// volta para 19:30
await A.fill('#weekClose','19:30');await A.dispatchEvent('#weekClose','change');await A.waitForTimeout(500);
T('fechamento 19:30 de novo: volta a sair 19:30',(await turnos('frente-caixa',0))===antes0,await turnos('frente-caixa',0));
// fechamento mais cedo 19:00
await A.fill('#weekClose','19:00');await A.dispatchEvent('#weekClose','change');await A.waitForTimeout(500);
const c=await turnos('frente-caixa',0);
T('fechamento mais cedo: ninguém passa de 19:00',c.split(' | ').every(x=>x.slice(-5)<='19:00'),c);
// domingo
const dom0=await A.evaluate(()=>JSON.stringify(sector().weeks[0].sunday));
await A.fill('#sundayClose','11:00');await A.dispatchEvent('#sundayClose','change');await A.waitForTimeout(500);
const dom1=await A.evaluate(()=>sector().weeks[0].sunday);
T('domingo fechando mais cedo: horário do domingo acompanha',dom1.end==='11:00'&&dom1.start==='06:40',dom0+' → '+JSON.stringify(dom1));
await A.fill('#sundayClose','13:00');await A.dispatchEvent('#sundayClose','change');await A.waitForTimeout(500);
const dom2=await A.evaluate(()=>sector().weeks[0].sunday);
T('domingo fechando mais tarde: quem saía no fechamento sai no novo',dom2.end==='13:00'&&dom2.start==='08:40',JSON.stringify(dom2));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
