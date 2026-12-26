/* build 325: com o ciclo de janeiro aberto, quem só está na escala de hoje não pode aparecer duas vezes na conferência */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-26T15:08:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* ciclo de 03/01 aberto só com Ana e Bruno; Guto e Andreia só estão no ciclo guardado de 06/12, o de hoje */
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='horti-fruit';const N=['Ana Ribeiro','Bruno Costa','Guto Moraes Lima','Andreia Garcia'];
 state.baseMonday='2026-12-06';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(4)}N.forEach((n,i)=>roster()[i].name=n);
 sector().weeks.forEach(w=>{w.employees.forEach((e,i)=>{e.name=N[i];e.offDays=['quarta'];e.sundayWork=false;e.shift=0});Object.assign(w.shifts[0],{start:'09:06',lunchStart:'13:00',lunchEnd:'15:00',end:'19:30'})});
 sector().ciclos=[{inicio:'2026-12-06',semanas:JSON.parse(JSON.stringify(sector().weeks))}];
 state.baseMonday='2027-01-03';sector().weeks.forEach(w=>{w.employees.length=2;w.activeCount=2});state.roster['horti-fruit'].length=2;state.selectedWeek=0;render()});
const pad=(s,n)=>String(s).padEnd(n,' '),P=i=>String(i).padStart(12,'0');
const arquivo=(nome,dias)=>{let nsr=0;const L=[pad(('000000000'+'1'+'1'+pad('12345678000199',14)+pad('',12)).padEnd(37)+pad('MERCADO TESTE LTDA',150),220)+'261220261452'];
 ['ANA RIBEIRO','BRUNO COSTA','GUTO MORAES LIMA','ANDREIA GARCIA RODRIGUES','VISITANTE DE FORA'].forEach((n,i)=>{nsr++;L.push(String(nsr).padStart(9,'0')+'5'+'26122026'+'0800'+'I'+P(i+1)+pad(n,52))});
 dias.forEach(([d,i,hs])=>hs.forEach(h=>{nsr++;L.push(String(nsr).padStart(9,'0')+'3'+d+'122026'+h+P(i))}));fs.writeFileSync(nome,L.join('\r\n')+'\r\n')};
const cheio=['0906','1300','1500','1930'],antes=['21','22','24'].flatMap(d=>[1,2,3,4,5].map(i=>[d,i,cheio]));
arquivo('/tmp/afd-325.txt',[...antes,['26',1,['0906','1300']],['26',2,['0906']],['26',3,['0907','1344']],['26',4,['0906','1300']],['26',5,['0910']]]);
const linhas=()=>A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('tr[data-ptnome]')].map(x=>x.dataset.ptnome));
const alertas=()=>A.evaluate(()=>[...pontoPagina.shadowRoot.querySelectorAll('#ptAlertas .pp-i')].map(x=>x.textContent.replace(/\s+/g,' ')));
const guto=l=>l.filter(x=>/guto/i.test(x)).length;
const escala=()=>A.evaluate(()=>JSON.stringify([state.sectors['horti-fruit'].weeks,state.sectors['horti-fruit'].ciclos,state.roster,state.baseMonday]));const e0=await escala();
/* 1) como ficou guardado antes do conserto: a leitura da manhã no nome dela e a da tarde em "fora da escala" */
await A.evaluate(()=>{const s=state.sectors['horti-fruit'],k0=afdConferir.setoresConta()[0],ch=[546,780,900,1170];
 s.ponto={'2026-12-26':{'Guto Moraes Lima':[547],'Ana Ribeiro':[546],'Andreia Garcia':[546]}};['21','22','24'].forEach(d=>s.ponto['2026-12-'+d]={'Guto Moraes Lima':ch,'Andreia Garcia':ch.map((x,i)=>x+i+ +d%3),'Ana Ribeiro':ch});
 s.pontoInfo={lido:'2026-12-26T18:08:00Z',gerado:{dia:'2026-12-26',min:892},empresa:'MERCADO TESTE LTDA',arquivo:'x.txt'};
 const F=state.sectors[k0].pontoFora={nomes:{'000000000003':'GUTO MORAES LIMA','000000000004':'ANDREIA GARCIA RODRIGUES','000000000005':'VISITANTE DE FORA'},ponto:{'2026-12-26':{'000000000003':[547,824],'000000000004':[546,780],'000000000005':[550]}}};
 ['21','22','24'].forEach(d=>F.ponto['2026-12-'+d]={'000000000003':ch,'000000000004':ch.map((x,i)=>x+i+ +d%3)})});
await A.click('#pontoBtn');await A.waitForTimeout(500);let l=await linhas(),a=await alertas();
T('já guardado em dobro: Guto aparece uma vez só',guto(l)===1,l.join(', '));
T('nome diferente no relógio, mesmas batidas: Andreia uma vez só',l.filter(x=>/andreia/i.test(x)).length===1);
T('as batidas se somam e o alerta falso de 6h some',!a.some(x=>/Guto.*6h/.test(x)),a.join(' | '));
T('quem é mesmo de fora continua aparecendo',l.some(x=>/visitante/i.test(x)));
const g=()=>A.evaluate(()=>({h:state.sectors['horti-fruit'].ponto['2026-12-26'],f:state.sectors[afdConferir.setoresConta()[0]].pontoFora}));
let s=await g();T('guardado certo: tudo no nome dela, só o visitante de fora',s.h['Guto Moraes Lima'].join()==='547,824'&&Object.keys(s.f.nomes).join()==='000000000005',JSON.stringify(s));
await A.click('#ptVolta');
/* 2) conta limpa, abrindo o arquivo com o ciclo de janeiro na tela */
await A.evaluate(()=>{Object.values(state.sectors).forEach(s=>{delete s.ponto;delete s.pontoFora;delete s.pontoInfo;delete s.confDia})});
await A.click('#pontoBtn');await A.setInputFiles('#afdFile','/tmp/afd-325.txt');await A.waitForTimeout(1200);l=await linhas();a=await alertas();
T('arquivo aberto com o ciclo de janeiro: Guto uma vez, sem alerta de 6h',guto(l)===1&&!a.some(x=>/Guto.*6h/.test(x)),l.join(', '));
T('pela escala de hoje, não a de janeiro',await A.evaluate(()=>{const X=pontoPainel.estado._ptCache.A;return X.esc['horti-fruit|Guto Moraes Lima']?.['2026-12-26']?.entrada===546}));
await A.click('#ptVolta');
/* 3) volta para o ciclo de hoje e abre de novo */
await A.evaluate(()=>{const s=state.sectors['horti-fruit'];window.__w=s.weeks;s.weeks=JSON.parse(JSON.stringify(s.ciclos[0].semanas));state.baseMonday='2026-12-06'});
await A.click('#pontoBtn');await A.waitForTimeout(400);l=await linhas();T('voltando ao ciclo de hoje continua uma vez só',guto(l)===1&&(await g()).h['Guto Moraes Lima'].join()==='547,824');await A.click('#ptVolta');
await A.evaluate(()=>{state.sectors['horti-fruit'].weeks=window.__w;state.baseMonday='2027-01-03'});
T('a escala não mudou em nada',await escala()===e0);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
