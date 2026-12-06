const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:900}})).newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
// caso da frente de caixa do Luiz: 1º turno PDVs 1–4, 2º 1,5,6,7,8,10, 3º 2,8,10; o PDV 9 não está marcado
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1;state.baseMonday='2026-12-06';state.selectedSector='frente-caixa';state.selectedWeek=0;setActive(12);replicate('team');
 const s=sector();s.weeks.forEach(w=>w.pdvPlan={0:[1,2,3,4],1:[1,5,6,7,8,10],2:[2,8,10]});
 s.weeks.forEach(w=>{w.pdvCount=10;w.employees.forEach((e,i)=>{e.station='caixa';e.shift=i<4?0:i<9?1:2;e.offDays=[['segunda','terça'],['terça','quarta'],['quarta','quinta'],['quinta','sexta']][i%4];e.sundayWork=false;e.pdv=0})});render()});
const pdvs=(wi)=>A.evaluate((wi)=>sector().weeks[wi].employees.map(e=>[e.shift,e.pdv]),wi);
const fora=(wi)=>A.evaluate((wi)=>{const p=sector().weeks[wi].pdvPlan;return sector().weeks[wi].employees.filter(e=>!p[e.shift].includes(e.pdv)).map(e=>e.name+':'+e.pdv)},wi);
await A.evaluate(()=>sector().weeks.forEach((w,wi)=>assignPdvs(w,wi,true)));
T('Gerar/Aplicar: todo mundo em PDV marcado para o próprio turno',(await fora(1)).length===0,JSON.stringify(await pdvs(1)));
T('ninguém no PDV 9',await A.evaluate(()=>sector().weeks.every(w=>w.employees.every(e=>e.pdv!==9))));
// redistribuição comum (sem "fresh"), como depois de refazer folgas: alguém sem PDV e outra num PDV fora da lista
await A.evaluate(()=>{const w=sector().weeks[2];w.employees[11].pdv=9;w.employees[0].pdv=0;assignPdvs(w,2)});
T('redistribuição comum também respeita os PDVs do turno (sem cair no 9)',(await fora(2)).length===0,JSON.stringify(await pdvs(2)));
// 5ª operadora no 1º turno, todas no mesmo dia, só 4 PDVs marcados: aviso amarelo explicando
await A.evaluate(()=>{const w=sector().weeks[3];w.employees.forEach((e,i)=>{if(i<5){e.shift=0;e.offDays=['segunda','terça']}});assignPdvs(w,3,true);render()});
const av=await A.evaluate(()=>compliance().filter(x=>x.fix&&x.fix.k==='pdvPlano').map(x=>x.level+' | '+x.text));
T('falta PDV marcado: aparece aviso (atenção, não erro) dizendo quantos faltam',av.length===1&&/^atenção/.test(av[0])&&/tem 5 operadoras e só 4 PDVs marcados/.test(av[0]),JSON.stringify(av));
T('o aviso não trava a impressão',await A.evaluate(()=>!issues().some(t=>/não está marcado/.test(t))));
// marcando o 5º PDV para o 1º turno, o aviso some
/* build 251: marcando pela tela, quem estava revezando em PDV de outro turno passa para o PDV recém-marcado */
await A.evaluate(()=>{state.selectedWeek=3;render();const c=document.querySelector('[data-pdvshift="0"][value="9"]');c.checked=true;c.dispatchEvent(new Event('change',{bubbles:true}))});await A.waitForTimeout(150);
T('com o 5º PDV marcado para o turno, o aviso some',await A.evaluate(()=>!compliance().some(x=>x.fix&&x.fix.k==='pdvPlano')),await A.evaluate(()=>JSON.stringify([compliance().filter(x=>x.fix&&x.fix.k==='pdvPlano').map(x=>x.text),week().employees.map(e=>e.shift+':'+e.pdv)])));
// Corrigir: alguém do 3º turno num PDV fora da lista, com PDV do turno sobrando
await A.evaluate(()=>{const w=sector().weeks[1];w.employees[11].pdv=4;render()});
const f=await A.evaluate(()=>{const f=compliance().find(x=>x.fix&&x.fix.k==='pdvPlano');if(!f)return null;const id='t1';FIXES[id]={...f.fix,text:f.text};aplicaCorrecao(id);return f.text});
T('aviso pede Corrigir quando há PDV do turno sobrando',/Clique em Corrigir/.test(f||''),f);
T('Corrigir coloca de volta num PDV do turno',(await fora(1)).length===0,JSON.stringify(await pdvs(1)));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
