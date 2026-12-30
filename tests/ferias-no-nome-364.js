/* build 364: "(férias)" ao lado do nome na prévia, em "Quem pode trocar de turno" e na Análise de folgas; nada muda na escala nem no papel */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
for(const [modo,vp] of [['computador',{width:1400,height:900}],['celular',{width:390,height:844}]]){
const A=await (await b.newContext({viewport:vp,deviceScaleFactor:2})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(600);await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const r=await A.evaluate(()=>{state.baseMonday='2027-01-03';state.selectedWeek=0;setActive(12);
 const nomes=()=>[...document.querySelectorAll('#scheduleTable .employee-link')].map(x=>x.dataset.jump).join();
 const linha=(id)=>document.querySelector('#scheduleTable .employee-link[data-jump="'+id+'"]').closest('tr');
 const e=week().employees.find(x=>x.station==='caixa'&&!x.sundayWork)||week().employees[3],i=week().employees.indexOf(e);
 e.sundayWork=false;modoAjuste=true;render();
 const semAntes=document.querySelectorAll('.fer-marca').length,ordem=nomes(),ent=linha(e.id).querySelector('[data-label=Entrada]').textContent;
 const outra=week().employees[(i+1)%12];roster()[week().employees.indexOf(outra)].aus=[{de:'2027-01-05',ate:'2027-01-05',tipo:'atestado'}];
 roster()[i].aus=[{de:'2027-01-04',ate:'2027-02-02',tipo:'ferias'}];
 const dados=JSON.stringify(sector().weeks);render();window.__id=e.id;
 const who=[...document.querySelectorAll('.oa-who tr')].map(t=>(t.querySelector('td').innerHTML.match(/fer-marca/g)||[]).length).join();
 const o={semAntes,mesmaOrdem:ordem===nomes(),mesmaEntrada:ent===linha(e.id).querySelector('[data-label=Entrada]').textContent,
  previa:linha(e.id).querySelector('.c-name').textContent.trim()===e.name+' (férias)',nPrevia:document.querySelectorAll('#scheduleTable .fer-marca').length,
  pt:[...document.querySelectorAll('.pt-pessoa')].filter(x=>/\(férias\)/.test(x.textContent)).map(x=>x.textContent.includes(e.name)).join(),who,
  igual:JSON.stringify(sector().weeks)===dados};
 state.selectedWeek=1;render();o.sem2=/\(férias\)/.test(linha(week().employees[i].id).textContent);state.selectedWeek=0;render();return o});
T(modo+': sem férias, sem marca',r.semAntes===0);
T(modo+': prévia mostra "(férias)" só em quem está de férias',r.previa&&r.nPrevia===1,JSON.stringify(r));
T(modo+': ordem e horário não mudam',r.mesmaOrdem&&r.mesmaEntrada);
T(modo+': "Quem pode trocar de turno" mostra "(férias)"',r.pt==='true',r.pt);
T(modo+': "Quem está de folga" mostra nos dias de férias, não no domingo antes',r.who==='0,1,1,1,1,1,1',r.who);
T(modo+': semana inteira de férias também mostra',r.sem2);
T(modo+': dados da escala iguais',r.igual);
const papel=await A.evaluate(async()=>{const h=await buildPrintHtml(false),nome=week().employees.find(e=>String(e.id)===String(__id)).name;return {tem:h.includes(nome),marca:/\(férias\)/.test(h)}});
T(modo+': folha impressa igual, sem a marca',papel.tem&&!papel.marca,JSON.stringify(papel));
if(process.env.PRINTS){await A.evaluate(()=>document.querySelector('#scheduleTable .employee-link[data-jump="'+__id+'"]').scrollIntoView({block:'center'}));await A.waitForTimeout(300);await A.screenshot({path:process.env.PRINTS+'/'+modo+'.png'});
 await A.evaluate(()=>{window.poeParte&&PARTES_CEL.forEach(p=>poeParte(p,true));const d=document.querySelector('.pt-box');d.open=true;d.scrollIntoView({block:'center'})});await A.waitForTimeout(300);await A.screenshot({path:process.env.PRINTS+'/'+modo+'-pt.png'})}
T(modo+': sem erros de tela',errs.length===0,errs.join('|'));}
await b.close()})();
