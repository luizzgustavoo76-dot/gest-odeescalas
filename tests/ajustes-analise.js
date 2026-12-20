const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const ctx=await b.newContext({viewport:{width:1400,height:900}});const A=await ctx.newPage();const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.evaluate(()=>window.TESTE_AUTO_OK=1);await A.waitForTimeout(600);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{state.baseMonday='2026-11-08';setActive(12);week().employees.forEach((e,i)=>e.sundayWork=i<5);suggestOffFor(week());render()});
const cov=()=>A.evaluate(()=>{const w=week();return DAYS.filter(d=>d[0]!=='domingo').map(d=>w.employees.filter(e=>worksOn(e,d[0],0)).length)});
const offs=()=>A.evaluate(()=>week().employees.reduce((t,e)=>t+e.offDays.length,0));
T('botões + e − só aparecem com o ajuste ligado',await A.evaluate(()=>!document.querySelector('#offAnalysis .oa-b')));
await A.click('#offAnalysis [data-ajuste]');await A.waitForTimeout(200);
T('ajuste ligado mostra os botões',await A.evaluate(()=>document.querySelectorAll('#offAnalysis .oa-b').length>10));
// turno: limite de PDVs
await A.evaluate(()=>{week().pdvCount=3;render()});
const tinha=await A.evaluate(()=>week().employees.filter(e=>e.station==='caixa'&&e.shift===0).length);
await A.evaluate(()=>document.querySelector('#offAnalysis [data-oa="turno"][data-post="caixa"][data-turno="0"][data-dl="1"]').click());await A.waitForTimeout(300);
T('passar do máximo de PDVs mostra erro vermelho',await A.evaluate(()=>{const t=document.getElementById('toast');return !t.hidden&&/^Erro/.test(t.textContent)&&getComputedStyle(t).backgroundColor==='rgb(161, 22, 26)'}),await A.evaluate(()=>document.getElementById('toast').textContent));
// turno dentro do limite
await A.evaluate(()=>{week().pdvCount=20;replicate('pdvs');replicate('team');render()});
const antes=await A.evaluate(()=>[0,1,2].map(i=>week().employees.filter(e=>e.station==='caixa'&&e.shift===i).length));
await A.evaluate(()=>document.querySelector('#offAnalysis [data-oa="turno"][data-post="caixa"][data-turno="2"][data-dl="1"]').click());await A.waitForTimeout(400);
const dep=await A.evaluate(()=>[0,1,2].map(i=>week().employees.filter(e=>e.station==='caixa'&&e.shift===i).length));
T('+1 no turno 3 e −1 em outro turno',dep[2]===antes[2]+1&&dep.reduce((a,x)=>a+x,0)===antes.reduce((a,x)=>a+x,0),antes.join('/')+' → '+dep.join('/'));
T('o rodízio dos postos guarda a nova divisão',await A.evaluate(d=>JSON.stringify(week().postShifts.caixa)===JSON.stringify(d),dep));
T('as outras semanas não mudam (build 265: + e − valem só para a semana aberta)',await A.evaluate(d=>sector().weeks.filter((w,i)=>i!==state.selectedWeek).every(w=>JSON.stringify([0,1,2].map(i=>w.employees.filter(e=>e.station==='caixa'&&e.shift===i).length))!==JSON.stringify(d)),dep));
// cobertura por hora
T('o ajuste vale também na cobertura por hora (mesmo botão)',await A.evaluate(()=>document.querySelector('#boardBar [data-ajuste]').classList.contains('secondary')));
T('cobertura por hora tem seletor de posto',await A.evaluate(()=>document.querySelectorAll('#boardBar .chip').length>=2));
T('cobertura por hora mostra + e −',await A.evaluate(()=>document.querySelectorAll('#coverageBoardBody .oa-b').length>10));
const celula=await A.evaluate(()=>{const b=[...document.querySelectorAll('#coverageBoardBody .oa-b[data-dl="1"]')][8];return {d:b.dataset.day,i:b.dataset.ini,f:b.dataset.fim}});
await A.evaluate(c=>{document.querySelector('#coverageBoardBody .oa-b[data-dl="1"][data-day="'+c.d+'"][data-ini="'+c.i+'"]').click()},celula);await A.waitForTimeout(300);
T('+ na cobertura por hora dá retorno',await A.evaluate(()=>{const t=document.getElementById('toast');return !t.hidden&&t.textContent.length>10}),await A.evaluate(()=>document.getElementById('toast').textContent));
// varredura: todas as células/dias, + e −, nas 4 áreas; sucesso tem que mudar de fato e o total de folgas não pode mudar
await A.evaluate(()=>{replicate('team');state.selectedWeek=0;week().employees.forEach((e,i)=>e.sundayWork=i<5);suggestOffFor(week());render()});
const varre=await A.evaluate(()=>{
  /* build 309: na cobertura por hora o + e − anotam num rascunho; a escala só muda no Aplicar. Varre os pares "− num dia, + em outro" */
  const dias=['segunda','terça','quarta','quinta','sexta','sábado'],out={ok:0,bloq:0,bug:[],semRetorno:[],btn:0,mudouAntes:[]};
  const tot=()=>week().employees.reduce((t,e)=>t+e.offDays.length,0);
  const b0=document.querySelector('#coverageBoardBody .oa-b[data-day="segunda"][data-dl="-1"]');const ini=b0.dataset.ini;
  dias.forEach(d=>[1,-1].forEach(dl=>{if(document.querySelector('#coverageBoardBody .oa-b[data-day="'+d+'"][data-dl="'+dl+'"]'))out.btn++}));
  const faixas=[...new Set([...document.querySelectorAll('#coverageBoardBody .oa-b[data-day="segunda"]')].map(x=>x.dataset.ini))];
  for(const fi of faixas.slice(0,4))for(const d1 of dias)for(const d2 of dias){
    if(d1===d2)continue;const nome=fi+' −'+d1+' +'+d2;
    const snap=JSON.stringify(week().employees.map(e=>e.offDays)),t0=tot();
    document.getElementById('toast').hidden=true;toastErroEm=0;
    const q=(d,dl)=>document.querySelector('#coverageBoardBody .oa-b[data-day="'+d+'"][data-ini="'+fi+'"][data-dl="'+dl+'"]');
    q(d1,-1).click();const e1=document.getElementById('toast');let erro=!e1.hidden&&/^Erro/.test(e1.textContent);
    if(!erro){q(d2,1).click();erro=!e1.hidden&&/^Erro/.test(e1.textContent)}
    if(JSON.stringify(week().employees.map(e=>e.offDays))!==snap)out.mudouAntes.push(nome);
    if(erro){out.bloq++}
    else{
      const ap=document.getElementById('cobAplicar');
      if(!ap){out.semRetorno.push(nome)}
      else if(ap.disabled){out.bloq++}
      else{e1.hidden=true;toastErroEm=0;ap.click();
        if(e1.hidden)out.semRetorno.push(nome);
        else if(/^Erro/.test(e1.textContent)){out.bloq++;if(JSON.stringify(week().employees.map(e=>e.offDays))!==snap)out.bug.push(nome+' erro mas mudou')}
        else{out.ok++;if(JSON.stringify(week().employees.map(e=>e.offDays))===snap||tot()!==t0)out.bug.push(nome+' sucesso sem mudança ou total alterado')}}
    }
    cobRasc=null;const o=JSON.parse(snap);week().employees.forEach((e,i)=>e.offDays=o[i]);render();
  }
  return out});
