/* build 317: a conferência reconhece quem entrou depois da Semana 1, pergunta "é a mesma pessoa?" só quando há dúvida
   e não cria pessoa nem posto */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},deviceScaleFactor:process.env.FOTO?2:1,timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-24T17:20:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* ciclo de 06/12: Semana 1 com 3 pessoas; Nina, Olga e Paula entraram na Semana 2; hoje (24/12) é a Semana 3. Semanas 1 a 3 travadas */
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';
 const N=['Ana Ribeiro','Bruno Costa','Carla Nunes','Nina Prado Alves','Olga Dias','Paula Regina Souza'];
 state.selectedSector='loja-deposito';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach((w,wi)=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
  Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'});if(!wi){w.employees.length=3;w.activeCount=3}});
 state.selectedWeek=2;render();sector().weeks.forEach((w,i)=>{if(i<3)w.travada=true});render()});
const n0=await A.evaluate(()=>sector().weeks.map(w=>w.employees.length).join());T('montagem: Semana 1 sem quem entrou depois',n0==='3,6,6,6',n0);
const pad=(s,n)=>String(s).padEnd(n,' '),P=i=>String(i).padStart(12,'0');
const arq=(nome,cad,bats)=>{let n=0;const L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'241220261703'];
 cad.forEach(([p,x])=>L.push(String(++n).padStart(9,'0')+'5'+'22122026'+'0800'+'I'+P(p)+pad(x,52)));
 bats.forEach(([d,p,hs])=>hs.forEach(h=>L.push(String(++n).padStart(9,'0')+'3'+d+h+P(p))));fs.writeFileSync(nome,L.join('\r\n')+'\r\n')};
const dia=['0700','1200','1400'];
/* Olga está no relógio como "OLGA DYAS FERREIRA" (dúvida); Rita não é da escala e não parece com ninguém; Paula está cadastrada sem batida */
const cad=[[1,'ANA RIBEIRO'],[2,'BRUNO COSTA'],[3,'CARLA NUNES'],[4,'NINA PRADO ALVES'],[5,'OLGA DIAS FERREIRA LIMA'],[6,'PAULA REGINA SOUZA'],[7,'RITA MELO'],[8,'OLGA DIAS MOTA']];
const bats=[1,2,3,4,5,7,8].flatMap(p=>[['23122026',p,[...dia,'1724']],['24122026',p,dia]]);
arq('/tmp/afd-317.txt',cad,bats);
const foto=()=>A.evaluate(()=>JSON.stringify([Object.fromEntries(Object.entries(state.sectors).map(([k,s])=>[k,s.weeks.map(w=>w.employees.map(e=>[e.shift,e.offDays,e.sundayWork,e.station]))])),state.settings.rules]));
const f0=await foto();
const est=()=>A.evaluate(()=>{const S=pontoPainel.estado,A=S._ptCache.A,R=pontoPainel.conferirDia(A,S.ptDia,1040,false);return {dia:S.ptDia,sem:A.semPar.map(e=>e.nome),falta:R.faltou.map(x=>x.n),pes:R.pessoas.map(p=>p.n),nomes:roster().slice(0,6).map(r=>r.name),fora:Object.values((state.sectors[Object.keys(SECTORS)[0]].pontoFora||{}).nomes||{})}});
await A.click('#pontoBtn');
await A.setInputFiles('#afdFile','/tmp/afd-317.txt');await A.waitForSelector('#mesmaPessoa');
T('avisa que o arquivo abriu',/Arquivo aberto ✔ Última batida em 24\/12 às 14:00, 7 pessoas nesse dia/.test(await A.evaluate(()=>document.getElementById('toast').textContent)));
let p=await A.innerText('#mesmaPessoa');
T('pergunta só da pessoa em dúvida (Olga)',/OLGA DIAS/.test(p)&&/Olga Dias/.test(p)&&!/Nina|Paula|Rita/i.test(p),p.replace(/\n+/g,' | '));
if(process.env.FOTO)await A.screenshot({path:process.env.FOTO+'-pergunta.png'});
await A.click('#mesmaPessoa [data-e="nao"]');await A.waitForTimeout(200);
const p2=await A.innerText('#mesmaPessoa');T('"não é" passa para o próximo nome parecido',p2!==p&&/OLGA DIAS/.test(p2),p2.replace(/\n+/g,' | '));
T('a pergunta não oferece mudar o nome na escala',await A.locator('#mesmaPessoa [data-e="corrige"]').count()===0);const w0=await A.evaluate(()=>JSON.stringify(sector().weeks));await A.click('#mesmaPessoa [data-e="sim"]');await A.waitForTimeout(500);
T('acabaram as dúvidas, acabaram as perguntas',await A.locator('#mesmaPessoa').count()===0);
let e=await est();
T('quem entrou depois da Semana 1 é reconhecido sozinho (Nina)',e.pes.some(n=>/^Nina/.test(n))&&!e.falta.some(n=>/^Nina/.test(n)),JSON.stringify(e));
T('semanas idênticas depois de abrir o arquivo e responder',w0===await A.evaluate(()=>JSON.stringify(sector().weeks)));
T('ponto ligado sem mudar o nome da escala (Olga)',e.nomes[4]==='Olga Dias'&&e.pes.includes(e.nomes[4])&&!e.falta.includes(e.nomes[4]),e.nomes[4]);
T('ninguém aparece duas vezes',new Set(e.pes).size===e.pes.length&&e.pes.length===7,e.pes.join());
T('cadastrada no relógio sem batida não pede para ligar (Paula)',e.sem.length===0&&await A.locator('#ptNomes').count()===0,e.sem.join());
T('não muda turno, folga, domingo, posto nem cria pessoa',f0===await foto());
/* abrir o mesmo arquivo de novo: aceita, avisa e não repete pergunta já respondida */
await A.evaluate(()=>{document.getElementById('toast').textContent=''});
await A.setInputFiles('#afdFile','/tmp/afd-317.txt');await A.waitForTimeout(700);
T('mesmo arquivo de novo: avisa e não pergunta outra vez',/Arquivo aberto/.test(await A.evaluate(()=>document.getElementById('toast').textContent))&&await A.locator('#mesmaPessoa').count()===0);
/* dia escolhido: vale a equipe daquele dia (na Semana 1 Nina ainda não estava) */
const eq=await A.evaluate(()=>['2026-12-08','2026-12-24'].map(d=>afdConferir.escalaDoDia(d).filter(x=>x.k==='loja-deposito').length).join());T('vale a equipe do dia escolhido',eq==='3,6',eq);
/* conta que já guardou o ponto com o defeito: acerta ao abrir, sem o arquivo, e leva as correções junto */
await A.click('#ptVolta');
await A.evaluate(()=>{const s=sector(),f0=state.sectors[Object.keys(SECTORS)[0]],n='Nina Prado Alves',f=f0.pontoFora=f0.pontoFora||{nomes:{},ponto:{}};f.nomes['000000000004']='NINA PRADO ALVES';
 for(const d in s.ponto)if(s.ponto[d][n]){(f.ponto[d]=f.ponto[d]||{})['000000000004']=s.ponto[d][n];delete s.ponto[d][n]}
 f.pontoJust={'2026-12-23':{'000000000004':{tipo:'atestado'}}}});
