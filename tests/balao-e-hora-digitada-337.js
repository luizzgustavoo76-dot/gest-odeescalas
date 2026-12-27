/* Build 337: hora digitada só vale ao sair do campo; botões que mudam várias semanas perguntam antes; cancelar não muda nada */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st;e.shift=0}));
 sector().weeks[3].travada={em:'x',foto:fotoSemana(sector().weeks[3])};
 state.selectedWeek=1;render();document.querySelectorAll('.ask-overlay').forEach(x=>x.remove());
 window.__t=[];const o=window.toast;window.toast=(m,...a)=>{__t.push(m);return o(m,...a)}});
const aba=(t)=>A.evaluate((t)=>{const c=document.getElementById('configBody');if(c)c.hidden=false;activateTab(t)},t);
const foto=()=>A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>[w.shifts,w.sunday,w.employees.map(e=>e.shift),w.postShifts,w.activeCount,w.sundayPostMin]))+JSON.stringify(sector().fechamento||0)+JSON.stringify(sector().abertura||0));
const sem4=()=>A.evaluate(()=>JSON.stringify([sector().weeks[3].shifts,sector().weeks[3].employees.map(e=>e.shift),sector().weeks[3].postShifts]));
const balao=()=>A.evaluate(()=>document.querySelector('.ask-overlay p')?.innerText||'');
const resp=async(v)=>{await A.evaluate((v)=>document.querySelector('.ask-overlay [data-a="'+v+'"]').click(),v);await A.waitForTimeout(350)};
/* hora digitada tecla por tecla */
await aba('shifts');
const campo='#shiftsEditor [data-shift="0"][data-field="start"]';
await A.evaluate((s)=>{const d=document.querySelector(s).closest('details');if(d)d.open=true},campo);
const ini0=await A.evaluate(()=>week().shifts[0].start);
await A.focus(campo);
/* o Chromium do teste pode mostrar o campo em 12h (AM/PM): os 4 números servem nos dois */
for(const c of '0815'){await A.keyboard.press(c);await A.waitForTimeout(60)}
T('enquanto digita, o turno não muda e o campo continua aberto',await A.evaluate(([s,i])=>week().shifts[0].start===i&&document.activeElement===document.querySelector(s),[campo,ini0]),ini0);
await A.keyboard.press('Enter');await A.waitForTimeout(200);
T('Enter aplica a hora inteira (08:15)',await A.evaluate(()=>week().shifts[0].start)==='08:15',await A.evaluate(()=>week().shifts[0].start));
await A.focus(campo);for(const c of '0730'){await A.keyboard.press(c);await A.waitForTimeout(60)}
await A.evaluate(()=>document.activeElement.blur());await A.waitForTimeout(200);
T('sair do campo também aplica (07:30)',await A.evaluate(()=>week().shifts[0].start)==='07:30',await A.evaluate(()=>week().shifts[0].start));
/* balão em cada ação que mexe em várias semanas */
const travada=await sem4();
const muda=(id,v)=>A.evaluate(([id,v])=>{const e=document.getElementById(id);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);
const clica=(s)=>A.evaluate((s)=>document.querySelector(s).click(),s);
await A.evaluate(()=>{sector().weeks[1].postShifts={caixa:[2,6]};render()});
const casos=[
 ['fechamento','rules',()=>muda('weekClose','20:40')],
 ['fechamento do domingo','rules',()=>muda('sundayClose','12:00')],
 ['abertura','rules',()=>muda('abSem','07:10')],
 ['abertura do domingo','rules',()=>muda('abDom','07:55')],
 ['rodízio só nesta semana','rotation',()=>clica('#applyPostsSemana')],
 ['rodízio nesta e nas próximas','rotation',()=>clica('#applyPostsProx')],
 ['rodízio em todas','rotation',()=>clica('#applyPosts')],
 ['levar turnos','shifts',()=>clica('[data-replicate="shifts"][data-alvo="todas"]')],
 ['limpar números do rodízio','rotation',()=>clica('#clearPosts')],
];
for(const [n,t,f] of casos){
 await aba(t);const a=await foto();
 await A.evaluate(()=>{__t.length=0});
 await f();await A.waitForTimeout(250);
 T(n+': pergunta antes, sem mudar nem dizer "feito"',!!(await balao())&&(await foto())===a&&await A.evaluate(()=>__t.length===0),(await balao()).split('\n')[0]);
 await resp(0);T(n+': Cancelar não muda nada',(await foto())===a);
 await f();await A.waitForTimeout(150);await resp(1);
 const d=await foto();
 T(n+': OK aplica',d!==a);
 T(n+': semana travada igual',(await sem4())===travada);
}
await aba('rules');
T('depois de cancelar, o campo mostra o horário que vale',await (async()=>{const v=await A.inputValue('#weekClose');await muda('weekClose','21:30');await A.waitForTimeout(150);await resp(0);return (await A.inputValue('#weekClose'))===v})());
/* conferência de ponto: a tela fica num bloco à parte e tem a mesma proteção */
await A.evaluate(()=>{const d=new Date(Date.now()-3*36e5).toISOString().slice(0,10),n=roster()[0].name;sector().ponto={[d]:{[n]:[420,660]}};sector().pontoInfo={lido:new Date().toISOString(),arquivo:'x.txt',empresa:'LOJA'};pontoPainel.abre()});await A.waitForTimeout(400);
const ag=A.locator('#ptAgora');
if(await ag.count()){await ag.focus();for(const c of '0815'){await A.keyboard.press(c);await A.waitForTimeout(60)}
 T('ponto: enquanto digita, "Conferir como se fossem" espera',await A.evaluate(()=>pontoPainel.estado.ptAgora==null&&document.getElementById('pontoPagina').shadowRoot.activeElement?.id==='ptAgora'));
 await A.keyboard.press('Enter');await A.waitForTimeout(200);
 T('ponto: Enter aplica 08:15 (ou 20:15, se o campo estiver em 12h)',[495,1215].includes(await A.evaluate(()=>pontoPainel.estado.ptAgora)))}
else T('ponto: campo de hora apareceu',false);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