T('varredura: todas as células têm + e − e respondem (botões: '+varre.btn+', aplicadas: '+varre.ok+', bloqueadas com erro: '+varre.bloq+')',varre.btn===12&&varre.semRetorno.length===0,JSON.stringify(varre.semRetorno));
T('varredura: + e − não mudam a escala antes do Aplicar',varre.mudouAntes.length===0,varre.mudouAntes.slice(0,5).join('; '));
T('varredura: nenhuma "falsa confirmação" nem total de folgas alterado',varre.bug.length===0,varre.bug.join('; '));
T('varredura: a maioria das trocas de dia é aplicada',varre.ok>=varre.bloq,varre.ok+' x '+varre.bloq);
// vermelho prevalece: sugerir folgas sem domingos escolhidos
await A.evaluate(()=>{toastErroEm=0;toastEm=0;document.getElementById('toast').hidden=true;week().employees.forEach(e=>e.sundayWork=false);render()});
await A.evaluate(()=>document.querySelector('[data-suggest-off]').click());await A.waitForTimeout(400);
const tv=await A.evaluate(()=>{const t=document.getElementById('toast');return {h:t.hidden,txt:t.textContent,bg:t.style.background}});
T('erro em "sugerir folgas" não é trocado por mensagem verde',!tv.h&&tv.bg===''||/rro|ntes|escolh|domingo/i.test(tv.txt)&&tv.bg==='',JSON.stringify(tv));
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
