/* build 344: internet que cai não perde o que foi mudado; ao voltar, chega o que outra pessoa salvou; Sair salva antes; setor sem uso não vai para a folha de todos os setores */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'}]}));window.__user='u1';window.SEM_POPUP_RETORNO=1});
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
const entra=async()=>{await A.goto(BASE+'/index.html');await A.waitForTimeout(700);if(await A.isVisible('#loginEmail')){await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn')}await A.waitForTimeout(1500)};
await entra();
const nome=n=>A.evaluate(n=>{roster()[0].name=n;normalize();render();save()},n);
const nuvem=()=>A.evaluate(()=>{const l=__db.escalas.find(e=>e.setor===state.selectedSector);return l?l.dados._roster[0].name:null});
await nome('Ana Lima');await A.waitForTimeout(1300);
T('com internet salva normal',await nuvem()==='Ana Lima');
/* cai a internet */
await A.evaluate(()=>{window.__offline=true});await nome('Bia Souza');await A.waitForTimeout(1300);
T('sem internet: avisa e a mudança continua na tela',await A.evaluate(()=>{const x=document.getElementById('semRedeAviso');return !!x&&!x.hidden&&/não foi salvo/.test(x.textContent)&&roster()[0].name==='Bia Souza'}));
T('a tela não trava',await A.evaluate(()=>!/Conexão perdida/.test(document.getElementById('errTitle').textContent)&&document.getElementById('errTitle').offsetParent===null));
await nome('Carla Reis');await A.waitForTimeout(1300);
T('dá para continuar mexendo sem internet',await A.evaluate(()=>roster()[0].name==='Carla Reis')&&await nuvem()==='Ana Lima');
/* sair sem internet pergunta */
await A.evaluate(()=>{document.getElementById('logoutBtn').click()});await A.waitForTimeout(400);
T('Sair sem internet pergunta antes de perder',await A.evaluate(()=>/perde essas alterações/.test((document.querySelector('.ask-overlay')||{}).textContent||'')));
await A.click('.ask-overlay [data-a="0"]');
await A.evaluate(()=>{window.__offline=false;window.dispatchEvent(new Event('online'))});await A.waitForTimeout(900);
T('a internet voltou: salva a última mudança e o aviso some',await nuvem()==='Carla Reis'&&await A.evaluate(()=>document.getElementById('semRedeAviso').hidden));
/* tenta sozinho, sem o evento do navegador */
await A.evaluate(()=>{window.__offline=true});await nome('Dani Melo');await A.waitForTimeout(1200);await A.evaluate(()=>{window.__offline=false});await A.waitForTimeout(3600);
T('tenta de novo sozinho',await nuvem()==='Dani Melo');
/* outra pessoa salvou enquanto este aparelho estava fora */
const sec=await A.evaluate(()=>{const l=__db.escalas.find(e=>e.setor===state.selectedSector);l.dados=JSON.parse(JSON.stringify(l.dados));l.dados._roster[0].name='Eva Rocha';l.dados.weeks.forEach(w=>w.employees[0].name='Eva Rocha');l.atualizado_em='v99999';window.dispatchEvent(new Event('online'));return l.setor});
await A.waitForTimeout(1700);
T('ao voltar a internet, chega o que outra pessoa salvou',await A.evaluate(()=>roster()[0].name)==='Eva Rocha',sec);
await nome('Fabi Nunes');await A.waitForTimeout(1300);
T('e continua salvando por cima da versão certa',await nuvem()==='Fabi Nunes');
/* folha de todos os setores */
await A.evaluate(()=>visaoGeral.imprimeTodos());await A.waitForTimeout(300);
T('setor sem ninguém cadastrado não vai para a folha',await A.evaluate(()=>/Fabi Nunes/.test(__ultimaImpressao)&&!/Colaboradora 1</.test(__ultimaImpressao)));
/* planilha com mais de 50 pessoas no setor */
await A.setInputFiles('#xlsxFile',{name:'muitos.csv',mimeType:'text/csv',buffer:Buffer.from('Nome;Setor;Posto\n'+Array.from({length:60},(_,i)=>'Pessoa '+String.fromCharCode(65+i%26)+String.fromCharCode(65+Math.floor(i/26))+'q Silva;Frente de Caixa;Fiscal').join('\n'))});await A.waitForTimeout(700);
const tx=await A.evaluate(()=>(document.querySelector('.ask-overlay')||{}).textContent||'');
T('planilha com gente demais: diz quem entra e quem não entra',/Entram 49 novas/.test(tx)&&/NÃO entram 11/.test(tx),tx.slice(0,160));
await A.click('.ask-overlay [data-a="1"]');await A.waitForTimeout(500);
T('e entra só o que cabe',await A.evaluate(()=>roster().filter(r=>r&&/^Pessoa/.test(r.name)).length===49&&week().employees.length===50));
await A.waitForTimeout(1300);
/* sair logo depois de mudar */
await A.evaluate(()=>window.addEventListener('pagehide',()=>__persist()));
await nome('Gabi Pires');await A.evaluate(()=>{document.getElementById('logoutBtn').click()});await A.waitForTimeout(1500);
T('Sair logo depois de mudar salva antes',await A.evaluate(()=>JSON.parse(sessionStorage.getItem('mdb')).escalas.some(e=>e.dados._roster&&e.dados._roster[0]&&e.dados._roster[0].name==='Gabi Pires')));
T('sem erro de script',!errs.length,errs.join('; '));
await b.close()})();
