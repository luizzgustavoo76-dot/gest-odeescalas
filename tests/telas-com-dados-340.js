/* build 340: telas com dados — Painel ADM alinhado e inteiro no celular, folha do dia com colunas na mesma linha,
   legenda do feriado na impressão da semana */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const errs=[];
const abre=async(w,h)=>{const p=await (await b.newContext({viewport:{width:w,height:h},locale:'pt-BR',timezoneId:'America/Sao_Paulo'})).newPage();p.on('pageerror',e=>errs.push(e.message));
await p.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await p.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await p.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await p.goto(BASE+'/index.html');await p.fill('#loginEmail','a@a');await p.fill('#loginPass','ok');await p.click('#loginBtn');await p.waitForTimeout(1800);
await p.evaluate(()=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());const h=document.getElementById('hojeOv');if(h)h.remove()});return p};
const adm=async(p,a)=>{await p.click(`.adm-abas [data-aba=${a}]`);await p.waitForTimeout(400)};
/* celular */
const C=await abre(390,844);await C.evaluate(()=>document.getElementById('adminBtn').click());await C.waitForTimeout(400);
for(const a of ['resumo','atividade','historico']){await adm(C,a);await C.waitForSelector('.adm-matriz');const m=await C.evaluate(()=>{const x=document.querySelector('.adm-matriz');return [x.clientWidth,x.scrollWidth]});T('celular: a tabela da aba '+a+' cabe na tela',m[1]<=m[0]+1,m.join('/'))}
T('celular: o botão Restaurar aparece inteiro',await C.evaluate(()=>{const r=document.querySelector('.adm-matriz button[data-h]').getBoundingClientRect();return r.width>40&&r.right<=innerWidth}));
/* computador */
const P=await abre(1366,900);await P.evaluate(()=>document.getElementById('adminBtn').click());await P.waitForTimeout(400);
await adm(P,'resumo');await P.waitForSelector('.adm-matriz table');
const al=await P.evaluate(()=>{const t=document.querySelector('.adm-matriz table');return [...t.querySelectorAll('tbody tr:first-child td')].map(d=>getComputedStyle(d).textAlign)});
T('Painel ADM: conteúdo alinhado com o título da coluna',al.every(x=>x==='left'||x==='start'),al.join());
await P.evaluate(()=>document.getElementById('adminOverlay').remove());
await P.evaluate(()=>{state.baseMonday='2026-12-06';state.selectedSector='loja-deposito';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 const N=['Bruno Costa','Carlos Henrique de Almeida','Diego Alves','Eduardo Prado','Igor','João Vitor'];sector().weeks.forEach(w=>w.employees.forEach((e,j)=>{e.name=N[j];e.shift=j%w.shifts.length;e.offDays=[];e.sundayWork=j%2===0}));state.selectedWeek=1;render()});
const D=await P.context().newPage();
await D.setContent(await P.evaluate(()=>`<style>${FOLHA_DIA_CSS}</style><div style="width:186mm">${folhaDiaHtml('quarta','')}</div>`));
const xs=await D.evaluate(()=>[...document.querySelectorAll('table.dia-t')].map(t=>[...t.querySelectorAll('th')].map(h=>Math.round(h.getBoundingClientRect().left)).join()));
T('folha do dia: colunas dos turnos na mesma linha',xs.length>1&&new Set(xs).size===1,xs.join(' | '));
const leg=async(tipo)=>P.evaluate(async t=>{state.settings.feriados={'2026-12-19':t};render();return (await buildPrintHtml(false)).match(/pc fer"><\/i>([^<]*)/)[1]},tipo);
T('impressão: feriado com a loja aberta não diz "loja fechada"',await leg({tipo:'especial',abre:'08:00',fecha:'18:00'})==='Feriado · loja aberta com escala própria');
T('impressão: feriado fechado continua "loja fechada"',await leg({tipo:'fechado'})==='Feriado · loja fechada');
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
