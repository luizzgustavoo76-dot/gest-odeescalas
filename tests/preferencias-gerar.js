// Build 240: Preferências do Gerar na aba Regras — folgas não seguidas, corrigir sozinho ao Gerar, domingos divididos por igual
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>document.querySelector('.tab[data-tab=rules]').click());await A.waitForTimeout(200);

// ---- painel
T('cartão "Preferências do Gerar" com as 3 opções',await A.evaluate(()=>['prefFolgasSep','prefAutoCorrigir','prefDomIguais'].every(id=>!!document.getElementById(id))&&/Preferências do Gerar/.test(document.getElementById('prefGerarPanel').closest('.regra').textContent)));
T('padrão: folgas não seguidas desligado, corrigir sozinho ligado, domingos por igual desligado',await A.evaluate(()=>!prefFolgasSep.checked&&prefAutoCorrigir.checked&&!prefDomIguais.checked&&!folgasSeparadas()&&autoCorrigir()&&!domingosIguais()));

// ---- folgas não seguidas
const monta=()=>A.evaluate(()=>{state.baseMonday='2026-11-29';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 sector().weeks.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{const st=k<8?'caixa':k<10?'pacote':k===10?'fiscal':'recepcao';e.station=st;roster()[k].station=st;e.sundayWork=(k+wi+(k===11?1:0))%2===0;e.offDays=[];e.folgaFixa=[]})});
 state.selectedWeek=0;render()});
const coladas=()=>A.evaluate(()=>{const ws=sector().weeks,O=['segunda','terça','quarta','quinta','sexta','sábado'];let n=0;
 ws.forEach((w,wi)=>w.employees.forEach((e,i)=>{const f=e.offDays.map(d=>O.indexOf(d)).sort((a,b)=>a-b);
  for(let j=1;j<f.length;j++)if(f[j]===f[j-1]+1)n++;
  if(!e.sundayWork&&f.includes(0))n++;
  if(f.includes(5)&&ws[wi+1]&&!ws[wi+1].employees[i].sundayWork)n++}));return n});
const gera=()=>A.evaluate(()=>{sector().weeks.forEach((w,wi)=>{state.selectedWeek=wi;balanceOffs(w,true)});state.selectedWeek=0;render();
 return compliance().filter(x=>x.level==='erro').length});
