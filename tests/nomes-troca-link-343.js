/* build 343: trocar o nome leva junto o ponto e o domingo; trocar folga não se perde se outra pessoa salvar; link da equipe em dia ao abrir; aviso ao voltar para um ciclo que um setor não tem */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-27T12:00:00-03:00'));
await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'}]}));window.__user='u1';window.SEM_POPUP_RETORNO=1});
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
const entra=async()=>{await A.goto(BASE+'/index.html');await A.waitForTimeout(700);if(await A.isVisible('#loginEmail')){await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn')}await A.waitForTimeout(1500)};
await entra();
await A.evaluate(()=>{state.baseMonday='2026-12-06';const N=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha'],D=['segunda','terça','quarta','quinta','sexta'];
 for(let k=0;k<4;k++){state.selectedWeek=k;setActive(5)}state.selectedWeek=0;roster().slice(0,5).forEach((r,i)=>{r.name=N[i];r.station='caixa'});
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.sundayWork=(i+wi)%3===0;e.offDays=[D[(i+wi)%5]];e.shift=i%w.shifts.length;w.domTurnoSel={'Ana Lima':1}}));normalize();
 const s=sector();s.weeks[0].travada={em:'x'};s.domTurnoPref={'Ana Lima':1};s.ciclos=[{inicio:'2026-11-08',guardado:'x',semanas:JSON.parse(JSON.stringify(s.weeks))}];
 s.ponto={'2026-12-07':{'Ana Lima':[480,1000],'Bia Souza':[490]}};s.pontoAj={'2026-12-07':{'Ana Lima':{mais:{700:'x'},menos:{}}}};s.pontoJust={'2026-12-08':{'Ana Lima':{tipo:'folga'}}};s.confDia={'2026-12-07':{'Ana Lima':{p:'',a:[],s:0}}};s.pontoSaiu={'Ana Lima':'2027-01-01'};
 roster()[1].afdNome=['BIA RELOGIO'];roster()[1].afdCod=['77'];
 window.__esc=()=>JSON.stringify(sector().weeks.map(w=>w.employees.map(e=>[[...e.offDays],!!e.sundayWork,e.shift,e.pdv,e.station])));render()});
