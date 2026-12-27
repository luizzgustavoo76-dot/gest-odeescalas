/* build 331: os botões que puxam do ciclo anterior (turnos, rodízio, regras, quem falta) somem quando não há nada para mudar e voltam quando algo fica diferente */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-27T10:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const N=['Ana Lima','Bia Souza','Carla Dias','Dora Melo','Eva Reis','Fabi Cruz','Gina Paz','Hilda Rocha'];
const monta=(rod,pp)=>A.evaluate(([N,rod,pp])=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());state=newState();state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.roster={};
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(7);setShiftCount(2)}state.selectedWeek=0;
 const st=['caixa','caixa','caixa','caixa','fiscal','fiscal','recepcao'];st.forEach((p,i)=>{roster()[i].name=N[i];roster()[i].station=p});
 sector().rodizio=rod;sector().postShifts={caixa:[2,2],fiscal:[1,1],recepcao:[1,0]};if(pp)setPorPosto(true);
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station=st[i];e.offDays=[WD[i%5],WD[(i+2)%5]]}));render();avancaCiclo()},[N,rod,pp]);
const ve=()=>A.evaluate(()=>['continuaTurnos','continuaRodizio','copiaRegrasCiclo','puxaQuemFalta'].map(i=>document.getElementById(i)?1:0).join(''));
const muda=()=>A.evaluate(([n])=>{voltaCiclo('2026-12-06');state.selectedWeek=0;
 sector().weeks.forEach(w=>{w.autoAlmoco=false;w.shifts.forEach(s=>{const c=mins(s.start)<540;s.start=c?'07:45':'09:16';s.lunchStart=c?'11:30':'13:30'});normalizeWeek(w);w.sundayPostMin={caixa:3};});
 addEmployee('caixa',n,false);voltaCiclo('2027-01-03');render()},[N[7]]);
for(const pp of [false,true])for(const rod of ['semanal','quinzenal','mensal','nenhum']){const q=(pp?'por posto, ':'gerais, ')+rod+': ';
 await monta(rod,pp);const v0=await ve();T(q+'ciclo novo, igual ao anterior: nenhum botão',v0==='0000',v0);
 await muda();const v1=await ve();T(q+'mudou dezembro: os quatro aparecem',v1==='1111',v1);
 await A.evaluate(()=>{continuaTurnosDoCiclo()});await A.click('.cont-box [data-a="1"]');await A.waitForTimeout(200);const v2=await ve();T(q+'aplicou os turnos: turnos e rodízio somem, os outros ficam',v2==='0011',v2);
 await A.evaluate(()=>{const w=sector().weeks[2],a=w.employees[4].shift;w.employees[4].shift=w.employees[5].shift;w.employees[5].shift=a;render()});const v3=await ve();T(q+'só o rodízio diferente numa semana: voltam',v3==='1111',v3)}
/* regras, quem falta, travada, desfazer */
await monta('semanal',true);await muda();
const foto=()=>A.evaluate(()=>JSON.stringify([sector().weeks,state.roster]));
{const f=await foto();const same=await A.evaluate(()=>{const w=sector().weeks,e=w[0].employees[0];contCache={chave:'',muda:false};continuaTurnosBtn();return sector().weeks===w&&w[0].employees[0]===e});T('olhar se há diferença não mexe na escala',same&&f===await foto())}
await A.evaluate(()=>{copiaRegrasDoCiclo()});await A.click('.ask-box [data-a="1"]');await A.waitForTimeout(200);T('regras copiadas: só o das regras some',await ve()==='1101',await ve());
await A.evaluate(()=>{const s=sector();s.puxaIgnora=quemFaltaNoCiclo().map(p=>p.k);render()});T('só ignorados: vira um link discreto',await A.evaluate(()=>{const e=document.getElementById('puxaQuemFalta');return !!e&&e.className==='link-btn'&&/ignorados/.test(e.textContent)}));
await A.evaluate(()=>{delete sector().puxaIgnora;addEmployee('caixa','Hilda Rocha',false)});T('quem faltava entrou: o botão some',(await ve())[3]==='0',await ve());
await A.evaluate(()=>{const w=week();w.travada={em:'x',foto:fotoSemana(w)};render()});T('Semana 1 travada: o dos turnos não aparece',(await ve()).startsWith('00'),await ve());
await A.evaluate(()=>{delete week().travada;render()});T('destravou: volta',(await ve()).startsWith('11'),await ve());
/* não pesa */
const ms=await A.evaluate(()=>{const m=(f,n)=>{const t=performance.now();for(let i=0;i<n;i++)f();return (performance.now()-t)/n};return {semCache:+m(()=>{contCache={chave:'',muda:false};continuaTurnosBtn()},10).toFixed(2),comCache:+m(continuaTurnosBtn,20).toFixed(2),render:+m(render,5).toFixed(2)}});
T('a conta não pesa no desenho da tela',ms.comCache<ms.render/3,JSON.stringify(ms));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
