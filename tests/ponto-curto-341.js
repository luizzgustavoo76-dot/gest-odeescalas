/* build 341: conferência do ponto mais curta, explicações do feriado atrás do "?", aviso do Painel ADM só em Usuários */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const errs=[];
const roda=async(nome,w)=>{const cel=w<760;
const p=await (await b.newContext({viewport:{width:w,height:850},locale:'pt-BR',timezoneId:'America/Sao_Paulo'})).newPage();p.on('pageerror',e=>errs.push(nome+': '+e.message));await p.clock.setFixedTime(new Date('2026-12-22T12:40:00-03:00'));
await p.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await p.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await p.goto(BASE+'/index.html');await p.fill('#loginEmail','a@a');await p.fill('#loginPass','ok');await p.click('#loginBtn');await p.waitForTimeout(1800);
await p.evaluate(()=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());const h=document.getElementById('hojeOv');if(h)h.remove();state.baseMonday='2026-12-20';state.selectedSector='loja-deposito';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(3)}
 const N=['Ana Ribeiro','Bruno Costa','Carla Nunes'];N.forEach((n,i)=>roster()[i].name=n);sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'})});
 state.settings.feriados={'2026-12-24':{tipo:'especial',nome:'Véspera',abre:'08:00',fecha:'18:00'}};state.selectedWeek=0;render()});
const pad=(s,n)=>String(s).padEnd(n,' ');let n=0;const L=[pad((('000000000'+'11'+pad('12345678000199',14)).padEnd(37)+pad('MERCADO TESTE LTDA',150)).slice(0,187),220)+'221220261235'];
['ANA RIBEIRO','BRUNO COSTA','CARLA NUNES'].forEach((x,i)=>L.push(String(++n).padStart(9,'0')+'5221220260800I'+String(i+1).padStart(12,'0')+pad(x,52)));
[[1,'0700'],[2,'0830'],[3,'0625']].forEach(([i,h])=>L.push(String(++n).padStart(9,'0')+'322122026'+h+String(i).padStart(12,'0')));
const arq='/tmp/afd-343-'+nome+'.txt';fs.writeFileSync(arq,L.join('\r\n')+'\r\n');
await p.evaluate(()=>document.getElementById('pontoBtn').click());await p.setInputFiles('#afdFile',arq);await p.waitForSelector('#pontoPagina .pt-dia tbody tr[data-ptnome]');
const r=await p.evaluate(()=>{const s=pontoPagina.shadowRoot,j=s.querySelector('.janela');return {ds:[...s.querySelectorAll('details[data-ptdob]')].map(d=>d.dataset.ptdob+':'+d.open),nada:(s.querySelector('.pt-nada')||{}).innerText||'',larg:j.scrollWidth-j.clientWidth,tab:(t=>t.scrollWidth-t.clientWidth)(s.querySelector('.pt-dia').parentNode),alertas:s.querySelectorAll('#ptAlertas .pp-i').length}});
T(nome+': quadros com gente '+(cel?'começam fechados':'ficam abertos'),r.ds.length>0&&r.ds.every(d=>d.endsWith(cel?':false':':true')),r.ds.join());
T(nome+': quadros vazios numa linha só',/Horas extras de hoje/.test(r.nada)&&!r.ds.some(d=>/extras/.test(d)),r.nada);
T(nome+': os alertas continuam à vista',r.alertas>0);
T(nome+': nada sai da tela, nem a lista de batidas',r.larg<=1&&r.tab<=1,r.larg+'/'+r.tab);
await p.fill('#ptBusca','bruno');T(nome+': a pesquisa abre os quadros',await p.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('details[data-ptdob]')].every(d=>d.open)));
await p.fill('#ptBusca','');
await p.click('details[data-ptdob=perdas] summary');await p.click('[data-ptord="al:menos"]');
T(nome+': o quadro fica como a pessoa deixou',await p.evaluate(()=>pontoPagina.shadowRoot.querySelector('details[data-ptdob=perdas]').open)===cel);
await p.click('#ptVolta');
/* feriado */
await p.evaluate(()=>document.querySelector('[data-fer-abre]').click());await p.waitForTimeout(200);
const vis=()=>p.evaluate(()=>[...document.querySelectorAll('.fer-ajuda')].map(e=>e.offsetHeight>0));
T(nome+': explicação do feriado começa fechada',(await vis()).every(x=>!x));
await p.click('[data-fer-ajuda=dia]');T(nome+': o "?" mostra a explicação',(await vis())[0]&&/não perde folga/.test(await p.innerText('.fer-ajuda')));
await p.click('[data-fer-ajuda=dia]');T(nome+': tocar de novo esconde',!(await vis())[0]);
await p.click('.fer-box [data-fx="0"]');
/* ADM */
await p.evaluate(()=>document.getElementById('adminBtn').click());await p.waitForTimeout(400);
const adm=async a=>{await p.click(`.adm-abas [data-aba=${a}]`);return p.locator('#admNiveis').isVisible()};
T(nome+': aviso dos níveis só na aba Usuários',await adm('usuarios')&&!await adm('resumo')&&!await adm('backup'));
await p.context().close()};
await Promise.all([roda('pc',1366),roda('cel',390)]);
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
