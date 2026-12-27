/* build 341: link da equipe abre no dia de hoje; botões do balão do feriado sempre à vista; folhas de folga e cobertura limpas */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
const nova=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await p.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await p.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));return p};
const A=await nova();await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1800);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());const h=document.getElementById('hojeOv');if(h)h.remove();state.baseMonday='2026-12-06';
 for(const [k,N] of [['frente-caixa',['Ana Lima','Bia Souza','Carla Reis','Dani Melo']],['loja-deposito',['Beto Sá','Caio Reis','Davi Luz','Enzo Dias','Fabio Rosa','Gil Paz']]]){state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}
  N.forEach((n,i)=>{roster()[i]=roster()[i]||{};roster()[i].name=n});sector().weeks.forEach(w=>w.employees.forEach((e,j)=>{e.name=N[j];e.offDays=j%2?['terça']:['quinta'];e.sundayWork=false;e.station=k==='frente-caixa'?'caixa':e.station}))}
 state.settings.feriados={'2026-12-19':{tipo:'especial',abre:'08:00',fecha:'18:00'}};state.selectedWeek=1;render()});
/* folhas */
const folha=s=>A.evaluate(s=>{state.selectedSector=s;render();return folhaFolgasHtml('')},s);
T('folgas: setor com um posto só não repete o posto',!/<small>\(/.test(await folha('frente-caixa')));
T('folgas: setor com vários postos continua mostrando',/<small>\(/.test(await folha('loja-deposito')));
T('cobertura impressa: meio branco, como na tela',await A.evaluate(()=>/coverage-mid\{background:#fff\}/.test(XF_CSS())));
/* balão do feriado */
await A.evaluate(()=>document.querySelector('[data-fer-abre]').click());await A.waitForTimeout(300);
const visto=sel=>A.evaluate(sel=>{const e=document.querySelector(sel),r=e.getBoundingClientRect(),q=document.querySelector('.fer-box').getBoundingClientRect();const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return r.height>5&&r.bottom<=q.bottom+1&&(t===e||e.contains(t))},sel);
for(const a of ['turnos','pessoas','loja']){await A.click(`.fer-abas [data-fer-aba=${a}]`);await A.waitForTimeout(150);T('feriado, aba '+a+': Salvar à vista sem descer',await visto('.fer-box [data-fx="1"]'))}
await A.click('.fer-abas [data-fer-aba=turnos]');await A.fill('[data-ft="0"][data-c="ini"]','15:00');await A.locator('[data-ft="0"][data-c="ini"]').blur();await A.waitForTimeout(200);
await A.click('.fer-box [data-fx="1"]');await A.waitForTimeout(300);
T('feriado: o aviso de erro ao salvar aparece junto dos botões',await A.evaluate(()=>!!document.querySelector('.fer-msg').textContent)&&await visto('.fer-msg'),await A.evaluate(()=>document.querySelector('.fer-msg').textContent));
/* link */
const dados=await A.evaluate(()=>snapshotPublico('frente-caixa'));
const P=await nova();await P.addInitScript(d=>{window.__rpc={escala_publica:()=>({data:{dados:d,atualizado_em:'2026-12-16T13:00:00Z'},error:null})}},dados);
await P.goto(BASE+'/escala.html?t=100e94ff288bc565f15cb90c');await P.waitForTimeout(600);await P.selectOption('#nm','Ana Lima');await P.waitForTimeout(200);
T('link: o primeiro dia à vista é hoje',await P.evaluate(()=>[...document.querySelectorAll('.dia')].find(e=>e.checkVisibility()).classList.contains('hoje')));
await P.click('details.antes summary');
T('link: os dias que passaram abrem ao tocar',await P.evaluate(()=>[...document.querySelectorAll('.dia.passou')].filter(e=>e.checkVisibility()).length===10&&document.querySelectorAll('.dia').length===28));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
