/* aba Regras em linhas: tudo recolhido com o valor atual, dois grupos, explicações no "?", avisos em vermelho sempre à vista, botões de copiar juntos */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
for(const [q,viewport] of [['pc',{width:1366,height:900}],['celular',{width:390,height:844}]]){
const A=await (await b.newContext({viewport,timezoneId:'America/Sao_Paulo'})).newPage();await A.clock.setFixedTime(new Date('2026-12-27T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(8)}state.selectedWeek=1;
 const st=['caixa','caixa','caixa','caixa','fiscal','fiscal','recepcao','recepcao'];
 sector().weeks.forEach(w=>w.employees.forEach((e,i)=>{e.station=st[i];roster()[i].station=st[i];e.sundayWork=i<2;e.offDays=[WD[i%5]]}));render()});
const t=(n,ok,x)=>T(q+': '+n,ok,x),escala=()=>A.evaluate(()=>JSON.stringify([sector().weeks,state.settings])),antes=await escala();
const linha=k=>A.locator('[data-posto-ab="'+k+'"]'),val=id=>A.locator('.regra[data-regra="'+id+'"] .regra-val').innerText();
if(q==='celular')await A.click('#toggleSettings'); /* no celular a Configuração começa fechada */
await A.click('.tab[data-tab="rules"]');await A.waitForTimeout(200);
t('começa tudo recolhido',await A.evaluate(()=>[...document.querySelectorAll('[data-panel=rules] .regra-corpo')].every(x=>!x.offsetParent)));
t('linha do posto mostra o mínimo e o dia a evitar',/mínimo no domingo 2 · evitar folga sáb/.test(await linha('caixa').innerText()),await linha('caixa').innerText());
t('aviso em vermelho aparece com a linha fechada',await linha('fiscal').locator('.regra-alerta').first().isVisible());
t('valores atuais nas linhas',/até 5 dias/.test(await val('seguidos'))&&/às 19:30/.test(await val('func'))&&/almoço 4/.test(await val('periodos'))&&/01\/01 Ano-Novo, loja fechada/.test(await val('feriados')),await val('feriados'));
t('grupos',await A.evaluate(()=>[...document.querySelectorAll('.regras-titulo')].map(x=>x.textContent).join('|'))==='Só da Semana 2|Vale sempre');
t('botões de copiar todos no mesmo quadro',await A.evaluate(()=>['[data-replicate=postos]','#applyPdvPlan','#applyPdvPlanSeg'].every(s=>document.querySelector('#copiaRegras '+s))&&document.querySelectorAll('[data-panel=rules] .rep-par:not(#copiaRegras .rep-par)').length===0));
await linha('caixa').click();t('tocar abre o posto',await A.isVisible('[data-spm-in="caixa"]'));
await linha('fiscal').focus();await A.keyboard.press('Enter');t('Enter também abre',await A.isVisible('[data-spm-in="fiscal"]'));
await A.click('.regra[data-regra=seguidos] .regra-head');
await A.click('.postos-lista .ajuda-btn');t('"?" mostra a explicação dos postos',await A.isVisible('.postos-lista p.helper:not(.fica)'));
t('abrir e ler não muda nada',await escala()===antes);
await A.click('[data-spm="caixa"][data-d="1"]');await A.waitForTimeout(100);
t('mudar atualiza a linha e continua aberto',/mínimo no domingo 3/.test(await linha('caixa').innerText())&&await A.isVisible('[data-spm-in="caixa"]')&&await A.isVisible('.postos-lista p.helper:not(.fica)')&&await A.isVisible('[data-max-seg="6"]'));
await linha('caixa').click();t('tocar de novo fecha',!(await A.isVisible('[data-spm-in="caixa"]')));
await A.evaluate(()=>{const w=week();w.travada={em:'x',foto:fotoSemana(w)};render()});t('semana travada: sem botões de aplicar PDV',!(await A.$('#applyPdvPlan'))&&/PDVs não mudam/.test(await A.textContent('#pdvPlanPanel')));
await A.evaluate(()=>{delete week().travada;state.selectedSector='padaria';render()});
t('outro setor: linhas de PDV e períodos críticos somem',await A.evaluate(()=>['pdvTurno','periodos','pdvUso','pdvDom'].every(id=>!document.querySelector('[data-regra='+id+']').offsetParent)));
t('sem rolar para o lado',await A.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
t('sem erros de página',!errs.length,errs.join(' | '))}
await b.close()})();
