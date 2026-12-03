const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.baseMonday='2026-11-22';state.selectedWeek=0;setActive(12);const ps=sundayPosts();ps.filter(p=>p!=='caixa').forEach((p,k)=>{[8+2*k,9+2*k].forEach(i=>{roster()[i].station=p;week().employees[i].station=p})});
 week().employees.forEach(e=>{e.sundayWork=false;e.offDays=[]});sector().weeks.slice(1).forEach(w=>{w.employees=[]});render()});
await A.click('[data-complete]');await A.waitForTimeout(500);
if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(500)}
const conta=()=>A.evaluate(()=>{let n=0,l=[];for(let k=0;k<4;k++){state.selectedWeek=k;const x=issues();n+=x.length;l.push(...x)}state.selectedWeek=0;return {n,seq:compliance().filter(x=>/dias seguidos/.test(x.text)).map(x=>x.text),l:l.slice(0,5)}});
const c0=await conta();T('limite padrão é 5',await A.evaluate(()=>maxSeguidos()===5));
T('ciclo atual sem erros com limite 5',c0.n===0&&!c0.seq.length,JSON.stringify(c0));
const ult=await A.evaluate(()=>sector().weeks[3].employees.map(e=>e.sundayWork));
for(let ciclo=1;ciclo<=3;ciclo++){
 await A.click('#cicloNext');await A.waitForTimeout(300);if(await A.$('.ask-actions [data-a="1"]')){await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(800)}
 const c=await conta();const prim=await A.evaluate(()=>sector().weeks[0].employees.map(e=>e.sundayWork));
 T('ciclo '+ciclo+': ninguém passa de 5 dias seguidos (nem na virada)',!c.seq.length,c.seq.join(' | '));
 T('ciclo '+ciclo+': sem erros',c.n===0,c.l.join(' | '));
 if(ciclo===1)T('domingos continuam o revezamento',ult.every((t,k)=>!t||!prim[k]));
 const dom=await A.evaluate(()=>{const ws=sector().weeks;return ws[0].employees.map((e,i)=>ws.filter(w=>w.employees[i]&&!w.employees[i].sundayWork).length)});
 T('ciclo '+ciclo+': cada pessoa com no mínimo 2 domingos de folga',dom.every(x=>x>=2),JSON.stringify(dom));
}
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
