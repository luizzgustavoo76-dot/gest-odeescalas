const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:1000}})).newPage();await A.clock.setFixedTime(new Date('2026-12-01T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.settings.extraText='20/12/26\n25/12/26';delete state.settings.feriadosMigrados;state.settings.feriados={};state.baseMonday='2026-12-20';setActive(6);
 const w=week();w.shifts=[{name:'1º turno',start:'07:40',lunchStart:'11:00',lunchEnd:'13:00',end:'18:04',color:'#d12d32'},{name:'2º turno',start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30',color:'#245da8'}];
 w.employees.forEach((e,k)=>{e.shift=k<3?0:1;e.fixo=e.shift;e.offDays=['sábado'];e.sundayWork=false});w.autoSaida=false;w.autoAlmoco=false;render()});
await A.click('.tab[data-tab="rules"]');await A.evaluate(()=>document.querySelectorAll('[data-panel=rules] .fechado>.regra-head').forEach(h=>h.click()));await A.waitForTimeout(300);
const lista=await A.evaluate(()=>[...document.querySelectorAll('.fer-row')].map(r=>r.innerText.replace(/\s+/g,' ')));
T('lista mostra os feriados do período (Natal fechado)',lista.some(t=>/25\/12\/26.*Natal/.test(t)),lista.join(' | '));
T('feriado antigo do campo de texto foi para a lista (e pode ser removido)',lista.some(t=>/20\/12\/26 Feriado cadastrado.*Excluir/.test(t)),lista.join(' | '));
T('Natal continua loja fechada (não virou dia normal na migração)',await A.evaluate(()=>closedDay('sexta',0)===true));
// 24/12: véspera, não é feriado, horário especial até 18:00
await A.fill('#ferNovaData','2026-12-24');await A.fill('#ferNovoNome','Véspera de Natal');await A.uncheck('#ferNovoEhFeriado');await A.click('#ferAdd');await A.waitForTimeout(300);
const r=await A.evaluate(()=>{const d=DAYS[4];return {fer:!!holiday(date('quinta',0)),he:horarioEspecial(date('quinta',0)),
 a17:week().employees.filter(e=>active(e,d,'17:30')).length,a18:week().employees.filter(e=>active(e,d,'18:30')).length,
 info:compliance().filter(x=>/Véspera de Natal/.test(x.text)).map(x=>x.text),tag:holidayTag('quinta',0)}});
T('24/12 com horário especial até 18:00 (não conta como feriado)',!r.fer&&r.he&&r.he.fecha===1080,JSON.stringify(r.he));
T('às 17:30 todas trabalhando; às 18:30 ninguém (loja fechou)',r.a17===6&&r.a18===0,r.a17+' / '+r.a18);
T('aviso diz quem sai às 18:00',r.info.some(t=>/loja até 18:00\. Saem às 18:00/.test(t)),r.info.join(' | '));
T('cabeçalho do dia mostra "até 18:00"',/Véspera de Natal · até 18:00/.test(r.tag),r.tag);
// feriado comum (20/12 é domingo... usa 19/12 Emancipação do Paraná? fora da semana) → muda 20/12 para horário especial 08:00–12:00
await A.selectOption('[data-fer-tipo="2026-12-20"]','especial');await A.waitForTimeout(200);
await A.fill('[data-fer-abre="2026-12-20"]','08:00');await A.dispatchEvent('[data-fer-abre="2026-12-20"]','change');
await A.fill('[data-fer-fecha="2026-12-20"]','12:00');await A.dispatchEvent('[data-fer-fecha="2026-12-20"]','change');await A.waitForTimeout(200);
T('horário especial com abertura e fechamento',await A.evaluate(()=>{const h=horarioEspecial(date('domingo',0));return h&&h.abre===480&&h.fecha===720&&h.txt==='08:00–12:00'}));
// excluir: feriado cadastrado some; feriado nacional vira dia normal (com Desfazer)
await A.click('[data-fer-excluir="2026-12-24"]');await A.waitForTimeout(200);
T('Excluir apaga a data cadastrada (24/12)',await A.evaluate(()=>!(state.settings.feriados||{})['2026-12-24']&&!horarioEspecial(date('quinta',0))&&!document.querySelector('[data-fer-dia="2026-12-24"]')));
await A.click('[data-fer-excluir="2027-03-26"]');await A.waitForTimeout(200);
const ex=await A.evaluate(()=>({hol:holiday(new Date('2027-03-26T12:00:00')),linha:document.querySelector('[data-fer-dia="2027-03-26"]').innerText}));
T('Excluir feriado nacional (Sexta-feira Santa): deixa de ser feriado e fica na lista riscado',ex.hol===null&&/excluído/.test(ex.linha)&&/Desfazer/.test(ex.linha),JSON.stringify(ex));
await A.click('[data-fer-dia="2027-03-26"] [data-fer-del]');await A.waitForTimeout(200);
T('Desfazer volta a ser feriado',await A.evaluate(()=>!!holiday(new Date('2027-03-26T12:00:00'))));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
