const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-02T11:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>window.askConfirm=async()=>true); /* build 337: responde OK ao balão que essas ações agora mostram */
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.settings.sundayClose='13:00';state.baseMonday='2026-12-06';state.selectedSector='padaria';state.selectedWeek=0;setActive(8);replicate('team');
 const sec=sector();delete sec.abertura;sec.weeks.forEach(w=>{w.shifts[0].start='07:00';w.shifts[0].lunchStart='11:00';sync(w.shifts[0],w.model,0,w);w.sunday={mode:'meio',start:'07:40',end:'12:00',lunchStart:'11:00'}});
 state.sectors['acougue-frios'].abertura={sem:'06:30',dom:'07:00'};render()});
const set=(id,v)=>A.evaluate(([id,v])=>{const i=document.getElementById(id);i.value=v;i.dispatchEvent(new Event('change',{bubbles:true}))},[id,v]);
const v=await A.evaluate(()=>[document.getElementById('abSem')?.value,document.getElementById('abDom')?.value,document.getElementById('funcSetorNome')?.textContent,!!document.querySelector('#funcCard #weekClose')&&!!document.querySelector('#funcCard #abSem')]);
T('abertura do setor e fechamento no mesmo cartão, com o nome do setor',v[2]==='Padaria'&&v[3]===true,v.join(' '));
T('conta antiga: abertura começa igual à entrada do 1º turno e do domingo',v[0]==='07:00'&&v[1]==='07:40',v.join(' '));
// trava a semana 3 e muda a abertura para 07:30
await A.evaluate(()=>{sector().weeks[2].travada=true;state.selectedWeek=0;render()});
await set('abSem','07:30');
const s1=await A.evaluate(()=>sector().weeks.map(w=>w.shifts[0].start+'/'+w.shifts[0].lunchStart));
T('1º turno passa para 07:30 (almoço junto) nas semanas abertas',s1[0]==='07:30/11:30'&&s1[1]==='07:30/11:30'&&s1[3]==='07:30/11:30',s1.join(' '));
T('semana travada não muda',s1[2]==='07:00/11:00',s1[2]);
T('a abertura de outro setor não muda',await A.evaluate(()=>JSON.stringify(state.sectors['acougue-frios'].abertura)==='{"sem":"06:30","dom":"07:00"}'));
T('fica gravada no setor',await A.evaluate(()=>sector().abertura.sem==='07:30'));
// aviso: alguém entra antes da abertura
await A.evaluate(()=>{const w=sector().weeks[0];w.shifts[1].start='07:00';w.shifts[1].lunchStart='11:00';sync(w.shifts[1],w.model,0,w);w.employees[0].shift=1;render()});
const av=await A.evaluate(()=>compliance().filter(x=>/antes da abertura do setor \(07:30/.test(x.text)).map(x=>x.level+': '+x.text));
T('avisa quem entra antes da abertura',av.length>=1&&av[0].startsWith('atenção')&&/Semana 1/.test(av[0]),av[0]);
// domingo
await set('abDom','08:00');
const d=await A.evaluate(()=>sector().weeks.map(w=>w.sunday.start+'-'+w.sunday.end));
T('domingo passa a começar às 08:00 (semana travada não)',d[0]==='08:00-12:20'&&d[1]==='08:00-12:20'&&d[2]==='07:40-12:00',d.join(' '));
// domingo com turnos: abertura do quadro dos turnos vem da abertura do setor
T('quadro dos turnos do domingo abre na abertura do setor',await A.evaluate(()=>time(lojaDomingo().abre)==='08:00'));
await A.evaluate(()=>{sector().domVarios=true;sector().weeks.forEach(w=>w.domTurnos=[{nome:'Manhã',ini:'08:00',fim:'12:00',alm:''},{nome:'Tarde',ini:'09:00',fim:'13:00',alm:''}]);render()});
await set('abDom','07:50');
const dt=await A.evaluate(()=>sector().weeks.map(w=>w.domTurnos.map(t=>t.ini+'-'+t.fim).join(',')));
T('turno do domingo que abria acompanha; os outros não',dt[0]==='07:50-11:50,09:00-13:00',dt[0]);
// quadro de cobertura começa na abertura
await A.evaluate(()=>{state.selectedWeek=0;render()});
const r0=await A.evaluate(()=>{const c=document.querySelector('#coverageBoard tbody tr th, #coverageBoard tbody tr td');return c&&c.textContent});
T('Cobertura por hora começa na abertura do setor',/^07:30–08:00/.test((r0||'').trim()),r0);
// fechamento por setor
await A.evaluate(()=>{state.selectedWeek=0;render()});
const fOutro0=await A.evaluate(()=>JSON.stringify(state.sectors['acougue-frios'].weeks[0].shifts.map(x=>x.end)));
await set('weekClose','19:00');
T('fechamento grava só neste setor',await A.evaluate(()=>sector().fechamento&&sector().fechamento.sem==='19:00'&&!state.sectors['acougue-frios'].fechamento&&fechaSem(state.sectors['acougue-frios'])===state.settings.weekClose));
T('outro setor não muda os turnos',fOutro0===await A.evaluate(()=>JSON.stringify(state.sectors['acougue-frios'].weeks[0].shifts.map(x=>x.end))));
T('neste setor nenhum turno passa do novo fechamento (+tolerância)',await A.evaluate(()=>sector().weeks.filter(w=>!w.travada).every(w=>w.shifts.every(x=>mins(x.end)<=mins('19:00')+TOL_FECH))));
await A.evaluate(()=>{state.selectedSector='acougue-frios';render()});
T('ao trocar de setor, o cartão mostra o horário daquele setor',await A.evaluate(()=>document.getElementById('weekClose').value===state.settings.weekClose&&document.getElementById('funcSetorNome').textContent==='Açougue e Frios'||document.getElementById('weekClose').value===state.settings.weekClose),await A.evaluate(()=>document.getElementById('funcSetorNome').textContent));
await A.evaluate(()=>{state.selectedSector='padaria';render()});
await set('sundayClose','12:30');
T('fechamento do domingo também é do setor',await A.evaluate(()=>fechaDom()==='12:30'&&fechaDom(state.sectors['acougue-frios'])!=='12:30'));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