await monta();const eAntes=await gera(),cAntes=await coladas();
await A.evaluate(()=>{const c=document.getElementById('prefFolgasSep');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('marcar "Folgas não seguidas" grava só neste setor',await A.evaluate(()=>folgasSeparadas()&&regras().folgasSeparadas===true&&!folgasSeparadas('padaria')));
await monta();const eDep=await gera(),cDep=await coladas();
T('com a opção ligada sobram menos folgas coladas (ideal: nenhuma)',cDep<cAntes||(cAntes===0&&cDep===0),'antes '+cAntes+' → depois '+cDep);
T('e não aparece erro novo',eDep<=eAntes,'erros '+eAntes+' → '+eDep);
T('folga colada nunca vira erro',await A.evaluate(()=>{const e=week().employees.find(x=>x.sundayWork);e.offDays=['segunda','terça'];render();return !compliance().some(x=>x.level==='erro'&&x.text.startsWith(e.name+':')&&/seguid|colad/.test(x.text))}));
T('folga fixa vem antes: o par travado seg+ter continua',await A.evaluate(()=>{const w=week(),e=w.employees.find(x=>x.sundayWork);e.offDays=['segunda','terça'];e.folgaFixa=['segunda','terça'];balanceOffs(w,false);const r=e.offDays.join(',');e.folgaFixa=[];return r==='segunda,terça'}));

// ---- corrigir sozinho ao Gerar
await A.evaluate(()=>{window.__ct=0;const orig=window.corrigeTudo;window.corrigeTudo=function(){window.__ct++;return orig.apply(this,arguments)}});
const roda=async()=>{await A.evaluate(()=>{document.querySelector('.tab[data-tab="gen"]').click()});await A.waitForTimeout(200);await A.click('#genRun');await A.waitForTimeout(300);
 const txt=await A.evaluate(()=>(document.querySelector('.ask-box p')||document.body).innerText);
 if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(800)}return txt};
await monta();let txt=await roda();
T('ligado (padrão): Gerar roda o Corrigir todos sozinho',await A.evaluate(()=>window.__ct===1),await A.evaluate(()=>String(window.__ct)));
T('pergunta do Gerar avisa que corrige sozinho',/corrijo sozinho/.test(txt));
await A.evaluate(()=>document.querySelector('.tab[data-tab=rules]').click());await A.waitForTimeout(100);
await A.evaluate(()=>{const c=document.getElementById('prefAutoCorrigir');c.checked=false;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(200);
T('desmarcar grava autoCorrigir=false e o texto explica',await A.evaluate(()=>!autoCorrigir()&&/Desligado: o Gerar monta/.test(document.getElementById('prefGerarPanel').innerHTML)));
await monta();await A.evaluate(()=>window.__ct=0);txt=await roda();
T('desligado: Gerar não roda o Corrigir todos',await A.evaluate(()=>window.__ct===0),await A.evaluate(()=>String(window.__ct)));
T('pergunta do Gerar avisa que só vai avisar',/só aviso o que ficou fora da regra/.test(txt),txt.slice(0,300));
T('o botão "Corrigir todos" continua funcionando com a opção desligada',await A.evaluate(()=>{corrigirTodos();return window.__ct===1}));
await A.evaluate(()=>{regraDoSetor().autoCorrigir=true;render()});

// ---- domingos divididos por igual
const montaDom=()=>A.evaluate(()=>{regraDoSetor().posts=['caixa','pacote'];state.baseMonday='2026-11-29';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 const ws=sector().weeks;ws.forEach((w,wi)=>{w.model='5x2';w.employees.forEach((e,k)=>{e.station='caixa';roster()[k].station='caixa';e.sundayWork=false;e.offDays=[];e.folgaFixa=[]})});
 /* semana 1: trabalham 0..3 (4 pessoas); semanas 2-4 vazias: o Gerar preenche */
 ws[0].employees.forEach((e,k)=>e.sundayWork=k<4);
 /* ciclo guardado: 0..3 trabalharam 2 domingos, 4..7 um, 8..11 nenhum */
 const old=JSON.parse(JSON.stringify(ws));old.forEach((w,wi)=>w.employees.forEach((e,k)=>e.sundayWork=k<4?wi%2===0:k<8?wi===1:false));
 sector().ciclos=[{inicio:'2026-11-01',guardado:'x',semanas:old}];state.selectedWeek=0;render()});
const conta=()=>A.evaluate(()=>{const ws=sector().weeks,t=k=>ws.filter(w=>w.employees[k].sundayWork).length;
 const tot=k=>t(k)+domingosAntes(ws[0].employees[k].name);const all=[...Array(12)].map((_,k)=>tot(k));
 return {all,spread:Math.max(...all)-Math.min(...all),seg:compliance().filter(x=>/dois domingos seguidos|domingos de folga/.test(x.text)).length}});
await montaDom();await roda();const semOp=await conta();
await A.evaluate(()=>{regraDoSetor().domingosIguais=true;render()});
await montaDom();await roda();const comOp=await conta();
T('histórico: conta os domingos dos ciclos guardados pelo nome',await A.evaluate(()=>domingosAntes(sector().weeks[0].employees[0].name)===2&&domingosAntes(sector().weeks[0].employees[5].name)===1&&domingosAntes(sector().weeks[0].employees[9].name)===0));
T('com a opção, a diferença de domingos (ciclo + guardados) diminui',comOp.spread<semOp.spread,JSON.stringify(semOp.all)+' → '+JSON.stringify(comOp.all));
T('com a opção, ninguém fica 2 domingos acima de outra (mesmo posto)',comOp.spread<=2,JSON.stringify(comOp.all));
T('sem domingo seguido nem menos de 2 domingos de folga',comOp.seg===0,String(comOp.seg));
T('a semana 1 não muda',await A.evaluate(()=>sector().weeks[0].employees.map(e=>e.sundayWork?1:0).join('')==='111100000000'));
await A.waitForTimeout(1800);
T('preferências salvas na nuvem com as regras do setor',await A.evaluate(()=>{const c=__db.escalas.find(e=>e.setor==='_config');const r=c&&c.dados.settings.rules['frente-caixa'];return !!r&&r.folgasSeparadas===true&&r.domingosIguais===true&&r.autoCorrigir===true}));
await A.evaluate(()=>{delete regraDoSetor().posts;render()});
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
