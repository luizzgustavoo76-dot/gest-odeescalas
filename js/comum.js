/* comum.js — funções comuns da escala (salvar, folgas da semana, avisos, mensagens e perguntas)
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
function save() {} /* sem gravação no aparelho: sync.js envia para a nuvem */
function activateTab(name) {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x.dataset.tab === name));
  document.querySelectorAll('.tab-panel').forEach((x) => x.classList.toggle('active', x.dataset.panel === name));
}
/* feriado em que a loja FECHA obrigatoriamente (Natal, Ano-Novo, 1º de Maio, Páscoa) NÃO conta como folga: a pessoa precisa das folgas em outros dias;
   domingo fechado por feriado também não conta como "domingo de folga". Feriado comum (loja aberta) é dia normal. */
const diaFeriado = (key, wi = state.selectedWeek) => closedDay(key, wi);
const effOff = (e, wi = state.selectedWeek) => [
    ...e.offDays.filter((d) => !diaFeriado(d, wi)),
    ...(!e.sundayWork && !diaFeriado('domingo', wi) ? ['domingo'] : []),
  ],
  domContaFolga = (e, wi = state.selectedWeek) => !e.sundayWork && !diaFeriado('domingo', wi),
  offLimit = (e, model = week().model, wi = state.selectedWeek) =>
    Math.max(0, 2 - (domContaFolga(e, wi) ? 1 : 0)),
  sc = () => sundayPlan(week()).en;
