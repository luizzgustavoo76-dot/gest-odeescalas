const BASE=process.env.BASE||'http://localhost:8765';
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
const T=(n,ok,x='')=>{console.log((ok?'OK   ':'FALHA')+' '+n+(x?' → '+x:''));if(!ok)process.exitCode=1};
const A=await (await b.newContext({viewport:{width:1400,height:1000}})).newPage();await A.clock.setFixedTime(new Date('2026-12-01T12:00:00-03:00'));const errs=[];A.on('pageerror',e=>errs.push(e.message));
await A.route('**/supabase.js',r=>r.fulfill({contentType:'application/javascript',body:fs.readFileSync(__dirname+'/supabase-simulado.js','utf8')}));
await A.route('**/supabase-config.js*',r=>r.fulfill({contentType:'application/javascript',body:"window.SUPABASE_CONFIG={url:'http://x',anonKey:'y'}"}));
await A.goto(BASE+'/index.html');await A.waitForTimeout(500);
await A.fill('#loginEmail','a@a');await A.fill('#loginPass','ok');await A.click('#loginBtn');await A.waitForTimeout(1500);
await A.evaluate(()=>{window.SEM_POPUP_RETORNO=1});
const csv='Nome;Setor;Posto\nMaria Souza;Frente de Caixa;Operadora Caixa\nAna Lima;Frente de Caixa;Fiscal\nJoana Reis;Frente de Caixa;Crediarista\nPaula Dias;Frente de Caixa;Crediarista\nRita Alves;Farmácia;Balconista\nLia Melo;Frente de Caixa;Embaladora\n';
fs.writeFileSync('/tmp/equipe.csv',csv);
await A.setInputFiles('#xlsxFile','/tmp/equipe.csv');await A.waitForTimeout(500);
// 1ª pergunta: setor Farmácia → Não importar
let p=await A.evaluate(()=>document.querySelector('.ask-box p').textContent);
T('pergunta o setor que não existe',/Setor "Farmácia" não existe no sistema \(1 pessoa: Rita Alves\)/.test(p),p);
await A.click('.ask-escolha [data-e="__nao"]');await A.waitForTimeout(300);
// 2ª: posto Crediarista → criar
p=await A.evaluate(()=>document.querySelector('.ask-box p').textContent);
const ops=await A.evaluate(()=>[...document.querySelectorAll('.ask-escolha [data-e]')].map(b=>b.textContent));
T('pergunta o posto Crediarista com as opções',/Posto "Crediarista" não existe em Frente de Caixa \(2 pessoas: Joana Reis, Paula Dias\)/.test(p)&&ops.some(t=>/Criar o posto "Crediarista"/.test(t))&&ops.some(t=>/Colocar em Operadora Caixa/.test(t))&&ops.some(t=>/Não definido/.test(t)),p+' || '+ops.join(' | '));
await A.click('.ask-escolha [data-e="__novo"]');await A.waitForTimeout(300);
// 3ª: Embaladora → Não definido
p=await A.evaluate(()=>document.querySelector('.ask-box p').textContent);
T('pergunta o posto Embaladora',/Posto "Embaladora"/.test(p),p);
await A.click('.ask-escolha [data-e="__indef"]');await A.waitForTimeout(300);
// confirmação final
await A.click('.ask-actions [data-a="1"]');await A.waitForTimeout(600);
const r=await A.evaluate(()=>{state.selectedSector='frente-caixa';const w=sector().weeks[0];return {lst:w.employees.map(e=>e.name+':'+(POST_NAMES[e.station]||e.station)),postos:postosDoSetor('frente-caixa').map(k=>POST_NAMES[k]),notice:state.notice}});
T('crediaristas no posto novo "Crediarista"',r.lst.includes('Joana Reis:Crediarista')&&r.lst.includes('Paula Dias:Crediarista'),r.lst.join(' | '));
T('embaladora em "Não definido"',r.lst.includes('Lia Melo:Não definido'),r.lst.join(' | '));
T('postos novos aparecem no setor',r.postos.includes('Crediarista')&&r.postos.includes('Não definido'),r.postos.join(', '));
T('quem era de setor que não existe não foi importada',!r.lst.some(t=>/Rita/.test(t)));
T('aviso diz quem não foi importada',/setor "Farmácia" não importada/.test(r.notice),r.notice);
T('sem erros de página',errs.length===0,errs.join(';'));
await b.close()})();
