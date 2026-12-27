/* build 326 (327: sem os nomes do relógio): "Puxar quem falta" na aba Equipe, "Continuar o rodízio" na aba Rodízio e o texto sem PDV nos outros setores */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-24T17:20:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* ciclo aberto 06/12 com 3 pessoas; o ciclo anterior (08/11) tinha também o Guilherme da semana 2 em diante; Rita só bate ponto */
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';
 const N=['Ana Ribeiro','Bruno Costa','Carla Nunes'];
 state.selectedSector='loja-deposito';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(3)}
 N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado','quarta'];e.sundayWork=false;e.shift=0});
  Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'})});
 const ant=JSON.parse(JSON.stringify(sector().weeks));
 ant.forEach((w,wi)=>{if(wi>0){const g=JSON.parse(JSON.stringify(w.employees[2]));g.name='Guilherme Bonifacio Izaias';g.id=4;w.employees.push(g);w.activeCount=4}});
 sector().ciclos=[{inicio:'2026-11-08',guardado:'2026-12-05T10:00:00Z',semanas:ant}];
 const f0=state.sectors[Object.keys(SECTORS)[0]];f0.pontoFora={nomes:{c1111111111111111:'RITA MELO',c2222222222222222:'BRUNO COSTA'},ponto:{'2026-12-23':{c1111111111111111:[420,720],c2222222222222222:[420]}}};
 state.selectedWeek=0;render()});
const antes=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.name,e.offDays,e.shift,e.sundayWork]))));
await A.click('[data-tab="team"]');await A.waitForTimeout(200);
const rot=await A.innerText('#repEquipe');
T('setor sem PDV não fala em PDV',/Quantidade de colaboradoras/.test(rot)&&!/PDV/.test(rot),rot.replace(/\n+/g,' | '));
await A.click('#puxaQuemFalta');await A.waitForSelector('[aria-label="Puxar quem falta"]');
const txt=await A.innerText('[aria-label="Puxar quem falta"]');
T('mostra quem estava no ciclo anterior (Guilherme)',/Guilherme Bonifacio Izaias/.test(txt),txt.replace(/\n+/g,' | '));
T('build 327: não mostra quem só bate ponto (Rita, setor desconhecido)',!/Rita/i.test(txt)&&!/relógio de ponto/.test(txt));
T('não mostra quem já está na escala (Bruno)',!/Bruno/i.test(txt));
T('ninguém vem marcado',await A.locator('[data-pq]:checked').count()===0);
/* cancelar não muda nada */
await A.click('[aria-label="Puxar quem falta"] [data-a="0"]');await A.waitForTimeout(150);
T('cancelar não muda a escala',antes===await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.name,e.offDays,e.shift,e.sundayWork])))));
await A.click('#puxaQuemFalta');await A.waitForSelector('[aria-label="Puxar quem falta"]');
const i=await A.evaluate(()=>[...document.querySelectorAll('[data-pq]')].findIndex(c=>/Guilherme/.test(c.closest('label').innerText)));
await A.check(`[data-pq="${i}"]`);await A.click('[aria-label="Puxar quem falta"] [data-a="1"]');await A.waitForTimeout(400);
const r=await A.evaluate(()=>sector().weeks.map(w=>w.employees.map(e=>e.name)));
T('entra só das semanas que ainda não passaram (3 e 4)',!r[0].some(n=>/Guilherme/.test(n))&&!r[1].some(n=>/Guilherme/.test(n))&&r[2].some(n=>/Guilherme/.test(n))&&r[3].some(n=>/Guilherme/.test(n)),JSON.stringify(r));
T('Rita não entrou (não foi marcada)',!r.flat().some(n=>/Rita/i.test(n)));
const outros=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.slice(0,3).map(e=>[e.name,e.offDays,e.shift,e.sundayWork]))));
T('folgas, turno e domingo das outras pessoas não mudam',antes===outros);
T('um Desfazer só volta tudo',await A.evaluate(()=>{const u=state.undo[state.selectedSector];return !!u&&u.weeks.every(w=>w.employees.length===3)}));
/* build 327: Ignorar tira da lista deste setor e não muda a escala; dá para voltar */
await A.evaluate(()=>{const s=sector();const ant=s.ciclos[0].semanas;ant.forEach(w=>{const z=JSON.parse(JSON.stringify(w.employees[0]));z.name='Zeca Outro Setor';w.employees.push(z)});render()});
const esc0=await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.name,e.offDays,e.shift,e.sundayWork]))));
await A.click('#puxaQuemFalta');await A.waitForSelector('[aria-label="Puxar quem falta"]');
T('Zeca aparece antes de ignorar',/Zeca Outro Setor/.test(await A.innerText('[aria-label="Puxar quem falta"]')));
const zi=await A.evaluate(()=>[...document.querySelectorAll('[data-pqi]')].findIndex(c=>/Zeca/.test(c.closest('label').innerText)));
await A.click(`[data-pqi="${zi}"]`);await A.waitForTimeout(150);
T('Ignorar tira o Zeca da janela sem marcar nada',!/Zeca/.test(await A.innerText('[aria-label="Puxar quem falta"]'))&&await A.locator('[data-pq]:checked').count()===0);
await A.click('[aria-label="Puxar quem falta"] [data-a="0"]');await A.waitForTimeout(150);
T('Ignorar não muda a escala',esc0===await A.evaluate(()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[e.name,e.offDays,e.shift,e.sundayWork])))));
await A.click('#puxaQuemFalta');await A.waitForSelector('[aria-label="Puxar quem falta"]');
T('Zeca continua fora ao abrir de novo',!/Zeca/.test(await A.innerText('[aria-label="Puxar quem falta"]'))&&await A.locator('[data-pqv]').count()===1);
await A.click('[data-pqv]');await A.waitForTimeout(250);
T('"Voltar a mostrar os ignorados" traz o Zeca de volta',/Zeca Outro Setor/.test(await A.innerText('[aria-label="Puxar quem falta"]')));
await A.click('[aria-label="Puxar quem falta"] [data-a="0"]');await A.waitForTimeout(150);
/* aba Rodízio: continuar do ciclo anterior na Semana 1 */
await A.click('[data-tab="rotation"]');await A.waitForTimeout(150);
T('Semana 1 já passou: o rodízio não tem o que mudar e o botão não aparece (build 331)',await A.locator('#continuaRodizio').count()===0);
await A.clock.setFixedTime(new Date('2026-12-05T10:00:00-03:00'));await A.evaluate(()=>{const w=sector().ciclos[0].semanas[3];Object.assign(w.shifts[0],{start:'07:30',lunchStart:'12:00'});render()});
T('aba Rodízio tem "Continuar o rodízio do ciclo anterior"',await A.locator('#continuaRodizio').count()===1);
await A.evaluate(()=>{state.selectedWeek=1;render()});await A.waitForTimeout(100);
T('só na Semana 1',await A.locator('#continuaRodizio').count()===0&&await A.locator('#puxaQuemFalta').count()===0);
/* Frente de Caixa continua falando em PDV */
await A.evaluate(()=>{state.selectedSector='frente-caixa';state.selectedWeek=0;render()});await A.click('[data-tab="team"]');await A.waitForTimeout(150);
T('Frente de Caixa continua com PDVs',/PDVs disponíveis/.test(await A.innerText('#repEquipe')));
T('sem erros na página',!errs.length,errs.join(' | '));
await b.close();})();
