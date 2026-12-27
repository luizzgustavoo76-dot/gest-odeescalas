/* build 350: na virada, os domingos do ciclo novo não ficam com quem saiu ou está fora, e ninguém trabalha o domingo da virada e o anterior */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1366,height:900},timezoneId:'America/Sao_Paulo',locale:'pt-BR'})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-31T10:00:00-03:00'));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);

const R=await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;window.TESTE_AUTO_OK=1;state.baseMonday='2026-12-06';state.selectedSector='acougue-frios';
 for(let i=0;i<4;i++){state.selectedWeek=i;setActive(12)}
 for(let k=0;k<12;k++){roster()[k].name='Pessoa '+String.fromCharCode(65+k);roster()[k].aus=[]}
 sector().weeks.forEach((w,wi)=>w.employees.forEach((e,i)=>{e.name=roster()[i].name;e.shift=0;e.offDays=[];e.sundayWork=(i+wi)%3===0}));
 roster()[1].aus=[{tipo:'saiu',de:'2026-12-20',ate:'9999-12-31'}];
 roster()[2].aus=[{tipo:'atestado',de:'2026-12-31',ate:'2027-01-04'}];
 roster()[4].aus=[{tipo:'ferias',de:'2027-01-05',ate:'2027-01-20'}];
 state.selectedWeek=0;render();
 const antes=JSON.stringify(sector().weeks),ult=sector().weeks[3].employees.map(e=>e.sundayWork),min=sundayMin(sector().weeks[0]);
 /* a escolha da virada, sem as correções que vêm depois */
 const cru=JSON.parse(JSON.stringify(sector().weeks));avancaDomingos(sector().weeks,cru);
 const foraCru=[];cru.forEach((w,wi)=>w.employees.forEach((e,i)=>{const d=addDias(state.baseMonday,28+7*wi);if(e.sundayWork&&(roster()[i].aus||[]).some(x=>x.de<=d&&d<=x.ate))foraCru.push(e.name+' s'+(wi+1))}));
 avancaCiclo();
 const W=sector().weeks,fora=[],seg=[];
 W.forEach((w,wi)=>w.employees.forEach((e,i)=>{if(e.sundayWork&&ausente(e,'domingo',wi))fora.push(e.name+' s'+(wi+1));if(e.sundayWork&&(wi?W[wi-1].employees[i].sundayWork:ult[i])&&!ausente(e,'domingo',wi))seg.push(e.name+' s'+(wi+1))}));
 state.selectedWeek=0;const mot=ult.map((u,i)=>u&&!ausente(W[0].employees[i],'domingo',0)&&!W[0].employees[i].sundayWork?sundayEligible(i):null).filter(x=>x!==null);
 return{foraCru,fora,seg,mot,min,reais:W.map((w,wi)=>w.employees.filter(e=>e.sundayWork&&!ausente(e,'domingo',wi)).length),guardado:JSON.stringify(sector().ciclos.find(c=>c.inicio==='2026-12-06').semanas)===antes,base:state.baseMonday}});
T('a virada não dá domingo a quem saiu, está de férias ou de atestado',!R.foraCru.length&&!R.fora.length,R.foraCru.concat(R.fora).join(', '));
T('os domingos do ciclo novo ficam com o mínimo de gente de verdade',R.reais.every(n=>n>=R.min),R.reais.join()+' (mínimo '+R.min+')');
T('ninguém trabalha dois domingos seguidos, nem na passagem de um ciclo para o outro',!R.seg.length,R.seg.join(', '));
T('na Semana 1, o app sabe quem trabalhou o último domingo do ciclo anterior',R.mot.length>0&&R.mot.every(m=>/domingo anterior/.test(m)),R.mot.join(' | '));
T('o ciclo que terminou fica guardado como estava',R.guardado&&R.base==='2027-01-03');
T('sem erro de script',!errs.length,errs.join('; '));
await b.close()})();
