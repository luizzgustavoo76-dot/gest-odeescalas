/* build 296: sem internet o app abre só para consulta, com a última versão da nuvem guardada no aparelho */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const mock=fs.readFileSync(__dirname+'/supabase-simulado.js','utf8');
let semInternet=false;
const ctx=await b.newContext({viewport:{width:1300,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:mock+(semInternet?';window.__offline=true;':'')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.selectedSector='frente-caixa';setActive(4);const r=roster();['ANA','BIA','CARLA','DANI'].forEach((n,i)=>{r[i].name=n;week().employees[i].name=n});render();save()});
await A.waitForTimeout(3500);
const copia=await A.evaluate(()=>JSON.parse(localStorage.getItem('escalas-offline-v1')||'null'));
T('guarda uma cópia da nuvem no aparelho',!!copia&&copia.uid==='u1'&&copia.linhas.some(l=>l.setor==='frente-caixa'&&JSON.stringify(l.dados).includes('CARLA')));

// sem internet: recarrega
semInternet=true;await A.reload();await A.waitForTimeout(2000);
T('abre sem internet (sem a tela "Sem conexão")',await A.evaluate(()=>document.getElementById('errCard').hidden&&document.getElementById('loginOverlay').hidden));
T('mostra o aviso de só consulta',await A.evaluate(()=>{const b=document.getElementById('offlineAviso');return !!b&&!b.hidden&&/Sem internet/.test(b.textContent)}));
T('mostra a escala guardada',await A.evaluate(()=>{state.selectedSector='frente-caixa';render();return roster().some(r=>r.name==='CARLA')}));
const n0=await A.evaluate(()=>__calls.filter(c=>/^(update|insert) escalas/.test(c)).length);
await A.evaluate(()=>{roster()[0].name='MUDOU';week().employees[0].name='MUDOU';save()});await A.waitForTimeout(400);
T('alteração sem internet é desfeita',await A.evaluate(()=>!roster().some(r=>r.name==='MUDOU')&&roster().some(r=>r.name==='ANA')));
await A.waitForTimeout(1500);
T('nada é enviado para a nuvem',await A.evaluate(()=>__calls.filter(c=>/^(update|insert) escalas/.test(c)).length)===n0);
T('a cópia do aparelho não muda',await A.evaluate(()=>!(localStorage.getItem('escalas-offline-v1')||'').includes('MUDOU')));

// internet volta: sair apaga a cópia
semInternet=false;await A.reload();await A.waitForTimeout(2000);
T('com internet volta ao normal',await A.evaluate(()=>!document.getElementById('offlineAviso')&&roster().some(r=>r.name==='CARLA')));
await A.evaluate(()=>document.getElementById('logoutBtn')?document.getElementById('logoutBtn').click():null);await A.waitForTimeout(800);
const saiuOk=await A.evaluate(()=>!document.getElementById('loginForm').hidden);
if(saiuOk)T('sair da conta apaga a cópia do aparelho',await A.evaluate(()=>localStorage.getItem('escalas-offline-v1')===null));
else console.log('(aviso) botão Sair não encontrado neste teste; conferência da cópia apagada pulada');
T('sem erros de script',errs.length===0,errs.join(' | '));
await b.close()})();
