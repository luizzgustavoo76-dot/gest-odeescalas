/* build 356: no celular e no tablet todas as folhas do menu Imprimir abrem a impressão (nada de baixar .html, que o iPhone não imprime) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium,devices}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const {defaultBrowserType,...IP}=devices['iPhone 13'];
for(const [nome,op,cel] of [['iPhone',IP,true],['tablet',{viewport:{width:1024,height:768},hasTouch:true,isMobile:true},true],['computador',{viewport:{width:1366,height:768}},false]]){
 const A=await (await b.newContext({...op,acceptDownloads:true})).newPage();const errs=[];let baixou=[];A.on('pageerror',e=>errs.push(e.message));A.on('download',d=>baixou.push(d.suggestedFilename()));
 await A.clock.setFixedTime(new Date('2026-12-02T10:00:00-03:00'));
 /* conta as impressões de qualquer quadro: o que foi impresso é o texto do documento que chamou print() */
 await A.addInitScript(()=>{window.print=function(){(window.top.__imp=window.top.__imp||[]).push({txt:document.body.innerText.slice(0,4000),pags:document.querySelectorAll('.page,.xf,.folha').length,larg:innerWidth})}});
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
 await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
 /* escala sem erro: a mesma do teste baixar-4-semanas */
 await A.evaluate(()=>{state.baseMonday='2026-11-23';state.selectedWeek=0;setActive(12);const ps=sundayPosts();ps.filter(p=>p!=='caixa').forEach((p,k)=>{[8+2*k,9+2*k].forEach(i=>{roster()[i].station=p;week().employees[i].station=p})});
  week().employees.forEach(e=>{e.sundayWork=false;e.offDays=[]});sector().weeks.slice(1).forEach(w=>{w.employees=[]});render();document.querySelector('[data-complete]').click()});await A.waitForTimeout(500);
 await A.evaluate(()=>{const s=document.querySelector('.ask-actions [data-a="1"]');if(s)s.click()});await A.waitForTimeout(500);
 T(nome+': escala de base sem erro',await A.evaluate(()=>issuesTotal())===0);
 const antes=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees)));
 const vai=async(sel)=>{baixou=[];await A.evaluate(s=>{window.__imp=[];document.querySelector(s).click()},sel);await A.waitForTimeout(1600);return {imp:await A.evaluate(()=>window.__imp),baixou}};
 let r=await vai('#printFileButton');
 T(nome+': "Esta semana" '+(cel?'imprime e não baixa':'baixa o arquivo, como sempre'),cel?r.imp.length===1&&/Escala semanal/.test(r.imp[0].txt)&&!r.baixou.length:r.baixou.length===1&&!r.imp.length,r.imp.length+' impressão, '+r.baixou.length+' arquivo');
 r=await vai('#print4Button');
 T(nome+': "As 4 semanas" '+(cel?'imprime as 8 folhas de uma vez e não baixa':'baixa o arquivo, como sempre'),cel?r.imp.length===1&&r.imp[0].pags===8&&!r.baixou.length:r.baixou.length===1&&!r.imp.length,r.imp.length+' impressão, '+(r.imp[0]||{}).pags+' folhas, '+r.baixou.length+' arquivo');
 for(const [k,t] of [['dias',/Escala do dia/],['folgas',/Folgas da semana/],['cob',/Cobertura por horário/]]){r=await vai('[data-imprime='+k+']');T(nome+': "'+k+'" imprime a folha',r.imp.length===1&&t.test(r.imp[0].txt)&&r.imp[0].larg===1200&&!r.baixou.length)}
 T(nome+': imprimir não muda a escala',await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees)))===antes);
 await A.evaluate(()=>{window.__imp=[];abreHoje();imprimeHoje()});await A.waitForTimeout(900);
 T(nome+': tela Hoje '+(cel?'espera a folha ficar pronta':'volta logo ao normal'),await A.evaluate(()=>document.body.classList.contains('imprimindo-hoje'))===cel);
 await A.evaluate(()=>window.dispatchEvent(new Event('afterprint')));
 T(nome+': depois de imprimir, volta ao normal',await A.evaluate(()=>!document.body.classList.contains('imprimindo-hoje')&&!document.getElementById('hjPrintPage')));
 T(nome+': sem erros de página',errs.length===0,errs.join(';'));await A.close()}
await b.close()})().catch(e=>{console.log('FALHA erro '+e.message);process.exit(1)});
