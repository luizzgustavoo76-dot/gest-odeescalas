/* build 316: conferência do ponto igual à do Metas da Loja (cópia do ponto.js de lá) ligada na escala e nas batidas da conta */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const FOTO=process.env.FOTO;
const A=await (await b.newContext({viewport:{width:1366,height:900},deviceScaleFactor:FOTO?2:1,timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
/* terça, 22/12/2026, 12:40 */
await A.clock.setFixedTime(new Date('2026-12-22T12:40:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* sem ponto nenhum: a tela explica como abrir o arquivo */
await A.click('#pontoBtn');
T('sem ponto guardado: explica como abrir o arquivo',/Nenhum arquivo aberto ainda/.test(await A.innerText('#pontoPagina #app')));
await A.click('#ptVolta');T('Fechar fecha o pop-up',await A.locator('#pontoPagina').count()===0);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-20';
 const monta=(k,N)=>{state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}
  N.forEach((n,i)=>roster()[i].name=n);sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
   Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'});Object.assign(w.shifts[1],{start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30'})})};
 monta('loja-deposito',['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves','Elisa Moura','Fabio Prado','Gilda Reis']);
 sector().weeks.forEach(w=>{w.employees[4].shift=1;w.employees[6].shift=1});
 monta('padaria',['Helena Dias','Igor Matos','Julia Pires']);sector().weeks[0].employees[0].sundayWork=true;state.selectedWeek=0;render()});
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=['0000000001'+'1'+pad('12345678000199',14)+pad('',12)+pad('MERCADO TESTE LTDA',150)];
L[0]=('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150);L[0]=pad(L[0].slice(0,187),220)+'221220261235';
const emp=(pis,nome)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+'22122026'+'0800'+'I'+pis+pad(nome,52))};
const bat=(dt,p,hs)=>hs.forEach(h=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+dt+h+p)});
const P=i=>String(i).padStart(12,'0');
['ANA RIBEIRO','BRUNO COSTA','CARLA NUNES','DIEGO ALVES','ELISA MOURA','XAVIER LEAL','YARA PINTO','HELENA DIAS','IGOR MATOS','JULIA PIRES'].forEach((n,i)=>emp(P(i+1),n));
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
const tela=()=>A.innerText('#pontoPagina #app');
const R=()=>A.evaluate(()=>{const S=pontoPainel.estado,d=new Date();return pontoPainel.conferirDia(S._ptCache.A,S.ptDia,S.ptAgora??d.getHours()*60+d.getMinutes(),false)});
const al=async()=>{const r=await R(),o={};r.al.forEach(a=>{const n=a.n.split(' ')[0];o[n]=(o[n]?o[n]+'; ':'')+a.k});return o};
let g=await al();
T('6h: avisa 30 min antes (Ana, 07:00)',/PERTO DE 6h SEM PAUSA/.test(g.Ana),g.Ana);
T('6h: não avisa cedo demais (Bruno, 07:30)',!/6h/.test(g.Bruno),g.Bruno);
T('6h: quem já passou (Carla, 06:25)',/MAIS DE 6h SEM PAUSA/.test(g.Carla),g.Carla);
T('almoço: avisa antes de completar 2h (Diego)',/PERTO DE 2h DE ALMOÇO/.test(g.Diego),g.Diego);
T('almoço: passou de 2h (Helena)',/ATRASO NA VOLTA/.test(g.Helena),g.Helena);
T('no prazo não alerta (Julia, Elisa)',!g.Julia&&!g.Elisa,JSON.stringify(g));
T('11h entre um dia e outro (Bruno)',/INTERJORNADA < 11h/.test(g.Bruno));
T('7 dias seguidos (Helena)',/7\+ DIAS/.test(g.Helena)||/6º DIA/.test(g.Helena),g.Helena);
let t=await tela();
T('empresa, arquivo e jornada no topo',/MERCADO TESTE LTDA · arquivo gerado 22\/12\/26 12:35 · última batida do dia 12:35 · conferindo às 12:40 · jornada 8h24 \(5x2\) · fechamento 19:30/.test(t),t.slice(0,600));
T('quem sai a que horas: Elisa 09:06 + 8h24 + 2h = 19:30',(await R()).pessoas.find(p=>/Elisa/.test(p.n)).prev===1170);
T('quem o relógio não conhece (Fabio e Gilda) não vira falta: pede para ligar os nomes',/Ligar nomes da escala \(2\)/.test(t)&&!/Fabio Prado/.test(t));
if(FOTO){await A.setViewportSize({width:1366,height:2150});await A.waitForTimeout(600);await A.screenshot({path:FOTO+'-pc.png'});await A.setViewportSize({width:1366,height:900})}
/* corrigir: aprendiz, batida que faltou, tirar e desfazer, justificar */
const cor=async p=>{await A.click(`#pontoPagina [data-ptcor="${p}"]`)};
await cor('padaria|Igor Matos');await A.click('#pcApr');await A.waitForTimeout(200);
T('aprendiz: 4h35 vira alerta',/APRENDIZ PASSOU DE 4h/.test((await al()).Igor)&&await A.evaluate(()=>state.roster.padaria[1].aprendiz===true));
await cor('loja-deposito|Carla Nunes');await A.fill('#pcH','12:20');await A.click('#pcAdd');await A.waitForTimeout(200);
T('batida lançada à mão tira o alerta da Carla',!/6h/.test((await al()).Carla||''),(await al()).Carla);
T('a correção fica na conta, sem mexer nas batidas do relógio',await A.evaluate(()=>{const s=state.sectors['loja-deposito'];return !!s.pontoAj['2026-12-22']['Carla Nunes'].mais[740]&&s.ponto['2026-12-22']['Carla Nunes'].join()==='385'}));
await cor('loja-deposito|Diego Alves');await A.click('[data-px="650"]');await A.waitForTimeout(150);
T('tirar batida errada',(await R()).pessoas.find(p=>/Diego/.test(p.n)).v.join()==='420');
await cor('loja-deposito|Diego Alves');await A.click('[data-pv="650"]');await A.waitForTimeout(150);
T('desfazer a batida tirada',(await R()).pessoas.find(p=>/Diego/.test(p.n)).v.join()==='420,650');
T('a escala não mudou',await A.evaluate(()=>state.sectors['loja-deposito'].weeks.every(w=>w.employees.every(e=>e.offDays.join()==='sábado'))));
/* conferir como se fossem 13:10 */
await A.fill('#ptAgora','13:10');await A.dispatchEvent('#ptAgora','change');await A.waitForTimeout(200);
T('como se fossem 13:10: Ana passou de 6h',/MAIS DE 6h/.test((await al()).Ana));
await A.click('#ptAgoraJa');await A.waitForTimeout(100);
/* build 320: ordem e filtro por gravidade */
const nomesAl=()=>A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('#ptAlertas .pp-i')].map(x=>x.querySelector('b').textContent.split(' ')[0]+':'+x.querySelector('.pp-v').textContent));
const nomesTab=()=>A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('tr[data-ptnome]')].map(x=>x.dataset.ptnome.split(' ')[0]));
await A.fill('#ptAgora','15:40');await A.dispatchEvent('#ptAgora','change');await A.waitForTimeout(200);
const g1=await nomesAl();T('alertas: 6h sem pausa primeiro, quem está há mais tempo na frente (Ana 8h40, Bruno 8h10)',/^Ana:Mais de 6h/.test(g1[0])&&/^Bruno:Mais de 6h/.test(g1[1])&&g1.findIndex(x=>/Mais de 6h/.test(x))<g1.findIndex(x=>/almoço|Não chegou/.test(x)),g1.join(' | '));
await A.click('[data-ptord="al:menos"]');const g2=await nomesAl();T('menos perigoso primeiro inverte a lista',g2.join()===[...g1].reverse().join());
await A.click('[data-pttipo="al:6h"]');const g3=await nomesAl();T('filtro 6h sem pausa',g3.length>=2&&g3.length<g1.length&&g3.every(x=>/6h|15 min/.test(x)),g3.join(' | '));
T('o filtro dos alertas não esconde ninguém nas batidas',(await nomesTab()).length===(await R()).pessoas.length);
await A.click('[data-pttipo="al:"]');await A.click('[data-ptord="al:mais"]');
await A.click('[data-ptord="tab:mais"]');const b1=await nomesTab();T('batidas: mais perigoso primeiro',b1[0]==='Ana'&&b1[1]==='Bruno',b1.join());
await A.click('[data-pttipo="tab:6h"]');const b2=await nomesTab();T('batidas: filtro 6h sem pausa',b2.length>=2&&b2.length<b1.length&&b2.includes('Ana'),b2.join());
await A.click('[data-pttipo="tab:"]');await A.click('[data-ptord="tab:saida"]');await A.click('#ptAgoraJa');await A.waitForTimeout(100);
/* build 321: bateu ponto na folga da escala (Elisa, terça) ou nas férias (Bruno) aparece nos alertas de agora */
T('sem ninguém de folga batendo, não há esse alerta nem o filtro',!(await nomesAl()).some(x=>/Bateu ponto na folga/.test(x))&&await A.locator('[data-pttipo="al:folga"]').count()===0);
const poeFolga=v=>A.evaluate(v=>{const s=state.sectors['loja-deposito'];s.weeks[0].employees[4].offDays=v?['terça']:['sábado'];const r=state.roster['loja-deposito'][1];if(v)r.aus=[{tipo:'ferias',de:'2026-12-21',ate:'2026-12-30'}];else delete r.aus;pontoPainel.abre()},v);
await poeFolga(true);await A.waitForTimeout(300);const fo=await nomesAl();T('bateu ponto na folga entra em Alertas agora',fo.includes('Elisa:Bateu ponto na folga')&&fo.includes('Bruno:Bateu ponto na folga'),fo.join(' | '));
await A.click('[data-pttipo="al:folga"]');T('filtro só de quem bateu na folga',(await nomesAl()).map(x=>x.split(':')[0]).sort().join()==='Bruno,Elisa');
T('o texto diz o que era na escala e a hora da batida',/pela escala era folga, mas bateu ponto às 09:06/.test(await A.innerText('#ptAlertas')),await A.innerText('#ptAlertas'));
await A.click('[data-pttipo="al:"]');await A.click('[data-pttipo="tab:folga"]');T('filtro também nas batidas',(await nomesTab()).sort().join()==='Bruno,Elisa');await A.click('[data-pttipo="tab:"]');
await poeFolga(false);await A.waitForTimeout(300);
/* quem estoura até 18h */
await A.click('#ptEstVer');await A.waitForTimeout(100);
const es=await A.innerText('#ptEstCard');T('quem estoura até 18:00',/Ana Ribeiro/.test(es)&&/Diego Alves/.test(es.split('No almoço')[1]||''),es.slice(0,300));
const nEst=()=>A.locator('#ptEstCard tbody tr').count(),e0=await nEst();await A.click('[data-pttipo="est:6h"]');const e1=await nEst();await A.click('[data-pttipo="est:"]');await A.click('[data-ptord="est:menos"]');
T('quem estoura: filtro e ordem',e1>0&&e1<=e0&&/^\s*No almoço|^\s*Perto|^\s*Estoura/.test(await A.innerText('#ptEstCard h3 >> nth=0'))&&await nEst()===e0,e0+'→'+e1);await A.click('[data-ptord="est:mais"]');
await A.evaluate(()=>{window.print=()=>{window.__imprimiu=getComputedStyle(document.getElementById('folhaImp')).display}});await A.click('#ptEstImp');await A.waitForTimeout(400);
T('imprime uma folha por setor, com Avisado e Visto',await A.evaluate(()=>!!window.__imprimiu&&/Loja e Depósito: sair até que horas/i.test(__ultimaImpressaoPonto)&&/Avisado/.test(__ultimaImpressaoPonto)));
if(FOTO){await A.emulateMedia({media:'print'});await A.screenshot({path:FOTO+'-folha.png'});await A.emulateMedia({media:null})}
await A.evaluate(()=>window.dispatchEvent(new Event('afterprint')));T('depois de imprimir a tela volta',await A.evaluate(()=>!document.body.classList.contains('imprimindo')&&!document.getElementById('folhaImp')));
await A.click('#ptEstVer');
await A.fill('#ptBusca','helena');T('pesquisa pelo nome',await A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('tr[data-ptnome]')].filter(x=>x.style.display!=='none').length===1));await A.fill('#ptBusca','');
/* ordenar */
await A.click('#pontoPagina .pt-tab th:nth-child(2)');T('clicar no título ordena (entrada mais tarde primeiro)',/Elisa/.test(await A.innerText('#pontoPagina .pt-tab tbody tr:first-child')));
/* resumo do mês, banco e PDF */
await A.click('[data-ptmodo="mes"]');await A.waitForTimeout(400);t=await tela();
T('resumo do mês: extra do Bruno ontem (+1h30) e setores',/Ponto do mês/.test(t)&&/Por setor/i.test(t)&&/\+1h30/.test(t),t.slice(0,300));
if(FOTO){await A.setViewportSize({width:1366,height:1250});await A.waitForTimeout(200);await A.screenshot({path:FOTO+'-mes.png'});await A.setViewportSize({width:1366,height:900})}
await A.click('#pmPdf');await A.waitForSelector('#fpAbrir',{timeout:15000});
const arq=await A.getAttribute('#fpAbrir','download');T('PDF para o RH',/^ponto-mes-2026-12-01.*\.pdf$/.test(arq),arq);
if(FOTO){const bs=await A.evaluate(async()=>[...new Uint8Array(await (await fetch(pontoPagina.shadowRoot.getElementById('fpAbrir').href)).arrayBuffer())]);fs.writeFileSync(FOTO+'-rh.pdf',Buffer.from(bs))}
await A.keyboard.press('Escape');T('Esc fecha o balão e deixa o pop-up',await A.locator('#pmPdf').count()===1);
await A.click('[data-ptper="banco"]');await A.waitForTimeout(400);T('banco de horas de 20 a 19',/Fecha do dia 20 ao dia 19/.test(await tela()));
await A.click('[data-ptmodo="dia"]');
/* celular */
await A.setViewportSize({width:390,height:844});await A.waitForTimeout(200);
T('celular: nada sai para fora da tela',await A.evaluate(()=>{const j=pontoPagina.shadowRoot.querySelector('.janela');return j.scrollWidth<=j.clientWidth+1}));
if(FOTO){await A.setViewportSize({width:390,height:1700});await A.waitForTimeout(200);await A.screenshot({path:FOTO+'-celular.png'})}
await A.setViewportSize({width:1366,height:900});
/* reabrir sem o arquivo */
await A.keyboard.press('Escape');T('Esc fecha o pop-up',await A.locator('#pontoPagina').count()===0);
/* build 317: pop-up por cima da escala */
await A.click('#pontoBtn');await A.waitForTimeout(200);
const j=await A.evaluate(()=>{const b=pontoPagina.shadowRoot.querySelector('.janela').getBoundingClientRect();return [b.left,b.top,innerWidth-b.right,innerHeight-b.bottom].map(Math.round)});
T('abre como janela, com a escala aparecendo em volta',j[0]>=12&&j[1]>=12&&j[2]>=12&&j[3]>=12,j.join());
await A.click('#ptBusca');T('clicar dentro não fecha',await A.locator('#pontoPagina').count()===1);
await A.mouse.click(8,400);T('clicar fora fecha',await A.locator('#pontoPagina').count()===0);
await A.waitForTimeout(2500);await A.reload();await A.waitForTimeout(2000);await A.click('#pontoBtn');await A.waitForTimeout(300);t=await tela();
T('reabre com as batidas guardadas, sem o arquivo',/última batida do dia 12:35/.test(t)&&/Perto de 6h sem pausa/.test(t)&&/MERCADO TESTE/.test(t),t.slice(0,300));
/* escala: férias, atestado, falta lançada, folga, ciclo guardado e feriado com horário especial */
const es2=await A.evaluate(()=>{const f=(d,n)=>{const x=afdConferir.escalaDoDia(d).find(e=>e.nome===n);return x&&[x.status,x.entrada,x.saida,x.carga].join('/')};const rs=state.roster['loja-deposito'],o={};
 rs[0].aus=[{tipo:'atestado',de:'2026-12-23',ate:'2026-12-23'}];rs[1].aus=[{tipo:'falta',de:'2026-12-23',ate:'2026-12-23'}];
 o.at=f('2026-12-23','Ana Ribeiro');o.fa=f('2026-12-23','Bruno Costa');o.fo=f('2026-12-26','Carla Nunes');o.no=f('2026-12-22','Elisa Moura');
 const s=state.sectors['loja-deposito'];s.ciclos=[{inicio:'2026-11-22',semanas:JSON.parse(JSON.stringify(s.weeks))}];o.ant=f('2026-11-24','Elisa Moura');o.base=state.baseMonday;s.ciclos=[];
 state.settings.feriados={'2026-12-22':{tipo:'especial',abre:'08:00',fecha:'14:00',nome:'Teste'}};s.feriadoEscala={'2026-12-22':{ok:true,turnos:[{ini:'08:00',fim:'13:00',alm:''}],pessoas:{'Elisa Moura':0}}};
 o.fer=f('2026-12-22','Elisa Moura');o.ferF=f('2026-12-22','Ana Ribeiro');state.settings.feriados={};delete s.feriadoEscala;delete rs[0].aus;delete rs[1].aus;return o});
