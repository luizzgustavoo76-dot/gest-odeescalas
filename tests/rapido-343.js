/* build 343: a memória do desenho (naTela) dá a mesma tela que a conta completa; visão geral fecha com Esc e cabe no celular */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:390,height:844}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-16T10:00:00-03:00'));
await A.addInitScript(()=>{sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',papel:'admin'},{id:'u2',email:'g@g',papel:'gerente',nome:'Gerente'}]}));window.__user='u2';window.SEM_POPUP_RETORNO=1});
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);await A.fill('#loginEmail','g@g');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1200);
const r=await A.evaluate(()=>{state.baseMonday='2026-12-06';const ks=Object.keys(SECTORS),dif=[];let n=0;
 /* sem ids que mudam a cada desenho (data-fix) */
 const tela=()=>document.body.innerHTML.replace(/data-fix="f\d+"/g,'')+[...document.querySelectorAll('main input,main select')].map(e=>e.value+e.checked).join();
 for(const k of ks){state.selectedSector=k;sector().weeks.forEach((w,i)=>{state.selectedWeek=i;setActive(7);w.employees.forEach((e,j)=>{e.sundayWork=(i+j)%2===0;e.offDays=[['segunda','terça','quarta','quinta','sexta','sábado'][(i+j)%6]].concat(e.sundayWork&&j%3?['quinta']:[]).filter((x,q,a)=>a.indexOf(x)===q)})})}
 for(const k of ks)for(let w=0;w<4;w++){state.selectedSector=k;state.selectedWeek=w;window.SEM_MEMO_TELA=1;render();render();const a=tela(),s=JSON.stringify(state);window.SEM_MEMO_TELA=0;render();n++;if(a!==tela()||s!==JSON.stringify(state))dif.push(k+w)}
 /* mudou depois de um desenho: a conta seguinte vê a mudança */
 state.selectedSector=ks[0];state.selectedWeek=1;render();const antes=issues().length;week().employees.forEach(e=>{e.offDays=[]});const depois=issues().length;
 return{n,dif,solta:memoTela===null,ve:depois!==antes||depois>0}});
T('as telas com e sem a memória são iguais',r.n===20&&!r.dif.length,r.n+' telas '+r.dif.join());
T('a memória some no fim do desenho',r.solta&&r.ve);
await A.evaluate(()=>{render();visaoGeral.abre()});await A.waitForTimeout(200);
T('visão geral no celular mostra as folgas sem arrastar',await A.evaluate(()=>[...document.querySelectorAll('.vg-escala')].every(t=>t.offsetWidth>0&&t.scrollWidth<=t.parentElement.clientWidth+1&&t.querySelector('td:last-child').getBoundingClientRect().right<=innerWidth)));
T('as 4 semanas ficam numa linha',await A.evaluate(()=>new Set([...document.querySelectorAll('[data-vg-sem]')].map(x=>Math.round(x.getBoundingClientRect().top))).size===1));
await A.keyboard.press('Escape');T('Esc fecha a visão geral',!await A.$('#vgOv'));
T('sem erro de código',!errs.length,errs.join('|'));await b.close()})();
