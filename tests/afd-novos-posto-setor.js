const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
A.on('dialog',d=>d.accept('Crediarista'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const info=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';setActive(3);['Ana Um','Bia Dois','Cris Tres'].forEach((x,i)=>roster()[i].name=x);render();return {seg:iso(date('segunda',0)),antesAc:state.sectors['acougue-frios'].weeks[0].employees.length}});
const pad=(s,n)=>String(s).padEnd(n,' ');let nsr=0;const L=[];const fmt=i=>{const [y,m,d]=i.split('-');return {y,m,d}};
const emp=(pis,nome)=>{const {y,m,d}=fmt(info.seg);nsr++;L.push(String(nsr).padStart(9,'0')+'5'+d+m+y+'0800'+'I'+pis+pad(nome,52))};
const bat=(pis,hhmm)=>{const {y,m,d}=fmt(info.seg);nsr++;L.push(String(nsr).padStart(9,'0')+'3'+d+m+y+hhmm+pis)};
const P={a:'000000000001',b:'000000000002',c:'000000000003',cred:'000000000004',nova:'000000000005',acg:'000000000006'};
emp(P.a,'ANA UM');emp(P.b,'BIA DOIS');emp(P.c,'CRIS TRES');emp(P.cred,'CREDI ARISTA');emp(P.nova,'NOVA SEM POSTO');emp(P.acg,'JOAO DO ACOUGUE');
Object.values(P).forEach(p=>['0700','1200','1400','1700'].forEach(h=>bat(p,h)));
fs.writeFileSync('/tmp/afd-novos.txt',L.join('\r\n')+'\r\n');
await A.setInputFiles('#xlsxFile','/tmp/afd-novos.txt');await A.waitForSelector('#nmOk');
const k=(n)=>n.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const def=await A.evaluate(()=>[...document.querySelectorAll('[data-nm-post]')].map(s=>s.value));
T('posto começa em "Não definido" (não em Operadora Caixa)',def.length>0&&def.every(v=>v==='__indef'),def.join(','));
T('tem opção "+ Criar posto…"',await A.evaluate(()=>[...document.querySelector('[data-nm-post]').options].some(o=>o.value==='__novo')));
// crediarista: criar posto
await A.check('[data-nm-add="CREDI ARISTA"]');await A.selectOption('[data-nm-post="CREDI ARISTA"]','__novo');await A.waitForTimeout(200);
T('mostra "Novo posto: Crediarista"',await A.evaluate(()=>document.querySelector('[data-nm-post="CREDI ARISTA"]').selectedOptions[0].textContent==='Novo posto: Crediarista'));
// sem posto: fica Não definido
await A.check('[data-nm-add="NOVA SEM POSTO"]');
// do açougue: troca o setor
await A.selectOption('[data-nm-setor="JOAO DO ACOUGUE"]','acougue-frios');await A.waitForTimeout(150);await A.check('[data-nm-add="JOAO DO ACOUGUE"]');
await A.click('#nmOk');await A.waitForTimeout(600);
const r=await A.evaluate(()=>{const ro=roster(),fc=ro.map(x=>[x.name,POST_NAMES[x.station]||x.station]);const ac=state.roster['acougue-frios'].map(x=>x.name);return {fc,ac,nAc:state.sectors['acougue-frios'].weeks[0].employees.length}});
const pos=(n)=>(r.fc.find(x=>x[0]===n)||[])[1];
T('crediarista entrou no posto novo "Crediarista"',pos('Credi Arista')==='Crediarista',JSON.stringify(r.fc.slice(0,8)));
T('sem posto entrou como "Não definido"',pos('Nova Sem Posto')==='Não definido',pos('Nova Sem Posto'));
T('quem é do açougue foi para o Açougue e Frios (não para a Frente de Caixa)',r.ac.includes('Joao do Acougue')&&!r.fc.some(x=>x[0]==='Joao do Acougue')&&r.nAc===info.antesAc+1,JSON.stringify(r.ac.slice(-3)));
T('lista de erros avisa quem está com posto "Não definido"',await A.evaluate(()=>issues().some(t=>/Nova Sem Posto está com posto "Não definido"/.test(t))));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
