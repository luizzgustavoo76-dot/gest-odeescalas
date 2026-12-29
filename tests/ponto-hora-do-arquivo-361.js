/* build 361: os alertas de hoje param na hora do arquivo do relógio, não na hora do computador */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const FOTO=process.env.FOTO;
const A=await (await b.newContext({viewport:{width:1366,height:900},deviceScaleFactor:FOTO?2:1,timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
/* terça, 29/12/2026: arquivo das 15:24 aberto às 15:55 */
await A.clock.setFixedTime(new Date('2026-12-29T15:55:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-20';
 const N=['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves','Elisa Moura'];state.selectedSector='loja-deposito';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(5)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30'})});
 state.selectedWeek=1;render();
 sector().ponto={'2026-12-29':{'Ana Ribeiro':[553],'Bruno Costa':[661,780],'Carla Nunes':[546,810],'Diego Alves':[570],'Elisa Moura':[546,780,915]}};
 sector().pontoInfo={lido:'2026-12-29T18:55:00Z',gerado:{dia:'2026-12-29',min:924},empresa:'MERCADO TESTE LTDA',arquivo:'x.txt'}});
const semanas=()=>A.evaluate(()=>JSON.stringify(Object.values(state.sectors).map(s=>s.weeks))),w0=await semanas();
const le=()=>A.evaluate(()=>{const r=pontoPagina.shadowRoot,o={};r.querySelectorAll('#ptAlertas .pp-i').forEach(x=>{const n=x.querySelector('b').textContent.split(' ')[0];o[n]=(o[n]?o[n]+' | ':'')+x.querySelector('.pp-v').textContent+': '+x.querySelector('.small').textContent});return {al:o,ate:r.querySelector('#ptAte')?.textContent||'',hora:r.querySelector('#ptAgora')?.value}});
const tela=async()=>{await A.evaluate(()=>pontoPainel.abre());await A.waitForTimeout(200);return le()};
let t=await tela();
if(FOTO){await A.setViewportSize({width:1366,height:1300});await A.waitForTimeout(200);await A.screenshot({path:FOTO+'.png'})}
T('saiu 13:30 e o arquivo é das 15:24: não atrasou a volta',!!t.al.Carla&&!/Atrasou/.test(t.al.Carla),JSON.stringify(t.al));
T('saiu 13:00: atrasou mesmo, contado até o arquivo (2h24)',/Atrasou a volta do almoço.*já são 2h24 fora/.test(t.al.Bruno||''),t.al.Bruno);
T('desde 09:13: passou de 6h, contado até o arquivo (6h11)',/Mais de 6h sem pausa.*já são 6h11/.test(t.al.Ana||''),t.al.Ana);
T('desde 09:30: 6h só às 15:30, então ainda não passou',!/Mais de 6h/.test(t.al.Diego||''),t.al.Diego);
T('voltou do almoço 15:15: sem alerta de almoço',!/almoço/i.test(t.al.Elisa||''),t.al.Elisa);
T('a tela diz até que hora contou',/Contados até 15:24, a hora em que o arquivo saiu do relógio/.test(t.ate)&&t.hora==='15:24',t.ate+' '+t.hora);
/* hora digitada continua valendo */
await A.fill('#ptAgora','15:55');await A.dispatchEvent('#ptAgora','change');await A.waitForTimeout(200);t=await le();
T('hora digitada vale: às 15:55 a Carla já atrasou, e some o "contados até"',/Atrasou/.test(t.al.Carla||'')&&!t.ate,JSON.stringify(t));
await A.click('#ptAgoraJa');await A.waitForTimeout(100);
/* arquivo que não diz a hora: vale a última batida */
await A.evaluate(()=>{sector().pontoInfo.gerado=null});t=await tela();
T('arquivo sem a hora: conta até a última batida (15:15)',/Contados até 15:15, a última batida do arquivo/.test(t.ate)&&/2h15/.test(t.al.Bruno||''),JSON.stringify(t));
/* arquivo de ontem: não inventa hora de hoje */
await A.evaluate(()=>{const s=sector();s.ponto={'2026-12-28':s.ponto['2026-12-29']};s.pontoInfo.gerado={dia:'2026-12-28',min:924}});t=await tela();
T('arquivo de ontem: sem "contados até"',!t.ate);
T('a escala não muda',w0===await semanas());
T('sem erros na página',!errs.length,errs.join(' | '));
await b.close();})();
