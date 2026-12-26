/* build 322: avisos antes do problema (11h até amanhã, 5º dia seguido), outro turno, folga sem compensar e quem repete no mês */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
/* terça, 22/12/2026, 20:30 */
await A.clock.setFixedTime(new Date('2026-12-22T20:30:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const N=['Ana Ribeiro','Bruno Costa','Carla Nunes','Diego Alves','Elisa Moura','Fabio Prado','Gilda Reis','Helena Dias','Igor Matos'];
await A.evaluate(N=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='loja-deposito';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
  Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'});Object.assign(w.shifts[1],{start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30'});
  w.employees[2].shift=1;w.employees[5].offDays=['quarta'];w.employees[6].offDays=['segunda','sábado'];w.employees[7].offDays=['segunda','sábado']});
 sector().weeks[2].employees[7].sundayWork=true;state.selectedWeek=2;render()},N);
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'221220262029'];
const P=i=>String(i).padStart(12,'0');
N.forEach((n,i)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+'22122026'+'0800'+'I'+P(i+1)+pad(n.toUpperCase(),52))});
const bat=(d,i,hs)=>hs.forEach(h=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+d+'122026'+h+P(i))});
const manha=['0700','1200','1400','1724'],tarde=['0906','1300','1500','1930'];
/* Igor: atrasado em 3 dias; Ana: em 2 */
['14','15','16'].forEach(d=>bat(d,9,['0730','1200','1400','1754']));['14','15'].forEach(d=>bat(d,1,['0730','1200','1400','1754']));['16','17'].forEach(d=>bat(d,1,manha));bat('17',9,manha);
/* Elisa e Fabio: do dia 18 ao 22 = 5 dias seguidos */
['18','19','20','21','22'].forEach(d=>{bat(d,5,manha);bat(d,6,manha)});
bat('22',1,tarde);                                   /* Ana: na escala é 07:00, entrou no horário do 2º turno; sai 19:30 e amanhã é às 07:00 → 11h30, certo */
bat('22',2,['0700','1200','1400','2015']);           /* Bruno: saiu 20:15 → só pode entrar 07:15 */
bat('22',3,['0906','1300','1500']);                  /* Carla: 2º turno, amanhã às 09:06 → pode ficar até 22:06 */
bat('22',4,['0700','1200','1400']);                  /* Diego: ainda na loja, tinha que sair até 20:00 */
bat('21',7,manha);bat('22',7,manha);                 /* Gilda: trabalhou na folga de segunda e só tem o sábado */
bat('21',8,manha);bat('22',8,manha);                 /* Helena: idem, mas ficou em casa no domingo em que trabalharia → compensou */
bat('22',9,['0752','1200','1400','1816']);           /* Igor: 52 min atrasado, longe dos dois turnos → é atraso */
fs.writeFileSync('/tmp/afd-322.txt',L.join('\r\n')+'\r\n');
const escala=()=>A.evaluate(()=>JSON.stringify([state.sectors['loja-deposito'].weeks,state.roster['loja-deposito']]));
await A.click('#pontoBtn');await A.waitForTimeout(100);const e0=await escala();
await A.setInputFiles('#afdFile','/tmp/afd-322.txt');await A.waitForTimeout(1200);
const al=()=>A.evaluate(()=>{const o={};pontoPagina.shadowRoot.querySelectorAll('#ptAlertas .pp-i').forEach(x=>{const n=x.querySelector('b').textContent.split(' ')[0];(o[n]=o[n]||[]).push(x.textContent.replace(/\s+/g,' '))});return o});
let g=await al();const tem=(n,re)=>(g[n]||[]).some(x=>re.test(x)),J=JSON.stringify(g);
T('11h: quem saiu tarde vê a hora mínima de amanhã (Bruno, 07:15)',tem('Bruno',/saiu 20:15: amanhã só pode entrar a partir das 07:15, e a escala é 07:00/),J);
T('11h: quem ainda está na loja vê até que horas tinha que sair (Diego, 20:00)',tem('Diego',/tinha que sair até 20:00/));
T('11h: no prazo não avisa (Ana e Carla)',!tem('Ana',/Descanso/)&&!tem('Carla',/Descanso/));
T('5º dia seguido e amanhã trabalha (Elisa)',tem('Elisa',/hoje é o 5º dia seguido.*07:00/));
T('5º dia seguido mas amanhã é folga: não avisa (Fabio)',!tem('Fabio',/Amanhã/));
T('outro turno (Ana, 09:06), no lugar do atraso',tem('Ana',/entrou 09:06, horário do .*\(09:06\), mas na escala está no .*\(07:00\)/));
const txt=await A.innerText('#pontoPagina #app');
T('o atraso da Ana não aparece em dobro e o do Igor continua',!/2h06 de atraso/.test(txt)&&/52min de atraso|0h52 de atraso/.test(txt),(txt.match(/.{0,60}de atraso.{0,5}/g)||[]).join(' | '));
T('folga trabalhada sem outra na semana (Gilda)',tem('Gilda',/trabalhou na folga \(21\/12\)/));
T('ganhou outra no lugar: não avisa (Helena)',!tem('Helena',/Folga sem/));
await A.click('[data-pttipo="al:amanha"]');g=await al();T('filtro Amanhã',Object.keys(g).sort().join()==='Bruno,Diego,Elisa',Object.keys(g).join());
await A.click('[data-pttipo="al:turno"]');g=await al();T('filtro Outro turno',Object.keys(g).join()==='Ana');
await A.click('[data-pttipo="al:"]');await A.waitForTimeout(300);
const rep=await A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('#ptRep .pp-i')].map(x=>x.textContent.replace(/\s+/g,' ')));
T('quem repete no mês: Igor com 3 atrasos, Ana com 2 não entra por atraso',rep.some(x=>/Igor.*3 atrasos/.test(x))&&!rep.some(x=>/Ana.*3 atrasos/.test(x)),rep.join(' | '));
/* justificar um dia tira da conta */
await A.evaluate(()=>{state.sectors['loja-deposito'].pontoJust={'2026-12-14':{'Igor Matos':{tipo:'atestado'}}};pontoPainel.abre()});await A.waitForTimeout(400);
const rep2=await A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('#ptRep .pp-i')].map(x=>x.textContent));
T('dia justificado sai da conta',!rep2.some(x=>/Igor.*3 atrasos/.test(x)),rep2.join(' | '));
/* dia em que quase todo mundo chegou "atrasado": a escala lançada não é a que valeu, então não conta */
await A.evaluate(N=>{const s=state.sectors['loja-deposito'];N.slice(0,6).forEach(n=>{s.ponto['2026-12-17'][n]=[480,720,840,1100]});pontoPainel.abre()},N);await A.waitForTimeout(400);
const rep3=await A.innerText('#ptRep');T('dia com a escala errada fica de fora e o cartão diz qual',/faltas de 17\/12 ficaram de fora/.test(rep3),rep3.slice(0,260));
/* dia que já passou: não fala de amanhã */
const pas=await A.evaluate(()=>pontoPainel.conferirDia(pontoPainel.carregarPonto('2026-12-21'),'2026-12-21',1440,true).al.map(a=>a.k));
T('dia passado não tem aviso de amanhã',!pas.some(k=>/AMANHÃ|COMPENSAR/.test(k)),pas.join());
T('a escala não mudou em nada',await escala()===e0);
T('sem erros de página',errs.length===0,errs.join(';'));
if(process.env.FOTO){await A.evaluate(()=>pontoPainel.abre());await A.waitForTimeout(400);await A.setViewportSize({width:1366,height:2600});await A.waitForTimeout(300);await A.screenshot({path:process.env.FOTO})}
await b.close()})();
