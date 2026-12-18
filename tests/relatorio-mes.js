/* build 293: relatório do mês a partir do ponto conferido + ausências lançadas */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900},acceptDownloads:true})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-17T10:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(3)}
 const w=sector().weeks[0];const R=['Maria da Silva','Joana Souza','Ana Pereira'];w.employees.forEach((e,k)=>{e.name=R[k];roster()[k].name=R[k];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
 roster()[1].aus=[{tipo:'atestado',de:'2026-12-16',ate:'2026-12-16'}];state.selectedWeek=0;render()});
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=[];
const emp=(pis,nome)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+'14122026'+'0800'+'I'+pis+pad(nome,52))};
const bat=(dt,pis,hhmm)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+dt+hhmm+pis)};
emp('000000000001','MARIA DA SILVA');emp('000000000002','JOANA SOUZA');emp('000000000003','ANA PEREIRA');
/* 14/12: Maria atrasa 20 min; Joana ok com 30 min extra; Ana falta */
['0720','1100','1300','1724'].forEach(h=>bat('14122026','000000000001',h));['0700','1100','1300','1754'].forEach(h=>bat('14122026','000000000002',h));
/* 15/12: todas ok */
['0700','1100','1300','1724'].forEach(h=>{bat('15122026','000000000001',h);bat('15122026','000000000002',h);bat('15122026','000000000003',h)});
/* 16/12 (último dia do arquivo, incompleto) */
bat('16122026','000000000001','0700');
fs.writeFileSync('/tmp/afd-rel.txt',L.join('\r\n')+'\r\n');
await A.setInputFiles('#afdFile','/tmp/afd-rel.txt');await A.waitForTimeout(700);
T('conferir guarda as batidas e os retratos dos dias completos',await A.evaluate(()=>!!sector().ponto['2026-12-14']&&!!sector().confDia['2026-12-14']&&!!sector().confDia['2026-12-15']&&!sector().confDia['2026-12-16']));
await A.evaluate(()=>document.getElementById('afdFechar')&&document.getElementById('afdFechar').click());
await A.evaluate(()=>document.getElementById('relMesBtn').click());await A.waitForTimeout(400);
const t=await A.evaluate(()=>document.getElementById('afdOv').innerText);
T('abre em dezembro de 2026',/dezembro de 2026/.test(t));
T('dias conferidos: 2',/Dias conferidos no mês: 2/.test(t),t.slice(0,400));
const R=await A.evaluate(()=>Object.fromEntries(__relatorio.lista.map(p=>[p.nome.split(' ')[0],{d:p.dias,f:p.faltas.size,at:p.atestado.size,a:p.atrasos,am:p.atrasoMin,e:p.extra}])));
T('Maria: 1 atraso de 20 min',R.Maria&&R.Maria.a===1&&R.Maria.am===20,JSON.stringify(R));
T('Joana: 30 min de hora extra e 1 dia de atestado',R.Joana&&R.Joana.e===30&&R.Joana.at===1,JSON.stringify(R.Joana));
T('Ana: 1 falta',R.Ana&&R.Ana.f===1,JSON.stringify(R.Ana));
await A.click('[data-rel-copia="frente-caixa"]');await A.waitForTimeout(200);
const cp=await A.evaluate(()=>window.__ultimaCopia||'');
T('copiar por setor',/Relatório do mês · Frente de Caixa · dezembro de 2026/.test(cp)&&/Ana Pereira: 1 falta\(s\) \(14\/12\)/.test(cp),cp);
const [dl]=await Promise.all([A.waitForEvent('download'),A.click('#relCsv')]);
const csv=fs.readFileSync(await dl.path(),'utf8');
T('planilha CSV',/Colaboradora";"Setor/.test(csv)&&/Ana Pereira/.test(csv),dl.suggestedFilename());
await A.click('#relImp');await A.waitForTimeout(300);
T('imprimir monta a folha',await A.evaluate(()=>/Relatório do mês · Todos os setores · dezembro de 2026/.test(window.__ultimaImpressaoRel||'')));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
