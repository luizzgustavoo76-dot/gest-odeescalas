/* build 349: falta e atestado pela tela Hoje, com quem pode cobrir */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
/* uma chave perdida ao juntar versões punha as regras seguintes dentro do @media do celular */
const css=fs.readFileSync(__dirname+'/../styles.css','utf8').replace(/\/\*[\s\S]*?\*\//g,'');
T('styles.css com as chaves fechadas',css.split('{').length===css.split('}').length);
for(const [nome,vp] of [['computador',{width:1366,height:768}],['celular',{width:390,height:844}]]){
const A=await (await b.newContext({viewport:vp})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:00:00-03:00'));
await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'},{id:'u2',email:'g@g',papel:'gerente',nome:'Gerente'}]}));window.__user='u2'});
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);await A.fill('#loginEmail','g@g');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1200);
/* padaria: 5 pessoas; quarta 16/12 folgam a 4ª (pode cobrir) e a 5ª (já no limite de dias seguidos) */
await A.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='padaria';
 sector().weeks.forEach((w,i)=>{state.selectedWeek=i;setActive(5);w.employees.forEach((e,j)=>{state.roster.padaria[j].name=['Ana Lima','Bia Reis','Carla Dias','Dora Melo','Eva Cruz'][j];e.shift=0;e.sundayWork=j===4;e.offDays=j===3?['quarta','sábado']:j===4?(i===1?['quarta','sábado']:['sexta','sábado']):['terça']})});
 /* Eva: de domingo a terça trabalhando, folga quarta, trabalha quinta e sexta: cobrir quarta dá 6 seguidos */
 state.selectedSector='frente-caixa';state.selectedWeek=0;render()});await A.waitForTimeout(1200);
const semanas=()=>A.evaluate(()=>JSON.stringify(Object.values(state.sectors).map(s=>s.weeks)));
/* o Hoje acerta o cadastro em branco dos setores sem uso: compara a partir daí */
await A.click('#hojeBtn');await A.waitForTimeout(200);const antes=await semanas();
const toca=async n=>{await A.evaluate(n=>[...document.querySelectorAll('.hj-p')].find(x=>x.innerText.includes(n)).click(),n);await A.waitForTimeout(150)};
await toca('Ana Lima');
const cob=await A.$$eval('.falta-cobre li',l=>l.map(x=>x.className+':'+x.innerText.replace(/\s+/g,' ')));
T(nome+': mostra quem pode cobrir e o motivo de quem não pode',cob.length===2&&/^sim:Dora Melo/.test(cob[0])&&/^nao:Eva Cruz.*dias seguidos/.test(cob[1]),cob.join(' | '));
T(nome+': abrir não muda nada na escala',await semanas()===antes);
await A.click('[data-falta-dias="3"]');await A.waitForTimeout(100);await A.click('.ask-overlay:last-child [data-a="0"]');await A.waitForTimeout(100);
T(nome+': Cancelar não marca',await A.evaluate(()=>!(state.roster.padaria[0].aus||[]).length));
await A.click('[data-falta-dias="3"]');await A.waitForTimeout(100);await A.click('.ask-overlay:last-child [data-a="1"]');await A.waitForTimeout(900);
T(nome+': atestado de 3 dias fica marcado de 16 a 18/12',await A.evaluate(()=>JSON.stringify(state.roster.padaria[0].aus))==='[{"tipo":"atestado","de":"2026-12-16","ate":"2026-12-18"}]');
T(nome+': volta para o Hoje, com ela em Ausentes, sem perguntar o turno da volta',await A.evaluate(()=>[...document.querySelectorAll('.hj-aus')].some(x=>/Ana Lima.*Atestado/.test(x.innerText))&&!document.querySelector('.ask-overlay')));
await toca('Bia Reis');await A.click('[data-falta="falta"]');await A.waitForTimeout(100);await A.click('.ask-overlay:last-child [data-a="1"]');await A.waitForTimeout(700);
T(nome+': falta fica só no dia de hoje',await A.evaluate(()=>JSON.stringify(state.roster.padaria[1].aus))==='[{"tipo":"falta","de":"2026-12-16","ate":"2026-12-16"}]');
T(nome+': folga, turno e domingo de todas continuam iguais',await semanas()===antes);
T(nome+': o setor e a semana abertos não mudaram',await A.evaluate(()=>state.selectedSector+state.selectedWeek)==='frente-caixa0');
await toca('Carla Dias');await A.click('[data-falta="ficha"]');await A.waitForTimeout(300);
T(nome+': Abrir a ficha leva ao setor dela',await A.evaluate(()=>state.selectedSector==='padaria'&&state.selectedWeek===1&&!!document.querySelector('.operator-card.flutua')&&!document.getElementById('hojeOv')));
/* com o cadastro travado, a lista meio transparente prendia a ficha atrás do fundo escuro */
await A.click('.flutua [data-ficha-fecha]');
for(const [tr,s,c] of [['nada travado',false,false],['cadastro travado',false,true],['semana travada',true,false],['os dois travados',true,true]]){
const v=await A.evaluate(([s,c])=>{week().travada=s;week().cadTravado=c;render();const e=document.querySelector('[data-jump]');e.scrollIntoView({block:'center'});e.click();
const f=document.querySelector('.operator-card.flutua'),r=f.getBoundingClientRect(),no=(x,y)=>document.elementFromPoint(x,y);let o=1;for(let x=f;x;x=x.parentElement)o*=+getComputedStyle(x).opacity;
const q=f.querySelector('select').getBoundingClientRect(),pe=f.querySelector('.ficha-pe [data-ficha-fecha]').getBoundingClientRect();
return {inteira:o===1&&getComputedStyle(f).backgroundColor==='rgb(255, 255, 255)',frente:f.contains(no(r.left+r.width/2,r.top+30))&&!!no(pe.left+5,pe.top+pe.height/2).closest('[data-ficha-fecha]'),campo:no(q.left+20,q.top+10)?.tagName==='SELECT'&&!f.querySelector('select').disabled,aviso:!!f.querySelector('.ficha-trava')}},[s,c]);
T(nome+': ficha inteira e na frente com '+tr,v.inteira&&v.frente,JSON.stringify(v));
T(nome+': campos e aviso certos com '+tr,v.campo===!(s||c)&&v.aviso===(s||c),JSON.stringify(v));
await A.click('.flutua .oc-abrir',{timeout:3000}).catch(()=>{});T(nome+': o ✕ fecha com '+tr,!(await A.$('.flutua')))}
T(nome+': sem erro de código',!errs.length,errs.join('|'));await A.close()}
await b.close()})();
