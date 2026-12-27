/* Build 339: "mudou depois de impressa", virada do ciclo e "Como está cada loja". Só avisam: a escala não muda */
const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const C=await b.newContext({viewport:{width:1400,height:900},acceptDownloads:true,timezoneId:'America/Sao_Paulo'});const A=await C.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.clock.setFixedTime(new Date('2026-12-08T10:00:00-03:00'));
await A.addInitScript(()=>{if(!sessionStorage.getItem('mdb'))sessionStorage.setItem('mdb',JSON.stringify({escalas:[],perfis:[{id:'u1',email:'a@a',nome:'Luiz',papel:'admin'},{id:'u2',email:'g@g',nome:'Loja B',papel:'gerente'},{id:'u3',email:'v@v',nome:'Vazia',papel:'gerente'}]}))});
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
/* escala simples: 6 pessoas no Horti, 2 domingos cada, folgas espalhadas */
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;window.TESTE_AUTO_OK=1;state.baseMonday='2026-12-06';state.selectedSector='horti-fruit';for(let i=0;i<4;i++){state.selectedWeek=i;setActive(6)}
 roster().slice(0,6).forEach((r,i)=>r.name=['Ana Lima','Bia Souza','Carla Reis','Dani Melo','Eva Rocha','Fabi Nunes'][i]);normalize();state.selectedWeek=0;
 sector().weeks.forEach((w,k)=>w.employees.forEach((e,i)=>{e.sundayWork=(i+k)%2===0;e.offDays=e.sundayWork?[DAYS[1+i%4][0]]:[DAYS[1+i%4][0],DAYS[3+i%4][0]].filter((x,q,l)=>l.indexOf(x)===q).slice(0,offLimit(e))}));
 render();window.__iss=window.issues;window.issues=()=>[];window.__eps=errosPorSemana;window.errosPorSemana=()=>[[],[],[],[]];save();document.querySelectorAll('.ask-overlay,#hojeOv').forEach(x=>x.remove())});
await A.waitForTimeout(1500);
const foto=()=>A.evaluate(()=>estavel([state.sectors['horti-fruit'].weeks,state.roster['horti-fruit']]));
const av=()=>A.evaluate(()=>document.getElementById('avisoImpressa')?.innerText||'');
T('sem imprimir, nenhum aviso',!(await av()));
let f0=await foto();
const baixa=async(id)=>{const d=A.waitForEvent('download');await A.evaluate((id)=>document.getElementById(id).click(),id);await d;await A.waitForTimeout(300)};
await baixa('printFileButton');
T('baixar a semana guarda o que foi para o papel e não muda a escala',await A.evaluate(()=>Object.keys(sector().impressoes).join()==='2026-12-06'&&sector().impressoes['2026-12-06'].por==='Luiz')&&(await foto())===f0);
T('logo depois de imprimir, sem aviso',!(await av()));
/* muda folga e turno da Ana, domingo da Bia */
const r=await A.evaluate(()=>{const w=week(),e=w.employees[0];const de=e.offDays[0];e.offDays=[de==='sexta'?'quinta':'sexta',...e.offDays.slice(1)];e.shift=(e.shift+1)%w.shifts.length;w.employees[1].sundayWork=!w.employees[1].sundayWork;render();return de});
let t=await av();
T('avisa folga, turno e domingo que mudaram, com quem e quando imprimiu',/impressa em 08\/12, 10:00, por Luiz/.test(t)&&/Ana Lima: folga era/.test(t)&&/Ana Lima: era .*agora é/.test(t)&&/Bia Souza: domingo 06\/12/.test(t),t.replace(/\n/g,' | '));
await A.evaluate(()=>{state.selectedWeek=1;render()});
T('em outra semana, diz qual mudou',/Semana 1/.test(await A.evaluate(()=>document.getElementById('avisoImpressaOutras')?.innerText||'')));
await A.click('#avisoImpressaOutras [data-week="0"]');
T('o botão leva para a semana',await A.evaluate(()=>state.selectedWeek===0));
f0=await foto();await A.click('[data-imp-ok]');
T('"Já avisei a equipe" some com o aviso e não muda a escala',!(await av())&&(await foto())===f0);
/* desfazer: o registro da impressão não vira passo nem é perdido */
await A.waitForTimeout(300);
await A.evaluate(()=>{const e=week().employees[2];window.__f=[...e.offDays];e.offDays=[e.offDays[0]==='sexta'?'quinta':'sexta',...e.offDays.slice(1)];render()});await A.waitForTimeout(100);
T('avisa a mudança nova',/Carla Reis/.test(await av()));
await A.evaluate(()=>document.getElementById('undoBtn').click());await A.waitForTimeout(300);
T('Desfazer volta a folga e o aviso some',!(await av())&&await A.evaluate(()=>week().employees[2].offDays.join()===__f.join()&&!!sector().impressoes));
await A.evaluate(()=>{roster()[3].name='Daniela Melo';normalize();render()});
T('nome trocado aparece como troca de nome, não como saída',/Dani Melo: agora está como Daniela Melo/.test(await av()),await av());
await baixa('print4Button');
T('"4 semanas" registra as 4',await A.evaluate(()=>Object.keys(sector().impressoes).length===4)&&!(await av()));
await A.evaluate(()=>window.fichasHtml&&document.getElementById('fichasButton').click());await A.waitForTimeout(200);
/* semana que já passou não avisa */
await A.evaluate(()=>{sector().weeks[1].employees[0].offDays=['sexta'];state.selectedWeek=1;render()});
T('semana 2 mudada avisa',/Ana Lima/.test(await av()));
await A.clock.setFixedTime(new Date('2026-12-21T10:00:00-03:00'));await A.evaluate(()=>render());
T('semana que já acabou não avisa mais',!(await av()));
await A.clock.setFixedTime(new Date('2026-12-08T10:00:00-03:00'));
await A.evaluate(()=>document.querySelectorAll('.ask-overlay').forEach(x=>x.remove()));
/* virada do ciclo */
await A.evaluate(()=>{state.selectedWeek=0;avancaCiclo();state.selectedWeek=0;render()});await A.waitForTimeout(300);
const vir=()=>A.evaluate(()=>document.getElementById('avisoVirada')?.innerText||'');
const monta=(a,b2,extra)=>A.evaluate(([a,b2,extra])=>{const c=sector().ciclos.find(x=>x.inicio==='2026-12-06'),u=c.semanas[3],w=sector().weeks[0];
 u.employees.forEach((e,i)=>{e.sundayWork=i===0&&a;e.offDays=i===1&&extra?['segunda']:['sábado','segunda']});w.employees.forEach((e,i)=>{e.sundayWork=(i===0&&b2)||(i===1&&extra)});
 if(extra){const s=u.shifts[u.employees[1].shift];s.start='11:20';s.end='22:00';s.lunchStart='16:00';s.lunchEnd='18:00';w.sunday={...w.sunday,start:'07:40',end:'12:00'}}render()},[a,b2,extra]);