/* dia de folga travado pela caixinha "Folga fixa" (vale para os primeiros dias marcados, até o limite da semana) */
function travada(e, dia, model = week().model) {
  return !!(e.folgaFixa && e.folgaFixa.filter((d) => !diaFeriado(d, state.selectedWeek)).slice(0, offLimit(e, model)).includes(dia));
}
function offText(e) {
  const t = offTextBase(e);
  return e.folgaFixa && e.folgaFixa.length && !/^(Férias|Atestado|Afastamento|Definir)/i.test(t) ? t + ' 🔒' : t;
}
/* build 344: no resumo do celular, as folgas sem o ano e a ausência de dias seguidos como "de … a …" */
function folgaCel(e) {
  const fora = DAYS.map((d, i) => (ausente(e, d[0]) ? i : -1)).filter((i) => i >= 0),
    seguidos = fora.length > 2 && fora[fora.length - 1] - fora[0] === fora.length - 1;
  let t = offText(e);
  if (seguidos && fora.length < 7) {
    const dia = (i) => short(date(DAYS[i][0])).slice(0, 5);
    t = t.replace(/(Férias|Atestado|Afastamento[^:]*): .*?(?= 🔒|$)/, (_, tipo) => tipo + ' de ' + dia(fora[0]) + ' a ' + dia(fora[fora.length - 1]));
  }
  return t.replace(/(\d\d\/\d\d)\/\d\d/g, '$1');
}
const cadTurno = (e) => (e.fixo !== undefined ? '<span class="cad" title="Turno fixo: não trocar">🔒</span>' : '');
function offTextBase(e) {
  /* férias/atestado na semana: aparece na impressão e no WhatsApp no lugar das folgas desses dias */
  const aus = DAYS.map((d) => ausente(e, d[0])).filter(Boolean);
  if (aus.length === 7) return AUS_TIPOS[aus[0].tipo] + ' (' + brData(aus[0].de) + ' a ' + brData(aus[0].ate) + ')';
  const nota = aus.length ? ' · ' + AUS_TIPOS[aus[0].tipo] + ': ' + DAYS.filter((d) => ausente(e, d[0])).map((d) => d[1] + ' ' + short(date(d[0])).slice(0, 5)).join(', ') : '';
  const picked = DAYS.filter((d) => !ausente(e, d[0]) && (effOff(e).includes(d[0]) || closedDay(d[0])));
  if (nota)
    return (
      (picked.length ? picked.map((d) => d[1] + ' ' + short(date(d[0]))).join(' e ') : 'sem folga nos dias de trabalho') + nota
    );
  return picked.length
    ? picked
        .map((d) => d[1] + ' ' + short(date(d[0])) + (closedDay(d[0]) && !effOff(e).includes(d[0]) ? ' (feriado)' : ''))
        .join(' e ')
    : 'Definir';
}
/* dias da semana para a impressão: folga em vermelho, domingo de folga em vermelho, domingo trabalhado em amarelo */
function chipsPrint(e, compacto) {
  return (
    '<div class="pcs">' +
    DAYS.map((d) => {
      const dd = short(date(d[0])).slice(0, 5);
      let cls = '';
      if (ausente(e, d[0])) cls = 'aus';
      else if (closedDay(d[0])) cls = 'fer';
      else if (d[0] === 'domingo') cls = e.sundayWork ? 'dom-work' : 'dom-off';
      else if (e.offDays.includes(d[0])) cls = 'off';
      if (holiday(date(d[0])) && !closedDay(d[0])) cls += ' fer-ab';
      return '<span class="pc ' + cls + '">' + d[1].replace('.', '') + ' ' + (compacto ? dd.slice(0, 2) : dd) + '</span>';
    }).join('') +
    '</div>'
  );
}
function usaPdvToggle() {
  const off = !!state.settings.semPdv;
  return `<label class="check-row usa-pdv"><input type="checkbox" id="usaPdv" ${off ? '' : 'checked'} /> <b>Usar números de PDV na escala</b></label><p class="helper">${off ? 'Desligado: a escala, a impressão, o domingo e o WhatsApp não mostram PDV, e o app não distribui nem confere PDVs. Marque para voltar a usar.' : 'Desmarque se a loja não quiser usar PDV: some da escala, da impressão, do domingo e do WhatsApp.'}</p>`;
}
function stationText(e) {
  return e.station === 'caixa' ? 'Operadora Caixa' + (hasPdv() ? ' · PDV ' + pdvN(e.pdv) : '') : POST_NAMES[e.station] || 'PDV ' + pdvN(e.pdv);
}
function sundayWorkers() {
  return week().employees.filter((e) => !closedDay('domingo') && e.sundayWork && !ausente(e, 'domingo'));
}
function issues() {
  const fixes = [];
  const list = issues0(fixes);
  list.fix = fixes;
  return list;
}
function issues0(fixes) {
  const bad = week().employees.filter((e) => !ausSemana(e) && effOff(e).length !== 2),
    list = [];
  if (bad.length)
    list.push(
      bad.length +
        ' colaboradora' +
        (bad.length === 1 ? ' está' : 's estão') +
        ' sem ' +
        neededOff() +
        ' folga' +
        (neededOff() === 1 ? '' : 's') +
        ' obrigatória' +
        (neededOff() === 1 ? '' : 's') +
        ': ' +
        bad.map((e) => e.name).join(', ') +
        '.' +
        (bad.some((e) => e.offDays.some((d) => diaFeriado(d)) || (!e.sundayWork && diaFeriado('domingo'))) ? ' Feriado com a loja fechada não conta como folga: precisa de folga em outro dia.' : ''),
    ),
      fixes[list.length - 1] = { k: 'folgas', wi: state.selectedWeek };
  const minimum = sundayMin(),
    count = sundayWorkers().length;
  if (!closedDay('domingo') && count < minimum)
    list.push('Domingo: mínimo de ' + minimum + ' colaboradoras; há ' + count + '.');
  const nomeCurto = (e) => formataNome(e.name).split(' ')[0];
  if (hasPosts()) {
    const indef = week().employees.filter((e) => e.station && normTxt(POST_NAMES[e.station] || '') === 'nao definido');
    if (indef.length)
      list.push(
        indef.map((e) => formataNome(e.name)).join(', ') + (indef.length === 1 ? ' está' : ' estão') + ' com posto "Não definido": escolha o posto na aba Equipe (ou crie o posto na aba Regras).',
      );
  }
  postoVazioNoDia(state.selectedWeek).forEach((c) => {
    list.push(
      DAYS.find((x) => x[0] === c.dia)[1].replace('.', '') + ' ' + short(date(c.dia)).slice(0, 5) + ' sem ' + POST_NAMES[c.posto] + ' o dia inteiro: ' +
        c.quem.map(nomeCurto).join(' e ') + ' folgam no mesmo dia. Uma delas precisa mudar a folga.',
    );
    fixes[list.length - 1] = { k: 'postoVazio', wi: state.selectedWeek, posto: c.posto, dia: c.dia };
  });
  interjornadaDomingo(state.selectedWeek).forEach((c) => {
    list.push(
      nomeCurto(c.e) + ': sai sábado ' + short(date('sábado', c.wi - 1)).slice(0, 5) + ' às ' + time(c.sai) + ' e entra domingo ' + short(date('domingo', c.wi)).slice(0, 5) + ' às ' + time(c.entra) +
        ' — só ' + Math.floor(c.descanso / 60) + 'h' + String(c.descanso % 60).padStart(2, '0') + ' de descanso (mínimo 11h, art. 66 da CLT). ' +
        ((t) =>
          t
            ? 'Para resolver: passar para o turno "' + t.t.nome + '" do domingo (entra ' + t.t.ini + '). O Corrigir faz isso para todas deste domingo.'
            : 'Para resolver: entrar às ' + time(c.sai + 660 - 1440) + ' no domingo, sair às ' + time(c.entra + 1440 - 660) + ' no sábado, ou trocar o domingo com uma colega do turno da manhã.')(turnoDomQueResolve(c.wi, c.i)),
    );
    fixes[list.length - 1] = { k: 'interjornada', wi: c.wi, i: c.i };
  });
  pdvRepetidos(week(), state.selectedWeek).forEach((c) => {
    list.push(
      nomeCurto(c.a) + ' e ' + nomeCurto(c.b) + ' no mesmo PDV ' + pdvN(c.pdv) + ' (' + week().shifts[c.a.shift].name + ', ' + week().shifts[c.a.shift].start + ') em ' +
        c.dias.map((d) => DAYS.find((x) => x[0] === d)[1].toLowerCase() + ' ' + short(date(d)).slice(0, 5)).join(', ') + '.',
    );
    fixes[list.length - 1] = { k: 'pdv', wi: state.selectedWeek };
  });
  compliance()
    .filter((x) => x.level === 'erro' && x.weeks.includes(state.selectedWeek))
    .forEach((x) => {
      list.push(x.text);
      if (x.fix) fixes[list.length - 1] = { k: x.fix, wi: state.selectedWeek };
    });
  erroFeriadoSemana().forEach((m) => list.push(m));
  problemasDomingo().forEach((m) => list.push(m));
  return list;
}
function sortValue(e) {
  const s = week().shifts[e.shift],
    f = week().sortField;
  if (f === 'name') return e.name.toLocaleLowerCase('pt-BR');
  if (f === 'shift') return e.shift * 2000 + mins(s.start);
  if (f === 'off') return e.offDays.map((k) => DAYS.find((d) => d[0] === k)[2]).join(',');
  if (f === 'hours') return mins(s.end);
  /* "Por posto": mesma ordem da impressão (posto, entrada, almoço; empate por nome) */
  if (f === 'station') {
    const i = postKeys().indexOf(e.station);
    return (i < 0 ? 99 : i) * 10000000 + mins(s.start) * 2000 + mins(s.lunchStart || '00:00');
  }
  return f === 'lunch' ? mins(s.lunchStart) : f === 'end' ? mins(s.end) : mins(s.start);
}
/* Ao trocar turno/posto direto na tabela, as linhas ficam onde estão (ordemFixa) até o gestor pedir para reordenar. */
let ordemFixa = null;
const chaveOrdem = () => state.selectedSector + '/' + state.selectedWeek;
function congelaOrdem() {
  ordemFixa = { chave: chaveOrdem(), ids: staff().map((e) => e.id) };
}
function soltaOrdem() {
  ordemFixa = null;
}
function staff() {
  const emps = week().employees;
  if (ordemFixa && ordemFixa.chave === chaveOrdem() && ordemFixa.ids.length === emps.length) {
    const pos = new Map(ordemFixa.ids.map((id, i) => [id, i]));
    if (emps.every((e) => pos.has(e.id))) return [...emps].sort((x, y) => pos.get(x.id) - pos.get(y.id));
  }
  ordemFixa = null;
  const dir = week().sortDirection === 'asc' ? 1 : -1;
  /* com postos: sempre agrupado por posto (igual à impressão); a coluna clicada ordena dentro de cada posto */
  const pk = hasPosts() ? postKeys() : null,
    pi = (e) => {
      const i = pk.indexOf(e.station);
      return i < 0 ? 99 : i;
    };
  return [...emps].sort(
    (a, b) =>
      (pk && week().sortField !== 'station' ? pi(a) - pi(b) : 0) ||
      (typeof sortValue(a) === 'number'
        ? dir * (sortValue(a) - sortValue(b))
        : dir * String(sortValue(a)).localeCompare(String(sortValue(b)), 'pt-BR')) || String(a.name).localeCompare(String(b.name), 'pt-BR'),
  );
}
const mark = (f) => (week().sortField === f ? (week().sortDirection === 'asc' ? '↑' : '↓') : '↕');
/* semana "realizada" = existe ponto (AFD) guardado para essa data. O que é copiado de outra semana (Copiar, Gerar) não herda a marca. */
function semanaReal(wi = state.selectedWeek) {
  const sec = sector(),
    r = sec.realizado && sec.realizado[iso(date('domingo', wi))];
  return !!(r && r.cobertos && r.cobertos.length);
}
let toastTimer,
  toastEm = 0,
  toastErroEm = 0;
