/* build 354: ao abrir o ciclo seguinte, feito antes de alguém entrar, sair ou tirar férias, o app avisa e não muda a escala. Também: erro com "semanas NaN" e a pergunta do Completar com semana travada */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-28T10:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const balao=()=>A.evaluate(()=>{const o=[...document.querySelectorAll('.ask-overlay')].pop();return o?o.innerText:''});
const fecha=()=>A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(x=>x.remove()));
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='padaria';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 for(let k=0;k<6;k++)roster()[k].name='Pessoa '+String.fromCharCode(65+k);
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.name=roster()[i].name;e.shift=0;e.offDays=['quarta'];e.sundayWork=(i+wi)%3===0}));
 state.selectedWeek=0;render();avancaCiclo();voltaCiclo('2026-12-06')});await fecha();
const vai=async(ini)=>{const antes=await A.evaluate(i=>JSON.stringify(sector().ciclos.find(c=>c.inicio===i).semanas),ini);await A.evaluate(i=>voltaCiclo(i),ini);await A.waitForTimeout(150);const t=await balao();await fecha();
 return{t,igual:await A.evaluate(a=>JSON.stringify(sector().weeks)===a,antes)}};
let r=await vai('2027-01-03');T('equipe igual: abre sem aviso',!r.t,r.t);
r=await vai('2026-12-06');T('voltar ao ciclo anterior não avisa',!r.t,r.t);
const quem=await A.evaluate(()=>{const s=sector().ciclos.find(c=>c.inicio==='2027-01-03').semanas,sai=s[0].employees.findIndex(e=>e.sundayWork),fer=s[1].employees.findIndex((e,i)=>e.sundayWork&&i!==sai);
 roster()[sai].aus=[{tipo:'saiu',de:'2026-12-27',ate:'9999-12-31'}];roster()[fer].aus=[{tipo:'ferias',de:'2027-01-04',ate:'2027-01-12'}];
 state.selectedWeek=3;addEmployee(postKeys()[0],'Nova Pessoa',false);state.selectedWeek=0;normalize();render();return{sai:roster()[sai].name,fer:roster()[fer].name}});
r=await vai('2027-01-03');
T('avisa quem entrou depois e não está no ciclo',/Não está neste ciclo: Nova Pessoa \(Padaria\)/.test(r.t),r.t.replace(/\n+/g,' '));
T('ensina o caminho para incluir',/Puxar quem falta/.test(r.t));
T('avisa o domingo de quem saiu',new RegExp(quem.sai+' \\(Padaria\\), 03/01').test(r.t));
T('avisa o domingo de quem está de férias, só no dia das férias',new RegExp(quem.fer+' \\(Padaria\\), 10/01(?! e)').test(r.t));
T('a escala abre como foi guardada, sem mudança',r.igual);
T('o botão "Puxar quem falta" oferece a pessoa nova',await A.evaluate(()=>quemFaltaNoCiclo().some(p=>p.nome==='Nova Pessoa')));
/* sequência que terminou no ciclo anterior: folga no 1º dia do ciclo aberto */
const nan=await A.evaluate(()=>{const era=window.diasAntesDoCiclo,i=4,p=()=>sector().weeks[0].employees[i],dom=p().sundayWork;window.diasAntesDoCiclo=()=>7;
 const ve=(d)=>{p().sundayWork=d;render();return compliance().map(x=>x.text).concat(document.body.innerText.split('\n'))};
 const folgou=ve(false),seguiu=ve(true),nome=p().name;window.diasAntesDoCiclo=era;p().sundayWork=dom;render();
 return{ruim:folgou.filter(t=>/NaN/.test(t)),vale:seguiu.some(t=>t.startsWith(nome+': 8 dias seguidos')&&t.includes('semanas 1, contando o fim do ciclo anterior'))}});
T('sequência que acabou no ciclo anterior não vira erro "semanas NaN"',!nan.ruim.length,nan.ruim.join(' | ').slice(0,300));
T('sequência que continua no ciclo aberto segue avisada',nan.vale);
/* Completar: a semana travada não entra na lista das que serão substituídas */
const comp=async(tr)=>{await A.evaluate(tr=>{sector().weeks.forEach((w,wi)=>{delete w.travada;if(tr.includes(wi))w.travada={em:'x',foto:fotoSemana(w)}});state.selectedWeek=0;render();toastErroEm=0;completarSemanas()},tr);await A.waitForTimeout(150);const t=await balao()||await A.textContent('#toast');await fecha();return t};
let c=await comp([1]);T('Completar: só fala em substituir as semanas abertas',/substituir as semanas 3 e 4/.test(c)&&/A semana 2 está travada/.test(c),c.replace(/\n+/g,' ').slice(0,260));
c=await comp([1,2,3]);T('Completar: com todas travadas, avisa e não pergunta',/2, 3 e 4 estão travadas/.test(c),c);
c=await comp([]);T('Completar: sem semana travada, a pergunta é a de sempre',/substituir as semanas 2, 3 e 4/.test(c)&&!/travada/.test(c));
T('sem erro de script',!errs.length,errs.join('; '));
await b.close()})();
