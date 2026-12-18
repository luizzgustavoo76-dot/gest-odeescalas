/* build 292: link da escala para a equipe (página só de leitura) */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1300,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-15T10:30:00-03:00'));
const rot=async p=>{await p.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await p.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}))};await rot(A);
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1800);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-13';state.selectedSector='frente-caixa';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(4)}
 const R=['Ana Lima','Bia Souza','Carla Reis','Dani Melo'];sector().weeks.forEach(w=>w.employees.forEach((e,k)=>{e.name=R[k];roster()[k].name=R[k]}));sector().weeks[0].employees[0].offDays=['terça'];
 roster()[1].aus=[{tipo:'atestado',de:'2026-12-15',ate:'2026-12-15'}];state.selectedWeek=0;render();save()});await A.waitForTimeout(1500);
await A.evaluate(()=>{document.getElementById('userMenuBtn').click();document.getElementById('linkEqBtn').click()});await A.waitForTimeout(200);
await A.click('#lkCria');await A.waitForTimeout(500);
const url=await A.evaluate(()=>document.getElementById('lkUrl').value);
T('cria o link',/escala\.html\?t=[0-9a-f]{24}$/.test(url),url);
const snap=await A.evaluate(()=>__db.links_escala[0]);
T('guarda o resumo das 4 semanas',snap&&snap.dados&&snap.dados.semanas.length===4&&snap.setor==='frente-caixa');
T('atestado vira só "Ausente"',JSON.stringify(snap.dados).includes('"t":"Ausente"')&&!/atestado/i.test(JSON.stringify(snap.dados)));
/* muda a escala → o link atualiza */
await A.evaluate(()=>{document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());sector().weeks[0].employees[2].offDays=['quinta'];render();save()});await A.waitForTimeout(6500);
const s2=await A.evaluate(()=>__db.links_escala[0].dados.semanas[0].dias.find(d=>d.key==='quinta').folga);
T('ao salvar, o link atualiza sozinho',s2.includes('Carla Reis'),JSON.stringify(s2));
/* página pública */
const P=await ctx.newPage();P.on('pageerror',e=>errs.push('pub: '+e.message));await P.clock.setFixedTime(new Date('2026-12-15T10:30:00-03:00'));await rot(P);
const dados=await A.evaluate(()=>__db.links_escala[0].dados);
await P.addInitScript((d)=>{window.__rpc={escala_publica:(a)=>({data:a.p_token.length>=16?{dados:d,atualizado_em:'2026-12-15T13:00:00Z'}:null,error:null})}},dados);
await P.goto(BASE+'/'+url.split('/').pop());await P.waitForTimeout(800);
T('página abre com o setor',/Escala · Frente de Caixa/.test(await P.textContent('#tt')));
await P.selectOption('#nm','Ana Lima');await P.waitForTimeout(200);
const m=await P.evaluate(()=>document.getElementById('m').innerText);
T('minha escala: Ana folga na terça 15/12 (hoje)',/Ter 15\/12\s*hoje\s*Folga/.test(m),m.slice(0,400));
await P.click('[data-aba="dia"]');await P.waitForTimeout(200);
const d=await P.evaluate(()=>document.getElementById('m').innerText);
T('escala do dia: Bia aparece como ausente',/Ausentes: Bia Souza/.test(d),d.slice(0,500));
await P.screenshot({path:'/tmp/pub.png'});
/* desligar */
await A.evaluate(()=>{document.getElementById('userMenuBtn').click();document.getElementById('linkEqBtn').click()});await A.waitForTimeout(200);
await A.click('#lkApaga');await A.waitForTimeout(150);await A.evaluate(()=>[...document.querySelectorAll('.ask-overlay')].pop().querySelector('[data-a="1"]').click());await A.waitForTimeout(400);
T('desligar apaga o link',await A.evaluate(()=>__db.links_escala.length===0&&!!document.getElementById('lkCria')));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
