/* equipe.js — equipe: férias/atestado/falta, adicionar, excluir, trocar folga
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* ===== férias, atestados e afastamentos: ficam na ficha da pessoa (roster), por data, e valem em todas as semanas ===== */
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const AUS_TIPOS = { ferias: 'Férias', atestado: 'Atestado', falta: 'Falta', outro: 'Afastamento', saiu: 'Saiu da escala', entra: 'Ainda não entrou' };
function ausente(e, key, wi = state.selectedWeek) {
  const w = sector().weeks && sector().weeks[wi];
  if (!w) return null;
  const rs = state.roster && state.roster[state.selectedSector];
  if (!rs) return null;
  const i = w.employees.indexOf(e);
  const a = i >= 0 && rs[i] && rs[i].aus;
  if (!a || !a.length) return null;
  const t = ymd(date(key, wi));
  return a.find((x) => x.de <= t && t <= x.ate) || null;
}
const ausSemana = (e, wi = state.selectedWeek) => DAYS.some((d) => ausente(e, d[0], wi));
/* build 364: "(férias)" ao lado do nome, só na tela (prévia, "Quem pode trocar de turno" e Análise de folgas); com o dia, vale só para aquele dia */
const marcaFerias = (e, key) => (DAYS.some((d) => (!key || d[0] === key) && (ausente(e, d[0]) || {}).tipo === 'ferias') ? ' <small class="fer-marca">(férias)</small>' : '');
/* fora a semana inteira (férias/atestado em todos os dias): não recebe turno, posto, PDV, folga nem domingo nessa semana */
const foraSemana = (e, wi = state.selectedWeek) => DAYS.every((d) => ausente(e, d[0], wi));
/* build 273: saiu da escala na semana inteira — some da semana (cartões, tabela, dia, impressão), não é "férias" */
const saiuDaSemana = (e, wi = state.selectedWeek) =>
  DAYS.every((d) => {
    const a = ausente(e, d[0], wi);
    return a && (a.tipo === 'saiu' || a.tipo === 'entra');
  });
/* só quem SAIU (não quem ainda vai entrar) — para a lista "Saíram da escala nesta semana" */
const saiuMesmo = (e, wi = state.selectedWeek) =>
  DAYS.every((d) => {
    const a = ausente(e, d[0], wi);
    return a && a.tipo === 'saiu';
  });