let toastMudo = false;
function toast(msg, ok) {
  if (toastMudo) return;
  /* o balão vermelho de erro prevalece: uma confirmação verde que chegue logo depois não o substitui */
  /* ok === 'aviso': balão amarelo (alerta que não bloqueia) */
  const aviso = ok === 'aviso';
  if (ok && !aviso && Date.now() - toastErroEm < 1500) return;
  toastEm = Date.now();
  if (!ok || aviso) toastErroEm = toastEm;
  const t = document.getElementById('toast');
  t.style.background = aviso ? '#f0a919' : ok ? '#14845a' : '';
  t.style.color = aviso ? '#1d2433' : '';
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(
    () => {
      t.hidden = true;
    },
    ok ? 7000 : 10000,
  );
}
/* confirmação dentro do app (o navegador bloqueia confirm() em páginas incorporadas) */
/* pergunta com várias opções (botões); devolve a chave escolhida ou null */
function askEscolha(msg, opcoes, testeOk) {
  if (testeOk && window.TESTE_AUTO_OK) return Promise.resolve(testeOk);
  return new Promise((res) => {
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    ov.innerHTML =
      '<div class="ask-box" role="dialog" aria-modal="true"><p></p><div class="ask-actions ask-escolha"><button type="button" class="button outline" data-e="">Cancelar</button>' +
      opcoes.map(([k, t], n) => `<button type="button" class="button${n ? ' outline' : ''}" data-e="${k}">${escape(t)}</button>`).join('') +
      '</div></div>';
    ov.querySelector('p').textContent = msg;
    const done = (v) => {
      ov.remove();
      res(v || null);
    };
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]');
      if (b) done(b.dataset.e);
      else if (e.target === ov) done(null);
    });
    ov.addEventListener('keydown', (e) => e.key === 'Escape' && done(null));
    document.body.appendChild(ov);
    ov.querySelector('[data-e="' + opcoes[0][0] + '"]').focus();
  });
}
/* build 281: toda ação que mexe em várias folgas/semanas pergunta antes (balão com OK) */
/* build 337: hora e data digitadas. O navegador avisa "mudou" a cada tecla (digitar 08:15 virava 00:00 no primeiro 0,
   a tela era refeita e o campo perdia o foco). Aqui a mudança só segue quando a pessoa sai do campo ou aperta Enter;
   sem teclado (relógio do navegador, celular), segue depois de uma pausa curta. */
