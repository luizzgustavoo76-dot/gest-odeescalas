/* build 362: hora extra conta desde 1 minuto (a empresa paga cada minuto); atraso e horas a menos seguem com 10 min de tolerância */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-17T10:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const N=['Maria da Silva','Joana Souza','Ana Pereira','Carla Nunes'];
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(4)}
 N.forEach((n,k)=>roster()[k].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,k)=>{e.name=N[k];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'07:00',lunchStart:'11:00',lunchEnd:'13:00',end:'17:24'})});
 state.selectedWeek=0;render()},N);
const semanas=()=>A.evaluate(()=>JSON.stringify(Object.values(state.sectors).map(s=>s.weeks))),w0=await semanas();
let nsr=0;const L=[],n9=()=>String(++nsr).padStart(9,'0');
N.forEach((n,i)=>L.push(n9()+'5'+'14122026'+'0800'+'I'+'00000000000'+(i+1)+n.toUpperCase().padEnd(52)));
/* jornada 8h24. Maria +1 min nos dois dias; Joana +10 min; Ana −5 min (dentro da tolerância); Carla −11 min. No dia 16 só a Maria. */
const S=['1725','1734','1719','1713'];
for(const d of ['14122026','15122026'])S.forEach((s,i)=>(d[1]==='4'||i===0?['0700','1100','1300',s]:['0700','1100','1300','1724']).forEach(h=>L.push(n9()+'3'+d+h+'00000000000'+(i+1))));
L.push(n9()+'3'+'16122026'+'0700'+'000000000001');
fs.writeFileSync('/tmp/afd-extra1.txt',L.join('\r\n')+'\r\n');
await A.setInputFiles('#afdFile','/tmp/afd-extra1.txt');await A.waitForTimeout(900);
/* tela do ponto, dia 14 */
const dia=await A.evaluate(()=>{pontoPainel.abre('2026-12-14');return pontoPagina.shadowRoot.textContent.replace(/\s+/g,' ')});
T('dia: total de extras 0h11, contando cada minuto',/total 0h11, contando cada minuto/.test(dia)&&!/tirando a tolerância/.test(dia),(dia.match(/De quem já saiu.{0,80}/)||[''])[0]);
/* resumo do mês da tela do ponto */
await A.click('[data-ptmodo="mes"]');await A.waitForTimeout(400);
const mes=await A.evaluate(()=>{const o={};pontoPagina.shadowRoot.querySelectorAll('tr.pm-l').forEach(r=>o[r.dataset.ptnome.split(' ')[0].toUpperCase()]=[3,4,5].map(i=>+r.children[i].dataset.v).join());return o});
T('mês: 1 min por dia soma 2 min para a Maria',mes.MARIA==='2,0,2',JSON.stringify(mes));
T('mês: 10 min da Joana contam',mes.JOANA==='10,0,10',mes.JOANA);
T('mês: 5 min a menos seguem tolerados',mes.ANA==='0,0,0',mes.ANA);
T('mês: 11 min a menos contam',mes.CARLA==='0,11,-11',mes.CARLA);
/* relatório do mês */
const rel=await A.evaluate(()=>Object.fromEntries(afdRelatorio.relatorio('2026-12','frente-caixa').lista.map(p=>[p.nome.split(' ')[0],[p.extra,p.menos,Object.keys(p.det).length].join()])));
T('relatório: Maria 2 min em 2 dias, Joana 10 min',rel.Maria==='2,0,2'&&/^10,0,/.test(rel.Joana),JSON.stringify(rel));
T('relatório: Ana sem horas a menos, Carla com 11 min',/^0,0,/.test(rel.Ana)&&/^0,11,/.test(rel.Carla));
T('a escala não muda',w0===await semanas());
T('sem erros na página',!errs.length,errs.join(' | '));
await b.close();})();
