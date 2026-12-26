/* build 322: o app liga a pessoa do relógio pelo código (PIS/CPF embaralhado pelo banco), guarda o código na ficha
   e nunca salva o número de verdade. Sem resposta do banco, usa o nome do relógio no lugar do número. */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));A.on('console',async m=>{for(const a of m.args()){try{console.log('CONSOLE',await a.evaluate(v=>v&&v.stack?v.stack:String(v)))}catch(e){}}});await A.addInitScript(()=>{const t=window.toast;Object.defineProperty(window,'__x',{value:1});window.addEventListener('error',e=>console.log(e.error&&e.error.stack))});
await A.clock.setFixedTime(new Date('2026-12-24T17:20:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* o banco simulado: código = "cfff" + número de trás para frente (no banco de verdade é HMAC com a chave do cofre) */
await A.evaluate(()=>{window.__rpc=window.__rpc||{};window.__rpc.codigos_ponto=a=>({data:(a.p_pis||[]).map(p=>({pis:p,codigo:'cfff'+p.split('').reverse().join('').slice(0,11)})),error:null})});
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';
 const N=['Ana Ribeiro','Bruno Costa','Thaynara Maciel'];
 state.selectedSector='loja-deposito';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(3)}
 N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['sábado'];e.sundayWork=false;e.shift=0});
  Object.assign(w.shifts[0],{start:'07:00',lunchStart:'12:00',lunchEnd:'14:00',end:'17:24'})});
 state.selectedWeek=2;render()});
const pad=(s,n)=>String(s).padEnd(n,' '),P=i=>String(i).padStart(12,'0');
const arq=(nome,cad,bats)=>{let n=0;const L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'241220261703'];
 cad.forEach(([p,x])=>L.push(String(++n).padStart(9,'0')+'5'+'22122026'+'0800'+'I'+P(p)+pad(x,52)));
 bats.forEach(([d,p,hs])=>hs.forEach(h=>L.push(String(++n).padStart(9,'0')+'3'+d+h+P(p))));fs.writeFileSync(nome,L.join('\r\n')+'\r\n')};
