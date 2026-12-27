/* build 315: escala individual do ciclo (4 fichas por folha) e lista de ciência */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1366,height:800}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(2000);
const N=['Ana Paula Ribeiro','Beatriz Souza','Camila Ferreira','Daiane Lopes','Elisângela Martins','Fernanda Alves','Gabriela Nunes','Helena Castro','Isabela Rocha','Juliana Prado'];
/* sem a pergunta de volta de férias/atestado: ela abre 400 ms depois do render e cobriria o botão */
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=true;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}
 const D=['segunda','terça','quarta','quinta','sexta'];
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,j)=>{e.name=N[j];e.sundayWork=(j+wi)%2===0;e.offDays=[D[(j+wi)%5],D[(j+wi+1)%5]]}));
 const r=state.roster['frente-caixa'];N.forEach((n,j)=>{r[j]=r[j]||{};r[j].name=n});
 r[1].aus=[{de:'2026-12-14',ate:'2026-12-16',tipo:'atestado'}];r[2].aus=[{de:'2026-12-06',ate:'2027-01-02',tipo:'ferias'}];
 state.selectedWeek=2;render();window.print=()=>{};window.__antes=JSON.stringify(state.sectors['frente-caixa'])},N);
const H=o=>A.evaluate(async o=>fichasHtml(o,await logoWebData()),o);
const h=await H({fichas:true,ciencia:true});
const P=await ctx.newPage();await P.setContent(h);
const r=await P.evaluate(()=>{const f=[...document.querySelectorAll('.ficha')],pega=n=>f.find(x=>x.querySelector('h2').textContent===n);
 const cel=(n,s,d)=>{const x=pega(n);return x?x.querySelectorAll('tbody tr')[s].querySelectorAll('td')[d]:null};const tx=(...a)=>{const c=cel(...a);return c?c.innerText.replace(/\s+/g,' '):null};
 return{n:f.length,porFolha:[...document.querySelectorAll('.folha')].map(x=>x.querySelectorAll('.ficha').length),ana0:tx('Ana Paula Ribeiro',0,0),ana1:tx('Ana Paula Ribeiro',0,1),bia:tx('Beatriz Souza',1,1),natal:tx('Ana Paula Ribeiro',2,5),cam:!!pega('Camila Ferreira'),doms:pega('Ana Paula Ribeiro').querySelector('.doms b').textContent,
 cien:[...document.querySelectorAll('.ciencia tbody tr')].map(x=>x.children[1].textContent),fora:(document.querySelector('.fora')||{}).textContent||'',vaza:f.filter(x=>x.scrollHeight>x.clientHeight+1).length,corta:[...document.querySelectorAll('.ficha td b')].filter(x=>x.scrollWidth>x.clientWidth+1).length}});
T('uma ficha por pessoa, 4 por folha',r.n===9&&r.porFolha.join()==='4,4,1,0',JSON.stringify(r.porFolha));
T('domingo trabalhado com data e horário',/^06\/12 \d\d:\d\d–\d\d:\d\d/.test(r.ana0),r.ana0);
T('folga na data certa',r.ana1==='07/12 FOLGA',r.ana1);
T('atestado sai só como Ausente',r.bia==='14/12 Ausente'&&!/atestado/i.test(h),r.bia);
T('Natal com a loja fechada',/^25\/12 Loja fechada/.test(r.natal),r.natal);
T('domingos de trabalho no topo da ficha',r.doms==='06/12 · 20/12',r.doms);
T('férias nas 4 semanas: sem ficha, citada no pé da lista',!r.cam&&/Camila/.test(r.fora),r.fora);
T('lista de ciência com todos, em ordem de nome',r.cien.length===9&&r.cien[0]===N[0]&&r.cien[8]===N[9]);
T('nada cortado nas fichas',!r.vaza&&!r.corta,r.vaza+' / '+r.corta);
await P.pdf({path:process.env.PRINT_PDF||'/tmp/fichas.pdf',preferCSSPageSize:true,printBackground:true});
const pags=(fs.readFileSync(process.env.PRINT_PDF||'/tmp/fichas.pdf','latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
T('3 folhas de fichas + 1 de ciência, sem página em branco',pags===4,pags+' páginas');
const h1=await H({fichas:true,ciencia:false,pessoa:'0'});
T('só uma pessoa, só a ficha',(h1.match(/class="ficha"/g)||[]).length===1&&!/class="ciencia/.test(h1)&&h1.includes(N[0]));
T('não muda a escala nem a semana aberta',await A.evaluate(()=>state.selectedWeek===2&&JSON.stringify(state.sectors['frente-caixa'])===__antes));
/* janela: com erro na escala não abre; sem erro abre e imprime */
await A.evaluate(()=>{window.__ep=errosPorSemana;errosPorSemana=()=>[[],[{t:'x'}],[],[]];document.getElementById('fichasButton').click()});
T('com erro na escala não imprime e mostra a semana',await A.evaluate(()=>!document.getElementById('fichasOv')&&state.selectedWeek===1));
await A.evaluate(()=>{errosPorSemana=()=>[[],[],[],[]]});
await A.click('#impAbre');await A.click('#fichasButton');
T('abre a janela com as duas marcadas e todos',await A.evaluate(()=>ficFichas.checked&&ficCiencia.checked&&ficQuem.value===''&&ficQuem.options.length===10));
if(process.env.TELA)await A.screenshot({path:process.env.TELA});
await A.uncheck('#ficFichas');await A.uncheck('#ficCiencia');
T('sem nada marcado o Imprimir fica desligado',await A.isDisabled('#ficImprime'));
await A.check('#ficCiencia');await A.click('#ficImprime');await A.waitForTimeout(500);
T('imprime só o que foi marcado e fecha a janela',await A.evaluate(()=>!document.getElementById('fichasOv')&&/class="ciencia/.test(__ultimaImpressao)&&!/class="ficha"/.test(__ultimaImpressao)));
const lin=await A.evaluate(()=>[...document.querySelectorAll('.top-actions>*')].filter(x=>x.offsetParent&&x.offsetHeight>20).map(x=>Math.round(x.getBoundingClientRect().top+x.offsetHeight/2)));
T('barra do topo continua numa linha só (1366)',Math.max(...lin)-Math.min(...lin)<8,lin.join());
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
