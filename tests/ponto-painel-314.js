/* build 314: conferência do ponto no formato do Metas da Loja — alertas antes de dar problema, quem sai a que horas, quem estoura,
   corrigir batida, aprendiz, reabrir sem o arquivo e aviso de arquivo de outra loja */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const FOTO=process.env.FOTO;
const A=await (await b.newContext({viewport:{width:1366,height:900},deviceScaleFactor:FOTO?2:1,timezoneId:'America/Sao_Paulo'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
/* terça, 22/12/2026, 12:40 */
await A.clock.setFixedTime(new Date('2026-12-22T12:40:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* sem ponto nenhum: a tela explica como abrir o arquivo */
await A.click('#pontoBtn');
T('sem ponto guardado: explica como abrir o arquivo',/Nenhum ponto aberto ainda/.test(await A.innerText('#afdOv')));
await A.click('#afdFecha');
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-20';
 const monta=(k,N)=>{state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}
  N.forEach((n,i)=>roster()[i].name=n);sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
   Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'});Object.assign(w.shifts[1],{start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30'})})};
 monta('loja-deposito',['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves','Elisa Moura','Fabio Prado','Gilda Reis']);
 sector().weeks.forEach(w=>{w.employees[4].shift=1;w.employees[6].shift=1});
 monta('padaria',['Helena Dias','Igor Matos','Julia Pires']);state.selectedWeek=0;render()});
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=['0000000001'+'1'+pad('12345678000199',14)+pad('',12)+pad('MERCADO TESTE LTDA',150)];
L[0]=('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150);L[0]=pad(L[0].slice(0,187),220)+'221220261235';
const emp=(pis,nome)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+'22122026'+'0800'+'I'+pis+pad(nome,52))};
const bat=(dt,p,hs)=>hs.forEach(h=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+dt+h+p)});
const P=i=>String(i).padStart(12,'0');
['ANA RIBEIRO','BRUNO COSTA','CARLA NUNES','DIEGO ALVES','ELISA MOURA','FABIO PRADO','GILDA REIS','HELENA DIAS','IGOR MATOS','JULIA PIRES'].forEach((n,i)=>emp(P(i+1),n));
const D='22122026',dia=['0700','1200','1400','1724'];
/* ontem: Bruno saiu 21:00 e hoje entrou 07:30 (10h30 de descanso) */
bat('21122026',P(1),dia);bat('21122026',P(2),['0906','1300','1500','2100']);
/* Helena vem trabalhando desde 16/12: hoje é o 7º dia */
['16','17','18','19','20','21'].forEach(d=>bat(d+'122026',P(8),dia));
bat(D,P(1),['0700']);                      /* Ana: 6h às 13:00 → perto */
bat(D,P(2),['0730']);                      /* Bruno: 6h às 13:30 → ainda não */
bat(D,P(3),['0625']);                      /* Carla: completou 6h às 12:25 → passou */
bat(D,P(4),['0700','1050']);               /* Diego: no almoço, 1h50 → perto de 2h */
bat(D,P(5),['0906']);                      /* Elisa: normal */
/* Fabio não bateu; Gilda (2º turno) também não */
bat(D,P(8),['0700','1030']);               /* Helena: almoço desde 10:30 → passou de 2h às 12:30 */
bat(D,P(9),['0800','1235']);               /* Igor: aprendiz (marcado abaixo): 4h35 */
bat(D,P(10),['0700','1130']);              /* Julia: no almoço, no prazo */
fs.writeFileSync('/tmp/afd-314.txt',L.join('\r\n')+'\r\n');
await A.setInputFiles('#afdFile','/tmp/afd-314.txt');await A.waitForTimeout(700);
const ag=()=>A.evaluate(()=>Object.fromEntries(pontoPainel.dados().r.linhas.map(l=>[l.nome.split(' ')[0],l.agora.map(a=>a.nivel+' '+a.k).join('; ')])));
let g=await ag();
T('6h: avisa 30 min antes (Ana, 07:00)',g.Ana==='atenção Perto de 6h sem pausa',g.Ana);
T('6h: não avisa cedo demais (Bruno, 07:30)',g.Bruno==='',g.Bruno);
T('6h: quem já passou vira erro (Carla, 06:25)',g.Carla==='erro Mais de 6h sem pausa',g.Carla);
T('almoço: avisa antes de completar 2h (Diego)',g.Diego==='atenção Perto de 2h de almoço',g.Diego);
T('almoço: passou de 2h (Helena)',g.Helena==='erro Passou de 2h de almoço',g.Helena);
T('no prazo não alerta (Julia, Elisa)',g.Julia===''&&g.Elisa==='',JSON.stringify(g));
T('não chegou (Fabio e Gilda)',/Não chegou/.test(g.Fabio)&&/Não chegou/.test(g.Gilda),JSON.stringify(g));
let t=await A.innerText('#afdOv');
T('11h entre um dia e outro (Bruno)',/Só 10h30 de descanso/.test(t));
T('7 dias seguidos (Helena)',/7º dia seguido trabalhando/.test(t));
T('empresa e hora da coleta',/MERCADO TESTE LTDA/.test(t)&&/coletado até 12:35/.test(t),t.slice(0,300));
T('quem sai a que horas: Elisa 09:06 + 8h24 + 2h = 19:30',await A.evaluate(()=>pontoPainel.dados().r.linhas.find(l=>/Elisa/.test(l.nome)).prev===1170));
if(FOTO){await A.setViewportSize({width:1366,height:2300});await A.waitForTimeout(200);await A.locator('.pt-box').screenshot({path:FOTO+'-pc.png'});await A.setViewportSize({width:1366,height:900})}
/* aprendiz */
await A.click('tr[data-pt-nome="Igor Matos"] [data-pt-cor]');await A.check('#ptcApr');await A.click('#ptcSim');await A.waitForTimeout(300);
T('aprendiz: 4h35 vira erro, sem hora extra permitida',/Aprendiz passou das 4h em 0h35/.test(await A.innerText('#afdOv'))&&await A.evaluate(()=>state.roster.padaria[1].aprendiz===true));
/* lançar batida que faltou: Carla bateu o almoço às 12:20 */
await A.click('tr[data-pt-nome="Carla Nunes"] [data-pt-cor]');await A.fill('#ptcH','12:20');
if(FOTO)await A.locator('.pt-cor-box').screenshot({path:FOTO+'-corrigir.png'});
await A.click('#ptcAdd');await A.click('#ptcSim');await A.waitForTimeout(300);
g=await ag();T('batida lançada à mão tira o alerta da Carla',g.Carla==='',g.Carla);
T('a correção fica guardada na conta, sem mexer nas batidas do relógio',await A.evaluate(()=>{const s=state.sectors['loja-deposito'];return !!s.pontoAj['2026-12-22']['Carla Nunes'].mais[740]&&s.ponto['2026-12-22']['Carla Nunes'].join()==='385'}));
/* conferir como se fossem 13:10: Ana passou das 6h, mas o arquivo é das 12:35 → "confira", não erro */
await A.fill('#ptAgora','13:10');await A.dispatchEvent('#ptAgora','change');await A.waitForTimeout(300);
const ana=await A.evaluate(()=>pontoPainel.dados().r.linhas[pontoPainel.dados().r.linhas.findIndex(l=>/Ana/.test(l.nome))].agora[0]);
T('o que venceu depois da coleta sai como "confira"',ana.nivel==='atenção'&&/Mais de 6h/.test(ana.k)&&/confira se já bateu/.test(ana.t),JSON.stringify(ana));
await A.click('#ptJa');await A.waitForTimeout(200);
/* quem estoura até 18h */
await A.click('#ptEstVer');await A.waitForTimeout(200);
const es=await A.innerText('#ptEstCard');
T('quem estoura até 18:00',/Ana Ribeiro[\s\S]*13:00[\s\S]*6h sem pausa/.test(es)&&/Diego Alves/.test(es.split('No almoço')[1]||''),es);
await A.click('#ptEstImp');T('imprime a lista',/Quem estoura o ponto até 18:00/.test(await A.evaluate(()=>window.__ultimaImpressaoEstouro||'')));
await A.click('#ptEstVer');
await A.fill('#ptBusca','helena');T('pesquisa pelo nome',await A.evaluate(()=>[...document.querySelectorAll('.pt-tbl tbody tr')].filter(x=>!x.hidden).length===1));await A.fill('#ptBusca','');
await A.click('#afdCopia');T('texto do WhatsApp leva os alertas de agora',/Ana Ribeiro \(07:00–17:24[^\n]*desde 07:00: sair para o almoço até 13:00/.test(await A.evaluate(()=>window.__ultimaCopia)),await A.evaluate(()=>window.__ultimaCopia));
/* reabrir sem o arquivo */
await A.click('#afdFecha');await A.waitForTimeout(2500);await A.reload();await A.waitForTimeout(2000);await A.click('#pontoBtn');await A.waitForTimeout(300);
t=await A.innerText('#afdOv');
T('reabre com as batidas guardadas, sem o arquivo',/coletado até 12:35/.test(t)&&/Perto de 6h sem pausa/.test(t)&&/MERCADO TESTE/.test(t),t.slice(0,300));
await A.setViewportSize({width:390,height:844});await A.waitForTimeout(200);
T('celular: nada sai para fora da janela',await A.evaluate(()=>{const x=document.querySelector('.pt-box');return x.scrollWidth<=x.clientWidth+1}));
if(FOTO){await A.setViewportSize({width:390,height:2400});await A.waitForTimeout(200);await A.screenshot({path:FOTO+'-celular.png'})}
T('celular: a lista de pessoas cabe na largura',await A.evaluate(()=>{const x=document.querySelector('.pt-scroll');return x.scrollWidth<=x.clientWidth+1}));
/* feriado com horário especial: vale o turno do feriado, não "loja fechada" */
const fe=await A.evaluate(()=>{state.settings.feriados={'2026-12-22':{tipo:'especial',abre:'08:00',fecha:'14:00',nome:'Teste'}};state.sectors['loja-deposito'].feriadoEscala={'2026-12-22':{ok:true,turnos:[{ini:'08:00',fim:'13:00',alm:''}],pessoas:{'Elisa Moura':0}}};
 const r=afdConferir.analisa({punches:{'2026-12-22':{'5':[546],'1':[420]}},names:{'5':'Elisa Moura','1':'Ana Ribeiro'},dias:['2026-12-22']},'2026-12-22','loja-deposito');const f=n=>r.linhas.find(l=>l.nome===n);const o=[f('Elisa Moura').prev,f('Elisa Moura').carga,f('Ana Ribeiro').prev,f('Ana Ribeiro').alertas.map(a=>a[1]).join()];state.settings.feriados={};delete state.sectors['loja-deposito'].feriadoEscala;return o});
T('feriado com horário especial usa a escala do feriado',/^08:00–13:00/.test(fe[0])&&fe[1]===300&&fe[2]==='Folga (feriado)'&&/dia de folga/.test(fe[3]),JSON.stringify(fe));
/* arquivo de outra loja */
fs.writeFileSync('/tmp/afd-314b.txt',L.map(l=>l[9]==='5'?l.slice(0,35)+pad('PESSOA '+l.slice(23,35)+' OUTRA',52):l).join('\r\n')+'\r\n');
const antes=await A.evaluate(()=>{Object.values(state.sectors).forEach(s=>{delete s.confDia;delete s.ponto;delete s.pontoAj});return 1});
await A.setInputFiles('#afdFile','/tmp/afd-314b.txt');await A.waitForTimeout(700);
T('arquivo de outra loja: avisa já em Todos os setores',/Quase ninguém foi reconhecido[\s\S]*Loja e Depósito: 0 de 7/i.test(await A.innerText('#afdOv')),(await A.innerText('.pt-box')).slice(0,1500));
await A.evaluate(()=>{const s=document.getElementById('afdSetor');s.value='loja-deposito';s.dispatchEvent(new Event('change'))});await A.waitForTimeout(300);
T('arquivo de outra loja: avisa e oferece ligar os nomes',/Quase ninguém foi reconhecido[\s\S]*0 de 7[\s\S]*Ligar nomes/i.test(await A.innerText('#afdOv')),await A.evaluate(()=>JSON.stringify([pontoPainel.dados().semNome,pontoPainel.dados().r.corte,pontoPainel.dados().r.linhas.map(l=>[l.st,l.escalado,l.nome])])));
T('e não guarda todo mundo como falta',await A.evaluate(()=>!Object.keys(state.sectors['loja-deposito'].confDia||{}).length));
await A.click('[data-pt-nomes]');T('abre a tela de ligar nomes',await A.locator('#afdNomesOv').count()===1&&/Salvar/.test(await A.innerText('#nmOk')));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