T('escala do dia: atestado, falta lançada, folga e horário',es2.at==='ferias///'&&es2.fa==='trabalho/420/1044/504'&&es2.fo==='folga///'&&es2.no==='trabalho/546/1170/504',JSON.stringify(es2));
T('escala do dia: ciclo guardado, sem mexer no ciclo aberto',es2.ant==='trabalho/546/1170/504'&&es2.base==='2026-12-20',JSON.stringify(es2));
T('escala do dia: feriado com horário especial',es2.fer==='feriado/480/780/300'&&es2.ferF==='folga///',JSON.stringify(es2));
/* ligar os nomes sem o arquivo */
await A.evaluate(()=>{state.sectors.padaria.ponto={};pontoPainel.abre()});
await A.click('#ptNomes');await A.click('[data-lk="loja-deposito"]');await A.waitForTimeout(200);
T('ligar nomes abre sem precisar do arquivo',await A.locator('#afdNomesOv').count()===1);await A.click('#nmCancela');await A.click('#ptVolta');
/* arquivo de outra loja: pergunta antes; se abrir, mostra todo mundo pelo nome do relógio, sem falta inventada */
fs.writeFileSync('/tmp/afd-314b.txt',L.map(l=>l[9]==='5'?l.slice(0,35)+pad('PESSOA '+l.slice(23,35)+' OUTRA',52):l.replace('MERCADO TESTE LTDA','OUTRA LOJA LTDA   ')).join('\r\n')+'\r\n');
await A.setInputFiles('#afdFile','/tmp/afd-314b.txt');await A.waitForTimeout(500);
T('arquivo de outra empresa: pergunta antes de misturar',/OUTRA LOJA LTDA/.test(await A.innerText('.ask-overlay')));
await A.click('.ask-overlay [data-a="0"]');await A.waitForTimeout(200);
T('cancelar não guarda nada',await A.evaluate(()=>!Object.values(state.sectors).some(s=>s.pontoFora)));
await A.evaluate(()=>{Object.values(state.sectors).forEach(s=>{delete s.confDia;delete s.ponto;delete s.pontoAj;delete s.pontoInfo})});
await A.setInputFiles('#afdFile','/tmp/afd-314b.txt');await A.waitForTimeout(700);t=await tela();
T('nomes diferentes: todo mundo aparece e a tela pede para ligar',/Pessoa 000000000001 Outra/.test(t)&&/pessoas da escala não foram achadas no relógio/.test(t),t.slice(0,700));
T('e ninguém vira falta',!(await R()).al.some(a=>/FALTA$|NÃO CHEGOU/.test(a.k))&&await A.evaluate(()=>!Object.keys(state.sectors['loja-deposito'].confDia||{}).length));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