function seguraDataHora(raiz, doc) {
  const DATA_HORA = 'input[type="time"],input[type="date"]';
  let campo = null,
    teclado = false,
    relogio = 0;
  const solta = () => {
    const t = campo;
    campo = null;
    clearTimeout(relogio);
    if (t && t.isConnected) t.dispatchEvent(new Event('change', { bubbles: true }));
  };
  const soltaSeSaiu = () => campo && doc.activeElement !== campo && solta();
  const ehCampo = (t) => t && t.matches && t.matches(DATA_HORA);
  raiz.addEventListener('focusin', (e) => e.target !== campo && (teclado = false), true);
  raiz.addEventListener('pointerdown', () => (teclado = false), true);
  raiz.addEventListener(
    'keydown',
    (e) => {
      if (!ehCampo(e.target)) return;
      teclado = true;
      clearTimeout(relogio);
      if (e.key === 'Enter') solta();
    },
    true,
  );
  raiz.addEventListener(
    'change',
    (e) => {
      if (!e.isTrusted || !ehCampo(e.target)) return;
      e.stopImmediatePropagation();
      campo = e.target;
      clearTimeout(relogio);
      if (!teclado) relogio = setTimeout(solta, 1500);
      setTimeout(soltaSeSaiu, 0);
    },
    true,
  );
  /* passar da hora para o minuto também conta como "saiu" para o navegador: confere se o foco foi mesmo embora */
  raiz.addEventListener('focusout', (e) => e.target === campo && setTimeout(soltaSeSaiu, 0), true);
  window.addEventListener('pagehide', solta);
}
seguraDataHora(window, document);
function confirmaAntes(msg, fn) {
  if (window.TESTE_AUTO_OK) return Promise.resolve(fn()); /* só nos testes automáticos */
  return askConfirm(msg + '\n\nSemana travada não muda. Dá para voltar com Desfazer.').then((ok) => (ok ? fn() : toast('Nada foi alterado.', true)));
}
/* build 307: pergunta um texto dentro do app (no lugar da janelinha do navegador); devolve o texto ou null */
function askTexto(msg, exemplo) {
  return new Promise((res) => {
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    ov.innerHTML =
      '<form class="ask-box" role="dialog" aria-modal="true"><p></p><input type="text" class="ask-texto" autocomplete="off" /><div class="ask-actions"><button type="button" class="button outline" data-a="0">Cancelar</button><button type="submit" class="button" data-a="1">OK</button></div></form>';
    ov.querySelector('p').textContent = msg;
    const inp = ov.querySelector('input');
    inp.placeholder = exemplo || '';
    const done = (v) => {
      ov.remove();
      res(v);
    };
    ov.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      done(inp.value.trim() || null);
    });
    ov.addEventListener('click', (e) => {
      if (e.target.closest('[data-a="0"]') || e.target === ov) done(null);
    });
    ov.addEventListener('keydown', (e) => e.key === 'Escape' && done(null));
    document.body.appendChild(ov);
    inp.focus();
  });
}
function askConfirm(msg) {
  return new Promise((res) => {
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    ov.innerHTML =
      '<div class="ask-box" role="dialog" aria-modal="true"><p></p><div class="ask-actions"><button type="button" class="button outline" data-a="0">Cancelar</button><button type="button" class="button" data-a="1">Confirmar</button></div></div>';
    ov.querySelector('p').textContent = msg;
    const done = (v) => {
      ov.remove();
      res(v);
    };
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (b) done(b.dataset.a === '1');
      else if (e.target === ov) done(false);
    });
    ov.addEventListener('keydown', (e) => e.key === 'Escape' && done(false));
    document.body.appendChild(ov);
    ov.querySelector('[data-a="1"]').focus();
  });
}

/* impressão resumida: 1 folha para a semana e 1 folha para o domingo */
window.addEventListener('beforeprint', () => {
  try {
    const n = week().employees.length;
    document.body.dataset.dense = n > 30 ? 'xs' : n > 22 ? 's' : n > 16 ? 'm' : 'l';
  } catch (e) {}
});
window.addEventListener('afterprint', () => {
  delete document.body.dataset.dense;
});
/* impressão: tudo em 1 linha por colaboradora (folgas sem o ano) */
window.addEventListener('beforeprint', () => {
  document.querySelectorAll('#scheduleTable .c-off').forEach((td) => {
    td.dataset.full = td.innerHTML;
    td.innerHTML = td.innerHTML.replace(/(\d{1,2}\/\d{1,2})\/\d{2}(?!\d)/g, '$1');
  });
});
window.addEventListener('afterprint', () => {
  document.querySelectorAll('#scheduleTable .c-off[data-full]').forEach((td) => {
    td.innerHTML = td.dataset.full;
    delete td.dataset.full;
  });
});