/* recalcula as semanas atingidas por uma ausência: tira a pessoa do domingo (e tenta repor por alguém do mesmo posto) e refaz as folgas */
function recalcAus(de, ate) {
  const weeks = sector().weeks,
    feitas = [];
  feitas.semSub = [];
  weeks.forEach((w, wi) => {
    const ini = ymd(date('domingo', wi)),
      fim = ymd(date('sábado', wi));
    if (ate < ini || de > fim) return;
    if (w.travada || w.realizada) return; /* build 281: semana travada não muda */
    normalizeWeek(w);
    w.employees.forEach((e, i) => {
      if (e.sundayWork && ausente(e, 'domingo', wi)) {
        e.sundayWork = false;
        const livre = (x, k) =>
          !x.sundayWork &&
          !ausente(x, 'domingo', wi) &&
          !(weeks[wi - 1] && weeks[wi - 1].employees[k] && weeks[wi - 1].employees[k].sundayWork) &&
          !(weeks[wi + 1] && weeks[wi + 1].employees[k] && weeks[wi + 1].employees[k].sundayWork);
        const sub =
          w.employees.find((x, k) => x.station === e.station && x.shift === e.shift && livre(x, k)) ||
          w.employees.find((x, k) => x.station === e.station && livre(x, k));
        if (sub) sub.sundayWork = true;
        else feitas.semSub.push(wi + 1);
      }
    });
    balanceOffs(w, true);
    if (hasPdv()) assignPdvs(w, wi);
    feitas.push(wi + 1);
  });
  return feitas;
}
function addAusencia(i, tipo, de, ate, recalc = true) {
  if (!de || !ate) return toast('Erro: informe a data de início e a data de fim.');
  if (ate < de) return toast('Erro: a data de fim é antes da data de início.');
  const r = roster()[i];
  if (!r) return;
  r.aus = r.aus || [];
  if (r.aus.some((x) => !(ate < x.de || de > x.ate))) return toast('Erro: essa pessoa já tem uma ausência registrada nesse período.');
  r.aus.push({ tipo: AUS_TIPOS[tipo] ? tipo : 'outro', de, ate });
  r.aus.sort((a, b) => (a.de < b.de ? -1 : 1));
  const f = recalc ? recalcAus(de, ate) : Object.assign([], { semSub: [], so: 1 });
  render();
  if (f.so) return toast(AUS_TIPOS[tipo] + ' de ' + r.name + ' registrado(a): ' + brData(de) + ' a ' + brData(ate) + '. As folgas e os domingos das outras não mudaram: confira o domingo e a cobertura.', true);
  toast(
    AUS_TIPOS[tipo] +
      ' de ' +
      r.name +
      ' registrado(a): ' +
      brData(de) +
      ' a ' +
      brData(ate) +
      '. ' +
      (f.length ? 'Folgas e domingos recalculados na(s) semana(s) ' + f.join(', ') + '.' : 'O período fica fora das 4 semanas abertas; vale quando o ciclo chegar nessas datas.') +
      (f.semSub.length
        ? ' Atenção: no domingo da(s) semana(s) ' + f.semSub.join(', ') + ' não havia ninguém livre do mesmo posto para substituir (sem repetir domingo); escolha a substituta na escala de domingo.'
        : ''),
    !f.semSub.length,
  );
}
function delAusencia(i, k, recalc = true) {
  const r = roster()[i];
  if (!r || !r.aus || !r.aus[k]) return;
  const x = r.aus.splice(k, 1)[0];
  const f = recalc ? recalcAus(x.de, x.ate) : [];
  render();
  toast('Ausência removida.' + (recalc ? '' : ' As folgas das outras não mudaram; marque as folgas dela à mão.') + (f.length ? ' Folgas recalculadas na(s) semana(s) ' + f.join(', ') + '. Confira os domingos.' : ''), true);
}
document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('[data-aus-add]'),
    d = ev.target.closest && ev.target.closest('[data-aus-del]');
  if (a) {
    const box = a.closest('.aus-box');
    const args = [+a.dataset.ausAdd, box.querySelector('[data-aus-tipo]').value, box.querySelector('[data-aus-de]').value, box.querySelector('[data-aus-ate]').value];
    askEscolha('Registrar a ausência?\n\nAs folgas e os domingos das outras só mudam se você escolher recalcular. Semana travada não muda.', [['so', 'Registrar (folgas das outras não mudam)'], ['recalc', 'Registrar e recalcular folgas e domingos']], 'recalc').then((v) => v && addAusencia(...args, v === 'recalc'));
  }
  if (d) {
    const di = +d.dataset.ausDel, dk = +d.dataset.k;
    askEscolha('Remover a ausência?\n\nAs folgas das outras só mudam se você escolher recalcular. Semana travada não muda.', [['so', 'Remover (folgas das outras não mudam)'], ['recalc', 'Remover e recalcular as folgas']], 'recalc').then((v) => v && delAusencia(di, dk, v === 'recalc'));
  }
});
/* ===== excluir colaboradora (recalcula numeração, rodízio, folgas e PDVs) ===== */
/* build 261: "Travar cadastro" da semana (caixinha no topo de "Colaboradoras ativas"): ninguém muda nomes, quantidade,
   turno, folgas, domingo, posto ou restrição naquela semana, nem a importação de planilha */
const cadTravado = (w = week()) => !!(w && w.cadTravado);
function avisaCadTravado(wi = state.selectedWeek) {
  toast('🔒 O cadastro da Semana ' + (wi + 1) + ' está travado. Para mudar, desmarque "Travar cadastro" no topo de Colaboradoras ativas.');
}
/* build 261: semana travada não muda por nada — desfazer em lote, restaurar, excluir colaboradora etc. avisam e param */
function travadasQueMudariam(novas) {
  const atuais = sector().weeks;
  return atuais
    .map((w, wi) => (w.travada && JSON.stringify(w) !== JSON.stringify(novas ? novas[wi] : null) ? wi + 1 : 0))
    .filter(Boolean);
}
/* build 290: troca de folga entre duas pessoas na semana aberta (o dia de folga de uma vira da outra e vice-versa).
   Domingo também troca: quem folgava no domingo passa a trabalhar nele e a outra folga. Não mexe em ninguém mais. */
const folgasDe = (e) => [...(e.sundayWork ? [] : ['domingo']), ...e.offDays.filter((d) => d !== 'domingo')];
/* build 343: o que é guardado pelo NOME da pessoa acompanha a troca de nome (antes ficava no nome antigo).
   Da escala: turno do feriado e turno do domingo, inclusive o da semana travada, para o horário impresso não mudar.
   Do ponto: batidas, correções e retratos do mês, só quando é a mesma pessoa; se o nome mudou muito, pergunta,
   porque escrever outro nome por cima também é o jeito de pôr uma pessoa no lugar de outra. */
