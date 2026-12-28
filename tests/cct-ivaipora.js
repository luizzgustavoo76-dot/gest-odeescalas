const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T09:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';setActive(8);render()});
// Campo Mourão (padrão)
const cm=await A.evaluate(()=>{window.defineCidade('campo-mourao');return {f:holiday(new Date('2026-12-19T12:00:00')),txt:document.getElementById('compliancePanel').textContent,fh:document.getElementById('fechaHelp').textContent}});
T('Campo Mourão: Emancipação do PR é dia normal',cm.f&&!cm.f.closed);
T('Campo Mourão: título da CCT de Campo Mourão',/CCT de Campo Mourão/.test(cm.txt));
T('Campo Mourão: compensação natalina aparece',/compensação natalina/.test(cm.txt));
// São Pedro do Ivaí
const sp=await A.evaluate(()=>{window.defineCidade('sao-pedro-do-ivai');return {f:holiday(new Date('2026-12-19T12:00:00')),sx:holiday(new Date('2027-03-26T12:00:00')),txt:document.getElementById('compliancePanel').textContent,fh:document.getElementById('fechaHelp').textContent,dh:document.getElementById('domRegraHelp').textContent,tag:document.getElementById('cidadeTag')?document.getElementById('cidadeTag').textContent:''}});
T('São Pedro do Ivaí: feriados vêm como loja fechada (cl. 28)',sp.f&&sp.f.closed&&sp.sx&&sp.sx.closed);
T('São Pedro: título com CCT de Ivaiporã',/CCT de Ivaiporã e Região/.test(sp.txt));
T('São Pedro: sem compensação natalina de Campo Mourão',!/compensação natalina/.test(sp.txt));
T('São Pedro: regras citam cláusulas da CCT de Ivaiporã',/cl\. 25/.test(sp.txt)&&/cl\. 28/.test(sp.txt));
T('São Pedro: texto do fechamento sem limite 22h/18h',/não limita/.test(sp.fh),sp.fh);
T('São Pedro: etiqueta sem "a confirmar"',!/confirmar/.test(sp.tag),sp.tag);
// fechamento após 18h domingo não gera aviso em SPI
const av=await A.evaluate(()=>{state.settings.sundayClose='19:00';render();const a=(document.querySelector('#compliancePanel .findings').textContent+document.getElementById('pontosAtencao').textContent);window.defineCidade('campo-mourao');const b=(document.querySelector('#compliancePanel .findings').textContent+document.getElementById('pontosAtencao').textContent);state.settings.sundayClose='18:00';window.defineCidade('sao-pedro-do-ivai');return {a:/domingos após 18h/.test(a),b:/domingos após 18h/.test(b)}});
T('aviso de domingo após 18h só em Campo Mourão',!av.a&&av.b,JSON.stringify(av));
// folga pelo domingo em feriado aberto (com acordo) → erro em SPI
const fe=await A.evaluate(()=>{state.settings.feriados={'2026-12-19':{tipo:'normal'}};state.selectedWeek=1;const w=sector().weeks[1];const e=w.employees[0];e.sundayWork=true;e.offDays=['sábado'];render();
 const t=(document.querySelector('#compliancePanel .findings').textContent+document.getElementById('pontosAtencao').textContent);return /folga pelo domingo trabalhado caindo em feriado/.test(t)});
T('São Pedro: folga do domingo em feriado aberto é erro (cl. 25 §1º)',fe);
const rs=await A.evaluate(()=>{const w=sector().weeks[0];roster()[1].restricted=true;w.employees[1].restricted=true;w.employees[1].fixo=w.shifts.length-1;w.employees[1].shift=w.shifts.length-1;render();return document.getElementById('compliancePanel').textContent});
T('São Pedro: restrição 18h explica que é da ficha, não da CCT',/A CCT de Ivaiporã não tem essa regra/.test(rs));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
