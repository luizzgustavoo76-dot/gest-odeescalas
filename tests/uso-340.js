/* build 340: achar pessoa, partes fechadas no celular, domingo em linhas e "Alterações pendentes" só quando muda algo */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const abre=async vp=>{const A=await (await b.newContext({viewport:vp})).newPage();A.errs=[];A.on('pageerror',e=>A.errs.push(e.message));
 await A.clock.setFixedTime(new Date('2026-12-16T10:00:00-03:00'));
 await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'},{id:'u2',email:'g@g',papel:'gerente',nome:'Gerente'}]}));window.__user='u2';window.SEM_POPUP_RETORNO=1});
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
 await A.fill('#loginEmail','g@g');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1200);
 await A.evaluate(()=>{state.baseMonday='2026-12-06';
  for(const [k,nomes] of [['frente-caixa',['Ana Lima','Érica Souza','Bia Reis','Carla Dias','Dora Melo','Eva Cruz']],['acougue-frios',['Erica Nunes','Fabi Rosa']]]){state.selectedSector=k;
   sector().weeks.forEach((w,i)=>{state.selectedWeek=i;setActive(nomes.length);w.employees.forEach((e,j)=>{e.name=nomes[j];state.roster[k][j].name=nomes[j];e.sundayWork=j<4;e.offDays=[['segunda','terça','quarta','quinta','sexta'][(i+j)%5]]})})}
  state.selectedSector='frente-caixa';state.selectedWeek=1;render()});await A.waitForTimeout(1800);return A};
const dados=A=>A.evaluate(()=>JSON.stringify(Object.values(state.sectors).map(s=>s.weeks)));
for(const [nome,vp] of [['computador',{width:1366,height:768}],['celular',{width:390,height:844}]]){const A=await abre(vp),cel=nome==='celular',st=()=>A.textContent('#statusText');
 const antes=await dados(A);
 const s=await A.evaluate(()=>{document.querySelectorAll('#periodTabs button')[2].click();return [state.selectedWeek,document.getElementById('statusText').textContent]});
 T(nome+': trocar de semana não diz "Alterações pendentes"',s[0]===2&&/Sincronizado/.test(s[1]),s.join());
 await A.waitForTimeout(1000);
 T(nome+': mudar um turno diz "Alterações pendentes" e salva',await A.evaluate(()=>{week().employees[0].shift=1;render();return /pendentes/.test(document.getElementById('statusText').textContent)}));
 await A.waitForTimeout(1200);T(nome+': depois fica sincronizado e guardado',/Sincronizado/.test(await st())&&await A.evaluate(()=>JSON.parse(sessionStorage.getItem('mdb')).escalas.find(l=>l.setor==='frente-caixa').dados.weeks[2].employees[0].shift===1));
 await A.evaluate(()=>{week().employees[0].shift=0;state.selectedWeek=1;render()});await A.waitForTimeout(1200);
 T(nome+': os dados voltaram ao começo do teste',await dados(A)===antes);
 await A.click('#acharBtn');await A.keyboard.type('erica');
 const t=await A.$$eval('.achar-item',x=>x.map(e=>e.innerText));
 T(nome+': acha nos dois setores, com ou sem acento, e mostra as 4 semanas',t.length===2&&t.some(x=>/Érica Souza/.test(x))&&t.some(x=>/Erica Nunes/.test(x))&&t.every(x=>/Semana 4/.test(x)),t.length);
 T(nome+': a folga mostrada é a da escala',await A.evaluate(()=>[...document.querySelectorAll('.achar-item')].find(e=>/Érica/.test(e.innerText)).querySelector('.atual').innerText.includes(offText(week().employees.find(e=>e.name==='Érica Souza')))));
 await A.click('.achar-item:has-text("Erica Nunes")');await A.waitForTimeout(400);
 T(nome+': o toque troca de setor e abre a ficha',await A.evaluate(()=>state.selectedSector==='acougue-frios'&&/Erica Nunes/.test(document.querySelector('.operator-card.flutua').innerText+document.querySelector('.operator-card.flutua input').value))&&await A.isVisible('.operator-card.flutua .operator-fields'));
 await A.click('[data-ficha-fecha]');T(nome+': achar pessoa não muda a escala',await dados(A)===antes);
 await A.click('#acharBtn');await A.keyboard.type('zzz');T(nome+': avisa quando não acha',/Ninguém/.test(await A.innerText('.achar-lista')));await A.keyboard.press('Escape');T(nome+': Esc fecha',!await A.$('#acharOv'));
 await A.evaluate(()=>{state.selectedSector='frente-caixa';render()});await A.waitForTimeout(200);
 if(!cel){T('computador: nada fica fechado',await A.$$eval('.parte-fechada',x=>x.length)===0&&await A.isVisible('#coverageBoard'))}
 else{
  T('celular: as partes de baixo começam fechadas',!await A.isVisible('#coverageBoard')&&!await A.isVisible('#operatorsList .operator-card')&&await A.isVisible('.operators h2'));
  await A.click('#sundaySchedule h2');
  T('celular: tocar no título abre o domingo, sem arrastar para o lado',await A.evaluate(()=>{const w=document.querySelector('#sundaySchedule .table-wrap');return w.offsetHeight>50&&w.scrollWidth<=w.clientWidth+1}));
  await A.evaluate(()=>scrollTo(0,1500));await A.waitForTimeout(200);await A.evaluate(()=>[...document.querySelectorAll('[data-ws-ir]')].find(x=>x.textContent==='Cobertura').click());
  T('celular: o atalho da faixa abre a parte',await A.isVisible('#coverageBoard'));
  await A.evaluate(()=>render());T('celular: continua aberta ao redesenhar',await A.isVisible('#coverageBoard'));
  await A.click('.coverage-board h2');T('celular: tocar de novo fecha',!await A.isVisible('#coverageBoard'));
  await A.evaluate(()=>mostraErrosSemana());T('celular: ver os erros abre o Cadastro',await A.isVisible('#operatorsList .operator-card'));
  await A.reload();await A.waitForTimeout(1800);T('celular: o aparelho lembra',await A.isVisible('#sundaySchedule .table-wrap'));
 }
 T(nome+': sem erro de código',!A.errs.length,A.errs.join('|'))}
await b.close()})();