await monta(false,true,false);T('virada sem problema: sem aviso',!(await vir()),await vir());
await monta(true,true,false);f0=await foto();t=await vir();
T('domingo seguido na virada: avisa com as datas',/Ana Lima: trabalha no domingo 27\/12 e de novo no domingo 03\/01/.test(t),t.replace(/\n/g,' | '));
await monta(false,false,true);t=await vir();
T('menos de 11h na virada: avisa',/Bia Souza: sai às 2\d:\d\d no sábado 02\/01 e entra às 07:40 no domingo 03\/01, só \d+h\d\d de descanso/.test(t),t.replace(/\n/g,' | '));
f0=await foto();await A.evaluate(()=>{render();render()});T('os avisos não mudam a escala',(await foto())===f0);
await A.evaluate(()=>{state.selectedWeek=1;render()});T('virada só aparece na Semana 1',!(await vir()));
await A.evaluate(()=>{state.selectedWeek=0;render();save()});await A.waitForTimeout(2500);
/* como está cada loja */
await A.evaluate(()=>{window.errosPorSemana=__eps;window.issues=__iss;
 const d=JSON.parse(JSON.stringify(__db.escalas.find(x=>x.setor==='horti-fruit'&&x.dono==='u1').dados)),c=d.ciclos.find(x=>x.inicio==='2026-12-06');
 d.weeks=c.semanas.map(w=>({...w,travada:{em:'x'}}));d.ciclos=[];__db.escalas.push({dono:'u2',setor:'horti-fruit',dados:d,atualizado_em:'v'},{dono:'u2',setor:'_config',dados:{baseMonday:'2026-12-06',settings:{...state.settings,semanaDom:true}},atualizado_em:'v'})});
f0=await foto();const banco=await A.evaluate(()=>JSON.stringify(__db.escalas));
await A.click('#adminBtn').catch(()=>A.evaluate(()=>document.getElementById('adminBtn').click()));await A.waitForTimeout(400);await A.click('[data-aba="resumo"]');await A.waitForTimeout(2500);
const L=await A.evaluate(()=>[...document.querySelectorAll('[data-sit]')].map(tr=>[...tr.cells].slice(0,4).map(c=>c.innerText.trim())));
const de=n=>L.find(x=>x[0].startsWith(n))||[];
T('loja com o próximo ciclo pronto',de('Luiz')[1]==='Aberto'&&de('Luiz')[2]==='Montado',JSON.stringify(L));
T('loja fechada e sem o próximo ciclo: diz em quantos dias começa',/Fechado/.test(de('Loja B')[1])&&/Falta montar · começa em 26 dias/.test(de('Loja B')[2]));
T('conta sem escala',de('Vazia')[1]==='Sem escala');
T('erros em número',/^\d+$/.test(de('Luiz')[3])&&/^\d+$/.test(de('Loja B')[3]));
T('o quadro não muda a tela nem o banco',(await foto())===f0&&(await A.evaluate(()=>JSON.stringify(__db.escalas)))===banco);
if(process.env.FOTO){await A.screenshot({path:process.env.FOTO+'/adm.png'});await A.click('#admFechar');await A.locator('#avisosSemana').scrollIntoViewIfNeeded();await A.screenshot({path:process.env.FOTO+'/vir.png'})}
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