const dia=['0700','1200','1400'];
const cad=[[11,'ANA RIBEIRO'],[12,'BRUNO COSTA'],[13,'TAYNARA DA SILVA FRANA MACIEL'],[17,'RITA MELO']];
const bats=[11,12,13,17].flatMap(p=>[['23122026',p,[...dia,'1724']],['24122026',p,dia]]);
arq('/tmp/afd-322.txt',cad,bats);
const COD=p=>'cfff'+P(p).split('').reverse().join('').slice(0,11);
const tudo=()=>A.evaluate(()=>JSON.stringify([state.sectors,state.roster]));
const semNumero=j=>[11,12,13,17].every(p=>!j.includes(P(p)));
const semanas=()=>A.evaluate(()=>JSON.stringify(Object.fromEntries(Object.entries(state.sectors).map(([k,s])=>[k,s.weeks.map(w=>w.employees.map(e=>[e.shift,e.offDays,e.sundayWork,e.station]))]))));
const w0=await semanas();
const est=()=>A.evaluate(()=>{const S=pontoPainel.estado,X=S._ptCache.A,R=pontoPainel.conferirDia(X,S.ptDia,1040,false);return {falta:R.faltou.map(x=>x.n),pes:R.pessoas.map(p=>p.n)}});
await A.click('#pontoBtn');
await A.setInputFiles('#afdFile','/tmp/afd-322.txt');await A.waitForTimeout(3000);console.log('DEBUG toast:',await A.evaluate(()=>document.getElementById('toast').textContent),'errs:',errs.join(' | '),'calls:',await A.evaluate(()=>JSON.stringify((window.__calls||[]).filter(c=>/rpc/.test(c)).slice(-5))));await A.waitForSelector('#mesmaPessoa');
const q=await A.innerText('#mesmaPessoa');
T('pergunta uma vez quando o nome do relógio é diferente (Thaynara)',/TAYNARA DA SILVA FRANA MACIEL/.test(q)&&/Thaynara Maciel/.test(q),q.replace(/\n+/g,' | '));
await A.click('#mesmaPessoa [data-e="sim"]');await A.waitForTimeout(600);
const fichas=await A.evaluate(()=>roster().slice(0,3).map(r=>r.afdCod||[]));
T('nome igual: a ficha guarda o código (Ana)',fichas[0].includes(COD(11)),JSON.stringify(fichas[0]));
T('confirmado pelo gerente: a ficha guarda o código (Thaynara)',fichas[2].includes(COD(13)),JSON.stringify(fichas[2]));
let j=await tudo();
T('nenhum PIS/CPF fica salvo',semNumero(j));
const fora=await A.evaluate(()=>state.sectors[Object.keys(SECTORS)[0]].pontoFora||{});
T('quem é de fora da escala fica pelo código',Object.keys(fora.nomes||{}).length===1&&Object.keys(fora.nomes)[0]===COD(17)&&fora.nomes[COD(17)]==='RITA MELO',JSON.stringify(fora.nomes));
/* o nome na escala muda para um bem diferente: o código continua ligando, sem pergunta */
await A.click('#ptVolta');
await A.evaluate(()=>{roster()[2].name='Tai Macedo';sector().weeks.forEach(w=>w.employees[2].name='Tai Macedo');render()});
await A.click('#pontoBtn');
await A.setInputFiles('#afdFile','/tmp/afd-322.txt');await A.waitForTimeout(900);
T('nome diferente na escala: não pergunta de novo',await A.locator('#mesmaPessoa').count()===0);
let e=await est();
T('nome diferente na escala: reconhecida pelo código',e.pes.includes('Tai Macedo')&&!e.falta.includes('Tai Macedo'),JSON.stringify(e));
/* banco fora do ar: liga pelo nome e mesmo assim não guarda o número */
await A.click('#ptVolta');
await A.evaluate(()=>{delete window.__rpc.codigos_ponto;delete state.sectors[Object.keys(SECTORS)[0]].pontoFora});
await A.click('#pontoBtn');
await A.setInputFiles('#afdFile','/tmp/afd-322.txt');await A.waitForTimeout(900);
j=await tudo();
T('sem resposta do banco: nenhum PIS/CPF fica salvo',semNumero(j));
const f2=await A.evaluate(()=>(state.sectors[Object.keys(SECTORS)[0]].pontoFora||{}).nomes||{});
T('sem resposta do banco: quem é de fora fica pelo nome',Object.values(f2).includes('RITA MELO')&&Object.keys(f2).every(k=>/^N:/.test(k)),JSON.stringify(f2));
/* guardado com o número numa versão antiga: passa para o código ao abrir o arquivo */
await A.click('#ptVolta');
await A.evaluate(c=>{window.__rpc.codigos_ponto=a=>({data:(a.p_pis||[]).map(p=>({pis:p,codigo:'cfff'+p.split('').reverse().join('').slice(0,11)})),error:null});
 const f0=state.sectors[Object.keys(SECTORS)[0]];f0.pontoFora={nomes:{'000000000017':'RITA MELO'},ponto:{'2026-12-22':{'000000000017':[420,720]}},pontoJust:{'2026-12-22':{'000000000017':{tipo:'atestado'}}}}},null);
await A.click('#pontoBtn');
await A.setInputFiles('#afdFile','/tmp/afd-322.txt');await A.waitForTimeout(900);
j=await tudo();
const f3=await A.evaluate(()=>state.sectors[Object.keys(SECTORS)[0]].pontoFora||{});
T('versão antiga com número: troca pelo código e não perde a correção',semNumero(j)&&f3.pontoJust&&f3.pontoJust['2026-12-22']&&f3.pontoJust['2026-12-22'][COD(17)]&&f3.pontoJust['2026-12-22'][COD(17)].tipo==='atestado',JSON.stringify(f3.pontoJust));
T('não muda turno, folga, domingo nem posto de ninguém',w0===await semanas().then(x=>x.replace(/Tai Macedo/g,'Thaynara Maciel')));
T('sem erros na página',!errs.length,errs.join(' | '));
await b.close();})();
