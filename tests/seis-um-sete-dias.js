const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1300,height:900}})).newPage();await A.clock.setFixedTime(new Date('2026-12-04T09:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
const seg=(nome)=>A.evaluate((n)=>compliance().filter(x=>x.level==='erro'&&/dias seguidos/.test(x.text)&&x.text.includes(n)).map(x=>x.text),nome);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='padaria';state.selectedWeek=0;setActive(6);setModel('6x1');
 /* pessoa 0: semana 1 folga no domingo (trabalha seg–sáb); semana 2 trabalha o domingo e folga na segunda = 7 dias seguidos */
 sector().weeks.forEach((w,k)=>{const e=w.employees[0];e.sundayWork=k===1||k===3;e.offDays=k===1||k===3?['segunda']:[]});render()});
const n0=await A.evaluate(()=>week().employees[0].name);
T('6x1: folga domingo, trabalha a semana e o domingo seguinte, folga segunda (7 dias) — sem erro',(await seg(n0)).length===0,(await seg(n0)).join(' | '));
T('build 224: os 7 dias no 6x1 aparecem como alerta amarelo (atenção), não erro',await A.evaluate((n)=>{const c=compliance().filter(x=>x.text.includes(n)&&/7 dias seguidos/.test(x.text));return c.length>=1&&c.every(x=>x.level==='atenção'&&/OJ 410/.test(x.text))},n0));
T('e não entram na caixinha de erros',await A.evaluate((n)=>!issues().some(t=>t.includes(n)&&/dias seguidos/.test(t)),n0));
await A.evaluate(()=>{const w=sector().weeks[1];w.employees[0].offDays=['terça'];render()});
const e8=await seg(n0);
T('8 dias seguidos no 6x1 continua erro',e8.length===1&&/8 dias seguidos/.test(e8[0])&&/no 6x1, no máximo 7/.test(e8[0]),e8.join(' | '));
// 5x2 continua igual
await A.evaluate(()=>{setModel('5x2');render()});
T('5x2 continua com o limite da Regras (5)',await A.evaluate(()=>maxSeguidos()===5));
T('sem erros de script',!errs.length,errs.join(' | '));
await b.close()})();