const muda=async(i,n)=>{await A.evaluate(([i,n])=>{const x=document.querySelector('[data-field="name"][data-employee="'+i+'"]');x.value=n;x.dispatchEvent(new Event('change',{bubbles:true}))},[i,n]);await A.waitForTimeout(150)};
const esc0=await A.evaluate(()=>__esc());
/* 1) completou o nome: vai tudo, sem perguntar */
await muda(0,'Ana Paula Lima');
T('completar o nome não pergunta nada',await A.evaluate(()=>!document.querySelector('.ask-overlay')&&roster()[0].name==='Ana Paula Lima'));
T('batidas, correção, justificativa, mês e saída acompanham o nome',await A.evaluate(()=>{const s=sector(),n='Ana Paula Lima',v='Ana Lima';return [s.ponto['2026-12-07'],s.pontoAj['2026-12-07'],s.pontoJust['2026-12-08'],s.confDia['2026-12-07'],s.pontoSaiu].every(o=>o[n]!==undefined&&o[v]===undefined)&&s.ponto['2026-12-07'][n].join()==='480,1000'}));
T('o turno de domingo continua o mesmo, também na semana travada',await A.evaluate(()=>sector().domTurnoPref['Ana Paula Lima']===1&&sector().weeks.every(w=>w.domTurnoSel['Ana Paula Lima']===1&&w.domTurnoSel['Ana Lima']===undefined)));
T('o nome do relógio antigo continua sendo ela',await A.evaluate(()=>roster()[0].afdNome.includes('ANA LIMA')));
T('ciclo guardado mostra o nome novo',await A.evaluate(()=>sector().ciclos[0].semanas.every(w=>w.employees[0].name==='Ana Paula Lima')));
/* 2) nome muito diferente: pergunta */
await muda(1,'Joana Prado');
T('nome muito diferente pergunta se é a mesma pessoa',await A.evaluate(()=>/mesma pessoa/.test((document.querySelector('.ask-overlay')||{}).textContent||'')));
await A.click('.ask-overlay [data-e="outra"]');await A.waitForTimeout(200);
T('outra pessoa: o ponto fica no nome antigo e a ligação com o relógio sai',await A.evaluate(()=>sector().ponto['2026-12-07']['Bia Souza']&&!sector().ponto['2026-12-07']['Joana Prado']&&!roster()[1].afdNome&&!roster()[1].afdCod));
await muda(1,'Bia Souza');await A.evaluate(()=>{const o=document.querySelector('.ask-overlay');if(o)o.remove()});
await muda(1,'Bia Ferreira');await A.click('.ask-overlay [data-e="mesma"]');await A.waitForTimeout(200);
T('mesma pessoa: o ponto passa para o nome novo',await A.evaluate(()=>(sector().ponto['2026-12-07']['Bia Ferreira']||[]).join()==='490'));
await muda(2,'Karina Dias');
T('sem ponto guardado não pergunta',await A.evaluate(()=>!document.querySelector('.ask-overlay')&&roster()[2].name==='Karina Dias'));
T('a escala não mudou em nada',await A.evaluate(()=>__esc())===esc0);
/* 3) troca de folga com a semana substituída por outra pessoa */
await A.evaluate(()=>{state.selectedWeek=1;render();trocaFolga()});await A.waitForTimeout(150);
await A.evaluate(()=>{const k=state.selectedSector;state.sectors[k]=JSON.parse(JSON.stringify(state.sectors[k]));state.sectors[k].weeks[1].employees[4].offDays=['sábado'];render();window.__a=__esc()});
await A.click('#trOk');await A.waitForTimeout(150);
T('outra pessoa mudou a semana: avisa e não troca',await A.evaluate(()=>/mudou enquanto/.test((document.querySelector('.ask-overlay')||{}).textContent||'')&&__esc()===__a));
await A.click('.ask-overlay [data-e="ok"]');
await A.evaluate(()=>{trocaFolga()});await A.waitForTimeout(150);
await A.evaluate(()=>{const k=state.selectedSector;state.sectors[k]=JSON.parse(JSON.stringify(state.sectors[k]));render()});
await A.click('#trOk');await A.waitForTimeout(150);
T('mesma semana recarregada: a troca vale na escala da tela',await A.evaluate(()=>__esc()!==__a&&!document.querySelector('.ask-overlay')));
/* 4) link em dia ao abrir */
await A.waitForTimeout(1500);
await A.evaluate(async()=>{await linksEscala.cria(state.selectedSector)});
await A.evaluate(()=>{__db.links_escala[0].dados.semanas[0].dias[0].folga=['VELHA'];const g=__db.links_escala[0].atualizado_em;window.__g=g;sessionStorage.setItem('mdb',JSON.stringify(__db))});
const esc1=await A.evaluate(()=>__esc());
await entra();await A.waitForTimeout(800);
T('ao abrir o app, o link velho é refeito',await A.evaluate(()=>__db.links_escala.length===1&&!JSON.stringify(__db.links_escala[0].dados).includes('VELHA')));
await A.evaluate(()=>{__db.links_escala[0].atualizado_em='marca';sessionStorage.setItem('mdb',JSON.stringify(__db))});
await entra();await A.waitForTimeout(800);
T('link que já está certo não é gravado de novo',await A.evaluate(()=>__db.links_escala[0].atualizado_em==='marca'));
/* 5) ciclo que outro setor não tem */
await A.evaluate(()=>{const s=state.selectedSector;state.selectedSector='padaria';roster()[0].name='Rita Alves';state.selectedSector=s;normalize();voltaCiclo('2026-11-08')});await A.waitForTimeout(200);
T('avisa qual setor não tem o ciclo aberto',await A.evaluate(()=>/Padaria/.test((document.querySelector('.ask-overlay')||{}).textContent||'')&&!/Açougue/.test(document.querySelector('.ask-overlay').textContent)));
T('sem erro de script',!errs.length,errs.join('; '));
await b.close()})();