function passaNome(o, antigo, novo) {
  if (!o || typeof o !== 'object' || o[antigo] === undefined || o[novo] !== undefined) return;
  o[novo] = o[antigo];
  delete o[antigo];
}
function nomeParecido(a, b) {
  const p = (n) => normTxt(n).split(/\s+/).filter((x) => x && !/^(da|de|do|das|dos|e)$/.test(x)),
    A = p(a),
    B = p(b);
  if (!A.length || !B.length) return false;
  if (A.join(' ') === B.join(' ')) return true;
  /* completou ou encurtou o nome: "Ana Lima" e "Ana Paula Lima" */
  const [curto, longo] = A.length < B.length ? [A, B] : [B, A];
  if (A.length !== B.length) return curto[0] === longo[0] && curto.every((x) => longo.includes(x));
  /* uma letra errada */
  const x = A.join(' '),
    y = B.join(' ');
  let i = 0,
    j = 0;
  while (i < Math.min(x.length, y.length) && x[i] === y[i]) i++;
  while (j < Math.min(x.length, y.length) - i && x[x.length - 1 - j] === y[y.length - 1 - j]) j++;
  return Math.max(x.length, y.length) - i - j <= 1;
}
function temPontoNoNome(sec, nome) {
  return ['ponto', 'pontoAj', 'pontoJust', 'confDia'].some((c) => Object.values(sec[c] || {}).some((d) => d && d[nome] !== undefined)) || Object.values(sec.realizado || {}).some((r) => r && r.pessoas && r.pessoas[nome] !== undefined);
}
function passaPonto(sk, i, antigo, novo) {
  const sec = state.sectors[sk],
    r = state.roster[sk][i];
  ['ponto', 'pontoAj', 'pontoJust', 'confDia'].forEach((c) => Object.values(sec[c] || {}).forEach((d) => passaNome(d, antigo, novo)));
  Object.values(sec.realizado || {}).forEach((x) => passaNome(x && x.pessoas, antigo, novo));
  passaNome(sec.pontoSaiu, antigo, novo);
  if (sec.pontoInfo && Array.isArray(sec.pontoInfo.semBatida)) sec.pontoInfo.semBatida = sec.pontoInfo.semBatida.map((n) => (n === antigo ? novo : n));
  /* nos ciclos guardados muda só o nome escrito: sem isso o ponto dos dias de lá ficava sem dono */
  (sec.ciclos || []).forEach((c) =>
    (c.semanas || []).forEach((w) => {
      if ((w.employees || []).some((e) => e && e.name === novo)) return;
      (w.employees || []).forEach((e) => e && e.name === antigo && (e.name = novo));
      passaNome(w.domTurnoSel, antigo, novo);
    }),
  );
  /* se o relógio ainda está com o nome antigo, continua sendo ela */
  r.afdNome = [...new Set([...(r.afdNome || []), normTxt(antigo).toUpperCase().replace(/\s+/g, ' ').trim()])];
}
function trocaNome(sk, i, antigo, novo) {
  const sec = state.sectors[sk],
    r = state.roster[sk][i];
  r.name = novo;
  if (novo === antigo || state.roster[sk].some((x, k) => k !== i && x && (x.name === antigo || x.name === novo) && sec.weeks.some((w) => w.employees[k]))) return;
  Object.values(sec.feriadoEscala || {}).forEach((ef) => passaNome(ef && ef.pessoas, antigo, novo));
  passaNome(sec.domTurnoPref, antigo, novo);
  sec.weeks.forEach((w) => passaNome(w.domTurnoSel, antigo, novo));
  const vazio = /^colaboradora \d+$/i;
  if (vazio.test(antigo)) return;
  if (vazio.test(novo)) {
    /* apagou o nome: o lugar ficou vazio e não leva a ligação com o relógio para a próxima pessoa */
    delete r.afdNome;
    delete r.afdCod;
    delete r.afdNao;
    return;
  }
  const ligado = (r.afdNome || []).length || (r.afdCod || []).length;
  if (!ligado && !temPontoNoNome(sec, antigo)) return;
  if (nomeParecido(antigo, novo)) return passaPonto(sk, i, antigo, novo);
  askEscolha(
    'Você trocou o nome de ' + antigo + ' para ' + novo + '.\n\nAs batidas de ponto guardadas são da mesma pessoa? A escala fica igual nas duas respostas.',
    [
      ['mesma', 'É a mesma pessoa'],
      ['outra', 'É outra pessoa'],
    ],
    'mesma',
  ).then((q) => {
    const x = state.roster[sk][i];
    if (!q || !x || x.name !== novo) return;
    if (q === 'mesma') passaPonto(sk, i, antigo, novo);
    else {
      /* a ligação com o relógio era da pessoa antiga: sem tirar, as batidas dela iriam para a nova */
      delete x.afdNome;
      delete x.afdCod;
      delete x.afdNao;
    }
    save();
    toast(q === 'mesma' ? 'O ponto de ' + antigo + ' passou para ' + novo + '.' : 'O ponto antigo continua no nome de ' + antigo + '.', true);
  });
}
function aplicaTroca(w, a, b, da, db) {
  const A = w.employees[a],
    B = w.employees[b];
  const novaA = folgasDe(A).filter((d) => d !== da).concat(db),
    novaB = folgasDe(B).filter((d) => d !== db).concat(da);
  const poe = (e, l) => {
    e.sundayWork = !l.includes('domingo');
    e.offDays = DAYS.map((d) => d[0]).filter((d) => d !== 'domingo' && l.includes(d));
  };
  poe(A, novaA);
  poe(B, novaB);
}
async function trocaFolga(id) {
  const wi = state.selectedWeek;
  let w = week();
  if (w.travada || w.realizada) return alertaTravada([wi + 1], 'trocar folga');
  const setor = state.selectedSector,
    base = state.baseMonday,
    retrato = (x) => JSON.stringify([!!x.travada, x.employees.map((e) => [e.name, e.offDays, !!e.sundayWork])]),
    antes = retrato(w);
  const pess = w.employees.map((e, i) => ({ e, i })).filter(({ e }) => !saiuDaSemana(e, wi) && !DAYS.every((d) => ausente(e, d[0], wi)));
  if (pess.length < 2) return toast('Precisa de pelo menos duas pessoas na semana para trocar folga.', true);
  const nomeDia = (d) => (DAYS.find((x) => x[0] === d) || [d, d])[1].replace('.', '') + ' ' + short(date(d)).slice(0, 5);
  const ov = document.createElement('div');
  ov.className = 'ask-overlay';
  const opts = (sel) => pess.map(({ e, i }) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${escape(e.name)}</option>`).join('');
  ov.innerHTML = `<div class="ask-box troca-box" role="dialog" aria-modal="true"><p><b>Trocar folga · Semana ${wi + 1}</b><br><small>Escolha as duas pessoas e o dia de folga de cada uma. Uma fica com o dia da outra. Ninguém mais muda.</small></p>
    <div class="troca-grid"><label>Pessoa 1<select id="trA">${opts(pess[0].i)}</select></label><label>Folga que ela dá<select id="trDa"></select></label>
    <label>Pessoa 2<select id="trB">${opts(pess[1].i)}</select></label><label>Folga que ela dá<select id="trDb"></select></label></div>
    <p id="trRes" class="troca-res"></p><div class="ask-actions"><button type="button" class="button outline" data-a="0">Cancelar</button><button type="button" class="button" data-a="1" id="trOk">Trocar</button></div></div>`;
  document.body.appendChild(ov);
  const $q = (s) => ov.querySelector(s);
  /* build 336: já abre (e, ao trocar a pessoa, continua) numa troca que dá para fazer, em vez de abrir com o aviso de erro */
  const parValido = (a, b) => {
    if (a === b) return null;
    const A = w.employees[a],
      B = w.employees[b],
      fa = folgasDe(A),
      fb = folgasDe(B);
    for (const da of fa) for (const db of fb) if (!fa.includes(db) && !fb.includes(da) && !ausente(A, db, wi) && !ausente(B, da, wi)) return [da, db];
    return null;
  };
  const sugere = () => {
    const p = parValido(+$q('#trA').value, +$q('#trB').value);
    if (!p) return;
    $q('#trDa').innerHTML = `<option value="${p[0]}" selected></option>`;
    $q('#trDb').innerHTML = `<option value="${p[1]}" selected></option>`;
  };
  {
    const p1 = pess.find((x) => String(x.e.id) === String(id)) || pess[0];
    $q('#trA').value = String(p1.i);
    const alvo = pess.find((x) => parValido(p1.i, x.i));
    if (alvo) $q('#trB').value = String(alvo.i);
    sugere();
  }
  const atualiza = () => {
    const a = +$q('#trA').value,
      b = +$q('#trB').value;
    const fa = folgasDe(w.employees[a]),
      fb = folgasDe(w.employees[b]);
    const keepA = $q('#trDa').value,
      keepB = $q('#trDb').value;
    $q('#trDa').innerHTML = fa.map((d) => `<option value="${d}" ${d === keepA ? 'selected' : ''}>${nomeDia(d)}</option>`).join('');
    $q('#trDb').innerHTML = fb.map((d) => `<option value="${d}" ${d === keepB ? 'selected' : ''}>${nomeDia(d)}</option>`).join('');
    const da = $q('#trDa').value,
      db = $q('#trDb').value,
      nA = w.employees[a].name.split(' ')[0],
      nB = w.employees[b].name.split(' ')[0];
    let erro = '';
    if (a === b) erro = 'Escolha duas pessoas diferentes.';
    else if (!da || !db) erro = 'Uma das duas não tem folga nesta semana.';
    else if (da === db) erro = 'As duas já folgam no mesmo dia: escolha dias diferentes.';
    else if (fa.includes(db)) erro = nA + ' já folga na ' + nomeDia(db) + '.';
    else if (fb.includes(da)) erro = nB + ' já folga na ' + nomeDia(da) + '.';
    else if (ausente(w.employees[a], db, wi) || ausente(w.employees[b], da, wi)) erro = 'Uma das duas está de férias/atestado no dia da troca.';
    const fixa = !erro && ((da !== 'domingo' && travada(w.employees[a], da)) || (db !== 'domingo' && travada(w.employees[b], db)));
    $q('#trRes').innerHTML = erro ? '⚠️ ' + escape(erro) : `✅ <b>${escape(nA)}</b> passa a folgar na <b>${nomeDia(db)}</b> e trabalha na ${nomeDia(da)}.<br>✅ <b>${escape(nB)}</b> passa a folgar na <b>${nomeDia(da)}</b> e trabalha na ${nomeDia(db)}.${fixa ? '<br>🔒 Atenção: uma dessas é folga fixa.' : ''}`;
    $q('#trOk').disabled = !!erro;
  };
  ['#trA', '#trB', '#trDa', '#trDb'].forEach((s) =>
    $q(s).addEventListener('change', () => {
      if (s === '#trA' || s === '#trB') sugere();
      atualiza();
    }),
  );
  atualiza();
  $q('#trA').focus();
  const ok = await new Promise((res) => {
    ov.addEventListener('keydown', (ev) => ev.key === 'Escape' && res(false));
    ov.addEventListener('click', (ev) => {
      const bt = ev.target.closest('[data-a]');
      if (bt && !bt.disabled) res(bt.dataset.a === '1');
      else if (ev.target === ov) res(false);
    });
  });
  const a = +$q('#trA').value,
    b = +$q('#trB').value,
    da = $q('#trDa').value,
    db = $q('#trDb').value;
  ov.remove();
  if (!ok) return;
  /* build 343: se outra pessoa salvou enquanto o balão estava aberto, a semana na tela já é outra: a troca caía na antiga
     e o app dizia que trocou sem ter trocado */
  const agora = state.selectedSector === setor && state.baseMonday === base && state.selectedWeek === wi ? week() : null;
  if (!agora || retrato(agora) !== antes) return avisaBalao('A escala desta semana mudou enquanto você escolhia a troca. Nada foi trocado.\n\nConfira como ela ficou e faça a troca de novo.');
  w = agora;
  if (typeof snapDesfazer === 'function') snapDesfazer();
  aplicaTroca(w, a, b, da, db);
  render();
  save();
  toast('Folga trocada: ' + w.employees[a].name.split(' ')[0] + ' folga ' + nomeDia(db) + ' e ' + w.employees[b].name.split(' ')[0] + ' folga ' + nomeDia(da) + '. Confira os avisos da semana.', true);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-troca-folga]')) trocaFolga();
});
function alertaTravada(semanas, acao) {
  const lst = semanas.length === 1 ? 'A Semana ' + semanas[0] + ' está travada' : 'As Semanas ' + semanas.join(', ') + ' estão travadas';
  avisaBalao('🔒 ' + lst + '.\n\nNão dá para ' + acao + ', porque mudaria a semana travada. Destrave a semana (botão "Semana travada · destravar") e tente de novo.');
}
/* balão só de aviso, com o botão "Entendi" */
function avisaBalao(msg) {
  askEscolha(msg, [['ok', 'Entendi']]);
  const ov = [...document.querySelectorAll('.ask-overlay')].pop(),
    cancela = ov && ov.querySelector('[data-e=""]');
  if (cancela) cancela.remove();
}
/* build 271: excluir com semana travada → marca "Saiu da escala" só nas semanas destravadas (as travadas não mudam).
   Nessas semanas ela some da escala, dos domingos, das folgas e dos PDVs; o histórico das travadas continua. */
async function tiraDasDestravadas(i, livres, travadas, jaConfirmou, recalc) {
  const sel = state.selectedSector,
    weeks = sector().weeks,
    r = roster()[i],
    e = weeks[livres[0]].employees[i];
  if (!r || !e) return;
  const name = e.name,
    lst = (a) => (a.length === 1 ? 'Semana ' + a[0] : 'Semanas ' + a.join(', ')),
    da = (a) => (a.length === 1 ? 'da ' : 'das ') + lst(a),
    na = (a) => (a.length === 1 ? 'na ' : 'nas ') + lst(a),
    sl = livres.map((x) => x + 1),
    ultimaLivre = livres[livres.length - 1] === weeks.length - 1;
  const v = jaConfirmou ? 'so' : await askEscolha(
    '🔒 ' + (travadas.length === 1 ? 'A ' : 'As ') + lst(travadas) + (travadas.length === 1 ? ' está travada.' : ' estão travadas.') +
      '\n\nPosso tirar ' + name + ' só ' + da(sl) + '. Nas semanas travadas ela continua como está.' +
      (ultimaLivre ? '' : '\n\nSe ela saiu de vez, destrave também as semanas seguintes para tirar dela lá.') +
      '\n\nAs folgas' + (hasPdv() ? ' e os PDVs' : '') + ' dessa' + (sl.length === 1 ? '' : 's') + ' semana' + (sl.length === 1 ? '' : 's') + ' são recalculad' + (hasPdv() ? 'o' : 'a') + 's. Dá para desfazer na aba Gerar.',
    [['so', 'Tirar só ' + da(sl)]],
  );
  if (v !== 'so') return;
  state.undo = { ...(state.undo || {}), [sel]: { at: new Date().toISOString(), weeks: clone(weeks), roster: clone((state.roster && state.roster[sel]) || []) } };
  r.aus = r.aus || [];
  /* um período por grupo de semanas seguidas; se vai até a última semana, fica "Saiu" dali pra frente */
  let ini = null;
  livres.forEach((wi, n) => {
    if (ini === null) ini = wi;
    const fimGrupo = n === livres.length - 1 || livres[n + 1] !== wi + 1;
    if (!fimGrupo) return;
    const de = ymd(date('domingo', ini)),
      ate = wi === weeks.length - 1 ? '9999-12-31' : ymd(date('sábado', wi));
    r.aus = r.aus.filter((x) => x.de < de || x.ate > ate);
    r.aus.push({ tipo: 'saiu', de, ate });
    ini = null;
  });
  r.aus.sort((a, b) => (a.de < b.de ? -1 : 1));
  livres.forEach((wi) => {
    const w = weeks[wi];
    normalizeWeek(w);
    const p = w.employees[i];
    if (p) {
      p.sundayWork = false;
      p.offDays = [];
    }
    /* build 281: só recalcula as folgas/PDVs das outras se o gerente escolheu */
    if (recalc) {
      balanceOffs(w, true);
      if (hasPdv()) assignPdvs(w, wi);
    }
  });
  state.notice = name + ' saiu da escala ' + na(sl) + (livres[0] > 0 ? ' (nas semanas anteriores ela continua). ' : temOutroCiclo() ? ' (nos ciclos anteriores ela continua). ' : '. ') + (recalc ? 'Folgas recalculadas. ' : 'As folgas das outras ficaram como estavam. ') + (travadas.length ? 'Na' + (travadas.length === 1 ? '' : 's') + ' ' + lst(travadas) + ' (travada' + (travadas.length === 1 ? '' : 's') + ') ela continua.' : '') + ' Confira o domingo dessas semanas: se ela trabalhava, pode faltar alguém.';
  render();
  toast(name + ' tirada ' + da(sl) + '. Dá para desfazer na aba Gerar.', true);
}
/* há ciclo guardado (ou plano de outra data) deste setor? A ficha de cada pessoa é a mesma linha em todos eles */
function temOutroCiclo() {
  const sec = sector();
  return !!((sec.ciclos && sec.ciclos.length) || Object.keys(sec.planos || {}).some((d) => d !== state.baseMonday));
}
let recalcExclusao = false;
async function removeEmployee(i) {
  recalcExclusao = false;
  const sel = state.selectedSector,
    weeks = sector().weeks;
  weeks.forEach((w) => normalizeWeek(w));
  /* build 317: a semana com mais gente (quem entrou depois não está na Semana 1; o botão não fazia nada) */
  const w0 = weeks.reduce((a, w) => (w.employees.length > a.employees.length ? w : a));
  if (!w0.employees[i]) return;
  {
    /* build 273: o cadastro é de cada semana — Excluir tira a pessoa da semana aberta em diante (as anteriores ficam como foram);
       "de todas as semanas" só quando nenhuma está travada */
    /* build 274: semana com cadastro travado ANTES da semana aberta não atrapalha (ela não muda); da aberta em diante ela é pulada como a travada */
    const de = state.selectedWeek,
      preso = (w) => w.travada || cadTravado(w),
      tv = weeks.map((w, wi) => (preso(w) ? wi + 1 : 0)).filter(Boolean),
      tvDepois = tv.filter((n) => n - 1 >= de),
      livres = weeks.map((w, wi) => (wi >= de && !preso(w) && w.employees[i] ? wi : -1)).filter((x) => x >= 0);
    /* a semana aberta presa (cadastro travado ou semana travada): não exclui — avisa */
    if (cadTravado(weeks[de])) return avisaCadTravado(de);
    if (weeks[de].travada) return alertaTravada([de + 1], 'excluir a colaboradora');
    if (!livres.length) {
      return alertaTravada(tvDepois.length ? tvDepois : [de + 1], 'excluir a colaboradora');
    }
    const nome = weeks[livres[0]].employees[i].name,
      sl = livres.map((x) => x + 1),
      lstS = (a) => (a.length === 1 ? 'da Semana ' + a[0] : 'das Semanas ' + a.join(', ')),
      ops = [['daqui', 'Tirar ' + lstS(sl) + ' (folgas das outras não mudam)'], ['daquiR', 'Tirar e recalcular as folgas' + (hasPdv() ? ' e PDVs' : '')]];
    if (!tv.length && de > 0) ops.push(['todas', 'Excluir de todas as semanas']); /* só sem nada travado */
    const domingos = livres.filter((wi) => weeks[wi].employees[i].sundayWork).map((x) => x + 1);
    const v = await askEscolha(
      'Tirar ' + nome + ' da escala ' + lstS(sl) + '?\n\n' +
        (de > 0 ? 'Nas semanas antes da Semana ' + (de + 1) + ' ela continua como foi.\n' : '') +
        (tvDepois.length ? '🔒 Semana travada (' + tvDepois.join(', ') + ') não muda.\n' : '') +
        '\nEla some dessas semanas (não fica como férias). As folgas e os domingos das outras só mudam se você escolher recalcular.' +
        (domingos.length ? '\n\n⚠️ Ela trabalhava no domingo da Semana ' + domingos.join(', ') + ': esse domingo fica com uma pessoa a menos.' : '') +
        '\n\nDá para desfazer na aba Gerar.',
      ops,
    );
    recalcExclusao = v === 'daquiR';
    if ((v === 'daqui' || v === 'daquiR') && !(de === 0 && !tv.length)) return tiraDasDestravadas(i, livres, tvDepois, true, recalcExclusao);
    if (v !== 'daqui' && v !== 'daquiR' && v !== 'todas') return;
    /* build 337: com outro ciclo guardado, a pessoa sai por data (some das 4 semanas daqui). Apagar a linha dela
       trocava os nomes e as folgas de todas as que vêm depois nos ciclos guardados, até nos já impressos. */
    if (temOutroCiclo()) return tiraDasDestravadas(i, v === 'todas' ? weeks.map((w, wi) => wi).filter((wi) => weeks[wi].employees[i]) : livres, [], true, recalcExclusao);
    /* daqui (na Semana 1 sem trava) ou todas: exclui de vez */
    const tr = weeks.map((w, wi) => (cadTravado(w) ? wi + 1 : 0)).filter(Boolean);
    if (tr.length) return toast('🔒 Cadastro travado na Semana ' + tr.join(', ') + ': excluir tiraria a pessoa de lá também. Destrave o cadastro antes de excluir.');
  }
  if (w0.employees.length <= 1) {
    toast('O setor precisa ter pelo menos 1 colaboradora.');
    return;
  }
  const name = w0.employees[i].name;
  if (
    false &&
    !(await askConfirm(
      'Excluir ' +
        name +
        ' de ' +
        SECTORS[sel] +
        '?\n\nEla sai das 4 semanas, a numeração é refeita e as folgas' +
        (hasPdv() ? ' e os números de PDV' : '') +
        ' são recalculados. Domingos e turnos das demais ficam como estão. Você pode desfazer depois na aba Gerar.',
    ))
  )
    return;
  state.undo = {
    ...(state.undo || {}),
    [sel]: {
      at: new Date().toISOString(),
      weeks: clone(weeks),
      roster: clone((state.roster && state.roster[sel]) || []),
    },
  };
  const r = roster();
  r.splice(i, 1);
  weeks.forEach((w) => {
    if (w.employees.length > i) {
      w.employees.splice(i, 1);
      w.activeCount = w.employees.length;
      w.rotation = rotation(w.activeCount, w.shifts.length);
    }
  });
  normalize();
  if (recalcExclusao) {
    weeks.forEach((w) => balanceOffs(w, true));
    if (hasPdv()) weeks.forEach((w, wi) => assignPdvs(w, wi));
  }
  state.notice =
    name +
    ' foi excluída. ' + (recalcExclusao ? 'Folgas' + (hasPdv() ? ' e PDVs' : '') + ' recalculados.' : 'As folgas das outras ficaram como estavam.') + ' Se algum posto obrigatório do domingo ficou sem ninguém, o painel de conformidade avisa.';
  render();
  toast(name + ' excluída. Dá para desfazer na aba Gerar.', true);
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-remove]');
  if (b) removeEmployee(+b.dataset.remove);
  const v = e.target.closest('[data-volta-escala]');
  if (v) {
    /* build 273: trazer de volta quem saiu — da semana aberta em diante (semanas travadas não mudam) */
    const i = +v.dataset.voltaEscala,
      r = roster()[i],
      weeks = sector().weeks,
      de = ymd(date('domingo', state.selectedWeek));
    if (!r || !r.aus) return;
    const quer = await askEscolha(
      'Trazer ' + (week().employees[i] ? week().employees[i].name : 'ela') + ' de volta da Semana ' + (state.selectedWeek + 1) + ' em diante?\n\nSemana travada não muda. As folgas das outras só mudam se você escolher recalcular; se não, só ela ganha folgas (confira).',
      [['so', 'Trazer de volta (folgas das outras não mudam)'], ['recalc', 'Trazer e recalcular as folgas' + (hasPdv() ? ' e PDVs' : '')]],
    );
    if (!quer) return;
    snapDesfazer();
    const trav = weeks.map((w, wi) => (w.travada ? [ymd(date('domingo', wi)), ymd(date('sábado', wi))] : null)).filter(Boolean);
    const novo = [];
    r.aus.forEach((a) => {
      if (a.tipo !== 'saiu' || a.ate < de) return novo.push(a);
      if (a.de < de) novo.push({ ...a, ate: ymd(new Date(date('domingo', state.selectedWeek).getTime() - 864e5)) });
      trav.forEach(([ti, tf]) => {
        if (a.de <= tf && ti <= a.ate) novo.push({ tipo: 'saiu', de: ti < a.de ? a.de : ti, ate: tf > a.ate ? a.ate : tf });
      });
    });
    r.aus = novo;
    weeks.forEach((w, wi) => {
      if (wi < state.selectedWeek || w.travada) return;
      if (quer !== 'recalc') {
        /* só ela ganha folgas de volta; as das outras não mudam */
        const keep = state.selectedWeek, p = w.employees[i];
        state.selectedWeek = wi;
        if (p && !(p.offDays || []).length) p.offDays = offForEmp(w, p, i);
        state.selectedWeek = keep;
        return;
      }
      balanceOffs(w, true);
      if (hasPdv()) assignPdvs(w, wi);
    });
    render();
    toast((week().employees[i] ? week().employees[i].name : 'Ela') + ' voltou para a escala da Semana ' + (state.selectedWeek + 1) + ' em diante.', true);
  }
});
function addEmployee(station, nameIn, recalc = true) {
  const sel = state.selectedSector,
    weeks = sector().weeks;
  weeks.forEach((w) => normalizeWeek(w));
  const n = Math.max(...weeks.map((w) => w.employees.length));
  if (n >= 50) {
    toast('Limite de 50 colaboradoras por setor.');
    return;
  }
  state.undo = {
    ...(state.undo || {}),
    [sel]: {
      at: new Date().toISOString(),
      weeks: clone(weeks),
      roster: clone((state.roster && state.roster[sel]) || []),
    },
  };
  const r = roster();
  const nm = formataNome(nameIn);
  r[n] = {
    name: nm || 'Colaboradora ' + (n + 1),
    restricted: false,
    station: hasPosts() ? station || postKeys()[0] : undefined,
  };
  const pulou = [],
    antes = [];
  weeks.forEach((w, wi) => {
    /* build 277: cadastro por semana — a pessoa nova entra da semana aberta em diante; nas anteriores ela não aparece */
    if (wi < state.selectedWeek) return antes.push(wi + 1);
    if (cadTravado(w) || w.travada || w.employees.length > n) return pulou.push(wi + 1);
    /* semana com menos gente (alguém que entrou depois dela): completa a lista e deixa essas pessoas como "ainda não entrou" nesta semana */
    while (w.employees.length < n) {
      const k = w.employees.length,
        f = worker(k + 1, w.shifts.length);
      if (hasPosts() && r[k]) f.station = r[k].station;
      w.employees.push(f);
      if (r[k]) (r[k].aus = r[k].aus || []).push({ tipo: 'entra', de: ymd(date('domingo', wi)), ate: ymd(date('sábado', wi)) });
    }
    w.activeCount = n + 1;
    const e = worker(n + 1, w.shifts.length);
    if (hasPosts()) e.station = r[n].station;
    w.employees.push(e);
    w.rotation = rotation(w.activeCount, w.shifts.length);
  });
  normalize();
  const recebeu = (wi) => !pulou.includes(wi + 1) && !antes.includes(wi + 1);
  /* turno: o que tiver menos gente do mesmo posto */
  weeks.forEach((w, wi) => {
    if (!recebeu(wi) || !w.employees[n]) return;
    const e = w.employees[n],
      c = w.shifts.map((sh, i) => (sh.posto && sh.posto !== e.station ? Infinity : w.employees.filter((x) => x !== e && x.station === e.station && x.shift === i).length));
    e.shift = c.indexOf(Math.min(...c));
  });
  if (recalc) {
    weeks.forEach((w, wi) => recebeu(wi) && !w.travada && balanceOffs(w, true));
    if (hasPdv()) weeks.forEach((w, wi) => recebeu(wi) && !w.travada && assignPdvs(w, wi));
  } else
    weeks.forEach((w, wi) => {
      /* build 281: só a nova ganha folgas; as das outras não mudam */
      if (!recebeu(wi) || w.travada || !w.employees[n]) return;
      const keep = state.selectedWeek;
      state.selectedWeek = wi;
      w.employees[n].offDays = offForEmp(w, w.employees[n], n);
      state.selectedWeek = keep;
    });
  if (pulou.length) toast('🔒 ' + r[n].name + ' não entrou na Semana ' + pulou.join(', ') + ' (semana ou cadastro travado, ou com outra quantidade de ativas).');
  state.notice =
    r[n].name +
    ' adicionada' +
    (hasPosts() ? ' no posto ' + POST_NAMES[r[n].station] : '') +
    (state.selectedWeek > 0 ? ' da Semana ' + (state.selectedWeek + 1) + ' em diante (nas anteriores ela não aparece)' : ' nas 4 semanas') +
    (recalc ? '. Turno, folgas' + (hasPdv() ? ' e PDV' : '') + ' foram recalculados;' : '. As folgas das outras não mudaram (só as dela foram sugeridas);') + ' o domingo dela fica como "não trabalha" (use o botão do domingo). Você pode desfazer em "Gerar".';
  render();
  toast(r[n].name + ' adicionada.', true);
}