await A.click('#pontoBtn');await A.waitForTimeout(400);e=await est();
T('ponto guardado com o defeito se acerta ao abrir',e.pes.includes('Nina Prado Alves')&&!e.falta.includes('Nina Prado Alves')&&!e.fora.includes('NINA PRADO ALVES')&&!e.sem.length,JSON.stringify(e));
T('a justificativa lançada vai junto',await A.evaluate(()=>(((sector().pontoJust||{})['2026-12-23']||{})['Nina Prado Alves']||{}).tipo==='atestado'));
/* ligar à mão: a janela não oferece adicionar gente (era o que criava pessoa e posto repetidos) */
await A.evaluate(()=>{roster()[2].name='Zilda Nova';sector().weeks.forEach(w=>w.employees[2].name='Zilda Nova');pontoPainel.abre()});await A.waitForTimeout(200);
await A.click('#ptNomes');await A.waitForSelector('#afdNomesOv');
T('ligar à mão não oferece adicionar pessoa',!await A.isVisible('#nmBusca')&&!await A.isVisible('#nmSobras'));
await A.fill('[data-nm-par="2"]','Carla Nunes');await A.click('#nmOk');await A.waitForTimeout(500);e=await est();
T('ligar à mão funciona e sai da lista',!e.sem.length&&e.pes.includes('Zilda Nova'),JSON.stringify(e));
T('no fim, escala igual',f0===await foto());
/* trava: mesmo que algo tente mudar a escala ao guardar o ponto, ela volta */
T('guardar o ponto não consegue mudar a escala',await A.evaluate(()=>{const o=window.save,a=JSON.stringify(sector().weeks),r=roster()[0].name;window.save=()=>{sector().weeks[3].employees[0].offDays=['terça'];roster()[0].name='Outra'};
 try{const f={names:{'1':'ANA RIBEIRO'},punches:{'2026-12-24':{'1':[420]}},dias:['2026-12-24'],lido:new Date().toISOString()};afdRelatorio.guardaConferencia(f)}finally{window.save=o}
 return JSON.stringify(sector().weeks)===a&&roster()[0].name===r}));
T('sem erros de página',!errs.length,errs.join('; '));
await b.close()})();
