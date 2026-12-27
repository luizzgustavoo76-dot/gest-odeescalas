/* build 344: postos sem ninguém numa linha, cor do turno, folgas sem ano e ordenar numa lista no celular */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const errs=[],c=await b.newContext({viewport:{width:390,height:844},locale:'pt-BR',timezoneId:'America/Sao_Paulo'});
const nova=async()=>{const p=await c.newPage();p.on('pageerror',e=>errs.push(e.message));await p.clock.setFixedTime(new Date('2026-12-16T10:30:00-03:00'));
await p.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await p.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));return p};
const A=await nova();await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1800);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;document.querySelectorAll('.ask-overlay').forEach(o=>o.remove());const h=document.getElementById('hojeOv');if(h)h.remove();state.baseMonday='2026-12-06';
 for(const [k,N] of [['frente-caixa',['Ana Lima','Bia Souza','Carla Reis','Dani Melo']],['loja-deposito',['Beto Sá','Caio Reis','Davi Luz','Enzo Dias','Fabio Rosa','Gil Paz']]]){state.selectedSector=k;for(let i=0;i<4;i++){state.selectedWeek=i;setActive(N.length)}
  N.forEach((n,i)=>{roster()[i]=roster()[i]||{};roster()[i].name=n});sector().weeks.forEach(w=>w.employees.forEach((e,j)=>{e.name=N[j];e.offDays=j%2?['terça']:['quinta'];e.sundayWork=false;e.station=k==='frente-caixa'?'caixa':e.station}))}
 state.settings.feriados={'2026-12-19':{tipo:'especial',abre:'08:00',fecha:'18:00'}};state.selectedWeek=1;render()});
await A.evaluate(()=>{state.selectedSector='frente-caixa';roster()[1].aus=[{de:'2026-12-14',ate:'2026-12-19',tipo:'ferias'}];roster()[2].aus=[{de:'2026-12-15',ate:'2026-12-15',tipo:'atestado'}];render();document.getElementById('toggleSettings').click();document.querySelector('.tab[data-tab="rotation"]').click()});await A.waitForTimeout(200);
const v=s=>A.evaluate(s=>[...document.querySelectorAll(s)].filter(e=>e.checkVisibility()).length,s);
T('Rodízio: só o posto com gente aparece aberto',await v('.pp-card')===1,String(await v('.pp-card')));
T('Rodízio: a linha diz quais postos estão sem ninguém',/Pacote, Fiscal, Recepção/.test(await A.textContent('.pp-sem summary')));
await A.click('.pp-sem summary');T('Rodízio: a linha abre os quadros',await v('.pp-card')===4);
T('Turnos: borda na cor do turno',await A.evaluate(()=>[...document.querySelectorAll('.shifts-list .shift-card')].every((c,i)=>{const d=document.createElement('i');d.style.color=week().shifts[i].color;return c.style.borderLeftColor===d.style.color})));
const cel=await A.evaluate(()=>[...document.querySelectorAll('#scheduleTable td.c-off')].map(t=>[t.closest('tr').querySelector('.c-name').textContent.trim(),t.dataset.cel,t.dataset.print]));
T('folgas no celular sem o ano; na impressão, com o ano',cel.every(c=>!/\d\d\/\d\d\/\d\d/.test(c[1]))&&cel.some(c=>/\d\d\/\d\d\/\d\d/.test(c[2])));
T('férias de vários dias viram "de … a …"',cel.some(c=>/^Bia/.test(c[0])&&/Férias de 14\/12 a 19\/12/.test(c[1])),cel.map(c=>c[1]).join(' | '));
T('atestado de um dia continua com o dia',cel.some(c=>/^Carla/.test(c[0])&&/Atestado: Ter\. 15\/12/.test(c[1])));
await A.click('#relMesBtn');await A.waitForTimeout(300);T('relatório: lista para ordenar à vista e botões escondidos',await v('#relOrdenaCel')===1&&await v('.rel-tbl th')===0);
const ord=()=>A.evaluate(()=>[...document.querySelectorAll('.rel-nome')].map(b=>b.textContent.replace(/[▸▾]/,'').trim()).join());
await A.selectOption('#relOrdenaCel','ferias').catch(()=>{});T('relatório: ordenar por férias põe quem tem mais em cima',/^Bia/.test(await ord()),await ord());
await A.selectOption('#relOrdenaCel','atestado').catch(()=>{});T('relatório: ordenar por atestado muda a ordem',/^Carla/.test(await ord()),await ord());
await A.click('#afdFechar');await A.setViewportSize({width:1366,height:800});await A.waitForTimeout(300);await A.click('#relMesBtn');await A.waitForTimeout(300);
T('relatório no computador: títulos das colunas continuam',await v('#relOrdenaCel')===0&&await v('.rel-tbl th')>5);
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
