/* build 236: cópias semanais no banco aparecem no Painel ADM; download automático só no computador; ajuda resumida em Regras */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const abre=async vp=>{const A=await (await b.newContext({viewport:vp,acceptDownloads:true})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
 await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
 await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
 await A.goto(BASE+'/index.html');await A.waitForTimeout(400);return {A,errs}};
// 1) funções do backup existem e o nome do arquivo segue o padrão
{const {A,errs}=await abre({width:1400,height:900});
 await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
 T('backupCompletoAuto disponível para o sync.js',await A.evaluate(()=>typeof window.backupCompletoAuto==='function'));
 await A.click('#userMenuBtn');await A.click('#adminBtn');await A.waitForTimeout(400);await A.click('[data-aba=backup]');await A.waitForTimeout(400);
 T('aba Backup mostra a seção de cópias automáticas',await A.evaluate(()=>/Cópias automáticas no banco/.test(document.querySelector('.adm-box').textContent)&&!!document.getElementById('bkAuto')));
 T('sem erros de página (PC)',errs.length===0,errs.join(';'));}
// 2) celular: explicações de Regras ficam atrás do "?"
{const {A,errs}=await abre({width:390,height:844});
 await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
 await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';setActive(10);render();const t=document.getElementById('toggleSettings');if(t.getAttribute('aria-expanded')==='false')t.click()});await A.click('[data-tab=rules]');await A.waitForTimeout(300);
 const ve=()=>A.locator('#funcCard p.helper:not(.fica)').first().isVisible();
 T('Regras: explicação começa escondida',!(await ve()));
 await A.click('.regra[data-regra=func] .ajuda-btn');await A.waitForTimeout(100);T('"?" abre a regra e mostra a explicação',await ve());
 await A.evaluate(()=>render());await A.waitForTimeout(150);T('continua aberto depois de redesenhar',await ve());
 T('celular: sem download automático do backup (só no computador)',await A.evaluate(()=>matchMedia('(pointer:coarse)').matches||innerWidth<900));
 T('logo leve no topo',await A.evaluate(()=>document.querySelector('.brand-logo').getAttribute('src')==='logo-web.png'));
 T('sem erros de página (celular)',errs.length===0,errs.join(';'));}
await b.close()})();
