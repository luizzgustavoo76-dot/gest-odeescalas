/* telas.js — desenho das telas (render) e painéis
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
function render() {
  normalize();
  textosCct();
  restauraTravadas();
  migraFeriadosTexto();
  /* alguém volta de férias/atestado neste ciclo e ainda não foi perguntado o turno: pergunta (uma vez) */
  if (!perguntandoRetorno && !window.SEM_POPUP_RETORNO) setTimeout(() => perguntaRetornos(), 400);
  {
    const sec = sector();
    if (sec.weeks) sec.weeks.forEach((x, k) => x.realizada && !semanaReal(k) && window.afdRealizado && window.afdRealizado.restauraPlano(x));
  }
  /* uma vez: a ordem padrão da tela passa a ser "por posto" (igual à impressão); quem já tinha escolhido outra ordenação mantém */
  if (sector().weeks && hasPosts()) sector().weeks.forEach((x) => { if (!x.sortV2) { x.sortV2 = 1; if (x.sortField === 'start') { x.sortField = 'station'; x.sortDirection = 'asc'; } } });
  if (!window.SEM_MEMO_TELA) memoTela = new Map();
  const w = week(),
    name = SECTORS[state.selectedSector];
  document.getElementById('sectorSelect').value = state.selectedSector;
  atualizaDesfazer();
  {
    const nt = document.getElementById('cicloNavTxt');
    if (nt) nt.innerHTML = '<b>Ciclo ' + cicloTxt(state.baseMonday) + '</b><small>4 semanas · domingo a sábado</small>';
    mostraFecharCiclo();
  }
  document.getElementById('sectorLabel').textContent = 'PAINEL GERENCIAL · ' + name.toUpperCase();
  document.getElementById('mainTitle').textContent = 'Escala semanal · ' + name;
  document.getElementById('settingsTitle').textContent = 'Semana ' + (state.selectedWeek + 1);
  document.getElementById('weekTitle').textContent = range() + ' · Semana ' + (state.selectedWeek + 1) + (semanaReal() ? ' · 🔒 realizada (conforme o ponto)' : '');
  /* build 352: no celular a semana travada aparece só no botão e na aba, sem repetir no título */
  if (w.travada) document.getElementById('weekTitle').insertAdjacentHTML('beforeend', '<span class="so-pc"> · 🔒 travada</span>');
  {
    let lb = document.getElementById('lockWeekBtn');
    const h = document.getElementById('weekTitle');
    if (!lb && h) {
      lb = document.createElement('button');
      lb.id = 'lockWeekBtn';
      lb.type = 'button';
      h.insertAdjacentElement('afterend', lb);
    }
    if (lb) {
      lb.className = 'lock-week' + (w.travada ? ' on' : '');
      lb.innerHTML = w.travada ? '🔒 <span class="so-pc">Semana travada · </span><span class="cap">destravar</span>' : '🔓 Travar<span class="so-pc"> esta semana</span>';
      lb.title = w.travada ? 'Destravar: volta a poder mudar esta semana' : 'Travar: nada muda nesta semana (nem Gerar, Corrigir, rodízio ou ponto)';
    }
  }
  document.getElementById('activeEmployees').value = w.activeCount;
  {
    const ct = document.getElementById('cadTravaChk'),
      on = cadTravado(w);
    if (ct) ct.checked = on;
    const sec = document.querySelector('section.operators');
    if (sec) sec.classList.toggle('cad-travado', on);
    ['activeEmployees', 'decreaseActive', 'increaseActive'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.disabled = on;
    });
  }
  document.getElementById('pdvCount').value = w.pdvCount;
  {
    const pi = document.getElementById('pdvInicio');
    if (pi && document.activeElement !== pi) pi.value = pdvInicio();
  }
  document.getElementById('shiftCount').value = w.shifts.length;
  /* turnos por posto: a quantidade de turnos é de cada posto (na janela do posto) */
  document.getElementById('shiftCount').closest('.setting-block').hidden = porPosto();
  document.getElementById('weekClose').value = fechaSem();
  document.getElementById('sundayClose').value = fechaDom();
  {
    const fp = document.getElementById('feriadosPanel');
    if (fp && !fp.contains(document.activeElement)) fp.innerHTML = feriadosPanel();
  }
  document.getElementById('activeMetric').textContent = w.activeCount;
  {
    const card = document.getElementById('activeMetric').closest('.metric'),
      ks = hasPosts() ? postKeys() : [];
    let bd = document.getElementById('postBreakdown');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'postBreakdown';
      bd.className = 'post-breakdown';
      card.appendChild(bd);
    }
    card.classList.toggle('com-postos', ks.length > 0);
    bd.hidden = ks.filter((k) => w.employees.some((e) => e.station === k && !saiuDaSemana(e))).length < 2; /* com um posto só, repetiria o total */
    bd.innerHTML = ks
      .map((k) => [w.employees.filter((e) => e.station === k && !saiuDaSemana(e)).length, POST_NAMES[k]])
      .filter((x) => x[0]) /* posto sem ninguém não ocupa lugar */
      .map((x) => `<span><b>${x[0]}</b> ${x[1]}</span>`)
      .join('');
  }
  document.getElementById('shiftMetric').textContent = porPosto() ? w.shifts.length + ' (' + postKeys().length + ' postos)' : w.shifts.length;
  document.getElementById('modelMetric').textContent = w.model;
  document.getElementById('pdvMetric').textContent = w.pdvCount;
  document.getElementById('pdvMetricCard').hidden = !hasPdv();
  document.getElementById('pdvGroup').hidden = !hasPdv();
  const cb = document.querySelector('[data-complete]');
  if (cb) {
    const l = rotuloCompletar(state.selectedWeek);
    cb.innerHTML = escape(l[0]) + ' <small>' + escape(l[1]) + '</small>';
    cb.disabled = state.selectedWeek >= 3;
    const hp = document.getElementById('compHelp');
    if (hp) hp.textContent = l[2];
  }
  document.querySelectorAll('.model-button').forEach((x) => {
    /* build 297: só existe o 5x2 (o 6x1 saiu do app) */
    const sm = x.querySelector('small');
    if (sm) sm.textContent = hm(workDuration('5x2')) + ' trabalhadas · ' + hm(workDuration('5x2') * 5) + '/sem';
  });
  {
    const sairam = w.employees.map((e, i) => (saiuMesmo(e) ? i : -1)).filter((i) => i >= 0),
      foraTodas = w.employees.filter((e) => saiuDaSemana(e)).length;
    document.getElementById('operatorsTag').textContent = w.activeCount - foraTodas + ' ativas';
    let box = document.getElementById('sairamBox');
    if (!box) {
      box = document.createElement('p');
      box.id = 'sairamBox';
      box.className = 'sairam-box';
      const lst = document.getElementById('operatorsList');
      if (lst) lst.before(box);
    }
    box.hidden = !sairam.length;
    box.innerHTML = sairam.length
      ? '<b>Saíram da escala nesta semana:</b> ' +
        sairam.map((i) => `${escape(w.employees[i].name)} <button type="button" class="link-btn" data-volta-escala="${i}" ${w.travada ? 'disabled' : ''}>trazer de volta</button>`).join(' · ')
      : '';
  }
  renderWeekTabs();
  renderShifts();
  renderRotation();
  renderCoverage();
  renderSchedule();
  renderSunday();
  renderOperators();
  renderBoard();
  renderAlerts();
  renderWarning();
  renderCompliance();
  renderErrChip();
  renderOffAnalysis();
  renderResumo();
  renderGen();
  renderBackupStatus();
  renderFeriadoEscala();
  marcaTravada();
  save();
}
/* semana travada: os campos da escala ficam bloqueados na tela (não dá nem para tentar mudar) */
function marcaTravada() {
  const tr = window.soVer() || !!(week() && week().travada); /* build 363: para o RH, toda semana é só para ver */
  document.body.classList.toggle('semana-travada', tr);
  document.querySelectorAll('#scheduleTable,.operator-card,#shiftsEditor,#sundaySchedule').forEach((box) =>
    box.querySelectorAll('select,input,textarea').forEach((el) => {
      if (el.dataset.field === 'name') return;
      if (tr) {
        if (!el.disabled) {
          el.disabled = true;
          el.dataset.travaDis = '1';
        }
      } else if (el.dataset.travaDis) {
        el.disabled = false;
        delete el.dataset.travaDis;
      }
    })
  );
  /* build 261: cadastro travado — fichas inteiras (com nome e Excluir) e nome/posto na tabela */
  const ct = cadTravado();
  document.querySelectorAll('.operator-card input, .operator-card select, .operator-card button, #scheduleTable [data-field="station"], #scheduleTable [data-field="name"]').forEach((el) => {
    if (ct) {
      if (!el.disabled) {
        el.disabled = true;
        el.dataset.cadDis = '1';
      }
    } else if (el.dataset.cadDis) {
      el.disabled = false;
      delete el.dataset.cadDis;
    }
  });
}
/* etiqueta de cada semana: realizada (tem ponto), passada sem ponto, em andamento ou planejada */
function estadoSemana(i) {
  const hoje = iso(new Date()),
    ini = iso(date('domingo', i)),
    fim = iso(date('sábado', i));
  if (semanaReal(i)) return '<em class="st st-real">Realizada</em>';
  if (fim < hoje) return '<em class="st st-sem">Passada · sem ponto</em>';
  if (ini <= hoje) return '<em class="st st-and">Em andamento</em>';
  return '<em class="st st-plan">Planejada</em>';
}
function renderWeekTabs() {
  document.getElementById('periodTabs').innerHTML = [0, 1, 2, 3]
    .map(
      (i) =>
        `<button class="period-tab ${i === state.selectedWeek ? 'active' : ''}" data-week="${i}" type="button">Semana ${i + 1}${semanaReal(i) || (sector().weeks[i] && sector().weeks[i].travada) ? ' 🔒' : ''}<small>${range(i)}</small>${sector().weeks[i] && sector().weeks[i].travada ? '<em class="st st-trav">Travada</em>' : estadoSemana(i)}</button>`,
    )
    .join('');
  renderDiasSemana();
  renderWeekSticky();
}
/* barra fixa das semanas: aparece no topo quando a faixa "Semana 1, 2, 3, 4" sai da tela ao rolar; some quando ela volta a aparecer */
/* build 304: no celular, tabela larga (cobertura por horário, folgas) ganha o aviso "arraste para o lado"; some quando chega no fim */
function dicaRolagem() {
  document.querySelectorAll('.coverage-board .table-wrap').forEach((w) => {
    let d = w.previousElementSibling;
    if (!d || !d.classList.contains('rola-dica')) {
      d = document.createElement('p');
      d.className = 'rola-dica';
      d.textContent = 'Arraste a tabela para o lado para ver os outros dias →';
      w.before(d);
      w.addEventListener('scroll', () => w.classList.toggle('rola-fim', w.scrollLeft + w.clientWidth >= w.scrollWidth - 4), { passive: true });
    }
    const larga = w.scrollWidth > w.clientWidth + 4;
    w.classList.toggle('rola-lado', larga);
    d.hidden = !larga;
  });
}
addEventListener('resize', () => dicaRolagem());
const WS_PARTES = [
  ['.dashboard', 'Prévia'],
  ['#sundaySchedule', 'Domingo'],
  ['.operators', 'Cadastro'],
  ['.coverage-board:not(.off-analysis):not(.resumo-ciclo)', 'Cobertura'],
  ['#offAnalysis', 'Folgas'],
  ['#resumoCiclo', 'Resumo'],
  ['#compliancePanel', 'CLT'],
];
function renderWeekSticky() {
  let bar = document.getElementById('weekSticky');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'weekSticky';
    bar.setAttribute('aria-label', 'Semana que você está vendo');
    document.body.appendChild(bar);
    /* confere a cada rolagem (a faixa original pode ser redesenhada, então busca ela de novo) */
    const confere = () => {
      const t = document.getElementById('periodTabs');
      const on = !!(t && t.offsetParent && t.getBoundingClientRect().bottom < 0);
      bar.classList.toggle('on', on);
      if (!on) return;
      /* build 303: o erro da semana e a parte da página em que você está */
      const ec = document.getElementById('errChip'),
        we = bar.querySelector('.ws-err');
      if (we) {
        const b = ec && ec.querySelector('b');
        we.hidden = !(ec && ec.classList.contains('bad'));
        we.textContent = '! ' + (b ? b.textContent : '');
      }
      let atual = null;
      bar.querySelectorAll('[data-ws-ir]').forEach((a) => {
        const el = document.querySelector(a.dataset.wsIr),
          tem = !!(el && el.offsetParent && el.offsetHeight > 40);
        a.hidden = !tem;
        if (tem && el.getBoundingClientRect().top < 140) atual = a;
      });
      bar.querySelectorAll('[data-ws-ir]').forEach((a) => a.classList.toggle('on', a === atual));
    };
    addEventListener('scroll', confere, { passive: true });
    bar.addEventListener('click', (ev) => {
      const a = ev.target.closest('[data-ws-ir]');
      if (a) {
        const el = document.querySelector(a.dataset.wsIr);
        abreParteDe(el);
        if (el) scrollTo({ top: el.getBoundingClientRect().top + scrollY - bar.offsetHeight - 8, behavior: 'smooth' });
        return;
      }
      if (ev.target.closest('.ws-err')) document.getElementById('errChip')?.click();
    });
    /* build 305: trocar o setor pela barra fixa, sem subir a página (faz o mesmo que o seletor do topo) */
    bar.addEventListener('change', (ev) => {
      if (!ev.target.classList.contains('ws-setor')) return;
      const sel = document.getElementById('sectorSelect');
      if (!sel || sel.value === ev.target.value) return;
      sel.value = ev.target.value;
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    });
    addEventListener('resize', confere);
    bar.confere = confere;
  }
  bar.innerHTML =
    `<select class="ws-setor" aria-label="Trocar o setor">${[...(document.getElementById('sectorSelect') || { options: [] }).options].map((o) => `<option value="${escape(o.value)}"${o.value === state.selectedSector ? ' selected' : ''}${o.hidden || o.disabled ? ' hidden disabled' : ''}>${escape(o.textContent)}</option>`).join('')}</select><div class="ws-tabs">` +
    [0, 1, 2, 3]
      .map((i) => `<button class="ws-tab ${i === state.selectedWeek ? 'active' : ''}" data-week="${i}" type="button"><b>Semana ${i + 1}${semanaReal(i) || (sector().weeks[i] && sector().weeks[i].travada) ? ' 🔒' : ''}</b><small>${range(i)}</small></button>`)
      .join('') +
    '</div>' +
    '<nav class="ws-mapa" aria-label="Ir para">' +
    WS_PARTES.map(([sel, nome]) => `<button type="button" data-ws-ir="${sel}">${nome}</button>`)
      .join('') +
    '</nav>';
  bar.querySelector('.ws-setor').insertAdjacentHTML('afterend', '<button type="button" class="ws-err" hidden title="Ver os erros da semana"></button>');
  setTimeout(dicaRolagem, 0);
  /* build 234: confere depois de desenhar (medir a tela no meio do render forçava o navegador a recalcular tudo) */
  if (bar.confere) requestAnimationFrame(bar.confere);
}
function renderShifts() {
  /* build 309: carga horária fica na primeira linha, ao lado de "Quantidade de turnos" e "Domingo com vários turnos" */
  const ci = document.getElementById('cargaInfo');
  if (ci) ci.innerHTML = loadInfo();
  document.getElementById('shiftsEditor').innerHTML =
    (ci ? '' : loadInfo()) +
    '<div class="shifts-top">' +
    `<div class="auto-flags"><label class="check-row"><input type="checkbox" data-autoflag="autoAlmoco" ${autoAlmoco(week()) ? 'checked' : ''} /> Calcular horário de almoço automático <small>Os almoços dos turnos se encaixam em cascata, sempre com alguém na loja; tolerância de 5 min.</small></label><label class="check-row"><input type="checkbox" data-autoflag="autoSaida" ${autoSaida(week()) ? 'checked' : ''} /> Calcular saída automática <small>Entrada + jornada + 2h de almoço.</small></label>${hasPosts() ? `<label class="check-row pp-toggle"><input type="checkbox" data-porposto="1" ${porPosto() ? 'checked' : ''} /> <b>Turnos por posto</b> <small>Cada posto com os seus horários e almoços; os turnos gerais ficam guardados e voltam ao desmarcar.</small></label>` : ''}</div>` +
    sundayCard() +
    '</div>' +
    (porPosto()
      ? turnosPorPostoPanel()
      : '<div class="shifts-list">' +
    week()
      .shifts.map(
        (s, i) =>
          `<div class="shift-card" style="border-left-color:${escape(s.color)}"><h3>${escape(s.name)}</h3><div class="time-grid"><label>Entrada<input data-shift="${i}" data-field="start" type="time" value="${s.start}" max="${time(maxStartTol(week().model, state.selectedWeek))}" /></label><label>${autoSaida(week()) ? 'Saída calculada' : 'Saída'}<input type="time" value="${s.end}" ${autoSaida(week()) ? 'disabled' : `data-shift="${i}" data-field="end" max="${plus(fechaSem(), TOL_FECH)}"`} /></label><label>Saída para almoço<input data-shift="${i}" data-field="lunchStart" type="time" value="${s.lunchStart}" /></label>${autoAlmoco(week()) ? `<label>Retorno automático (+2h)<input type="time" value="${s.lunchEnd}" disabled /></label>` : ''}</div><p class="helper">Limite com hora extra (máx. 1h30): até ${plus(s.end, EXTRA_MAX)}.</p></div>`,
      )
      .join('') +
    '</div>');
}
function renderRotation() {
  document.getElementById('rotationPanel').innerHTML = continuaRodizioBtn() + periodoPanel() + postsPanel();
  const pp = document.getElementById('pdvPlanPanel');
  if (pp) pp.innerHTML = pdvPlanPanel();
  const up = document.getElementById('pdvUsoPanel');
  if (up) up.innerHTML = ehCaixa() ? usaPdvToggle() : '';
  const sp = document.getElementById('pdvSundayPanel');
  if (sp) sp.innerHTML = pdvSundayPanel();
  const dv = document.getElementById('domVariosPanel');
  if (dv) dv.innerHTML = domVariosPanel();
  /* build 260: os mesmos botões de levar para outras semanas + aviso de semana diferente */
  const re = document.getElementById('repEquipe');
  /* build 326: setor sem PDV não fala em PDV; Semana 1 ganha "Puxar quem falta" */
  if (re) re.innerHTML = puxaQuemFaltaBtn() + repPar('cfgEquipe', hasPdv() ? 'Quantidade e PDVs disponíveis' : 'Quantidade de colaboradoras');
  const rt = document.getElementById('repTurnos');
  if (rt) rt.innerHTML = continuaTurnosBtn() + repPar('shifts', 'Turnos e domingo');
  renderDifSemana();
  const pg = document.getElementById('prefGerarPanel');
  if (pg) pg.innerHTML = prefGerarPanel();
  /* abertura do setor fica no mesmo cartão do fechamento (Horário de funcionamento) */
  const abS = document.getElementById('abSem');
  if (abS) {
    const a = aberturaSetor();
    abS.value = a.sem;
    document.getElementById('abDom').value = a.dom;
    document.getElementById('funcSetorNome').textContent = SECTORS[state.selectedSector];
  }
}
function renderCoverage() {
  document.getElementById('coverageCards').innerHTML = week()
    .shifts.map((s, i) => {
      const n = week().employees.filter((e) => e.shift === i && !foraSemana(e)).length;
      /* turnos por posto: mostra o posto no nome e esconde turno de posto sem ninguém */
      if (s.posto && !n) return '';
      return `<div class="coverage-card"><strong><i class="shift-pill" style="background:${s.color}"></i>${s.posto ? escape(POST_NAMES[s.posto] || s.posto) + ' · ' : ''}${escape(s.name)}</strong><span>${s.start}–${s.end} · ${n} colaboradora${n === 1 ? '' : 's'}</span></div>`;
    })
    .join('');
}
function heading() {
  const fields = [
    ['name', 'Colaboradora'],
    ['shift', 'Turno'],
    ...(hasPosts() ? [['station', 'Posto']] : []),
    ['start', 'Entrada'],
    ['lunch', 'Almoço'],
    ['end', 'Saída'],
    ['off', 'Folgas com data'],
    ['hours', 'Saída máx.', 'Até que horas pode ficar fazendo hora extra (no máximo 1h30 depois da saída)'],
  ];
  return `<thead><tr>${fields.map(([f, n, dica]) => (`<th${dica ? ` title="${dica}"` : ''}><button class="sort-button" data-sort="${f}" type="button">${n} <span>${mark(f)}</span></button></th>`)).join('')}</tr></thead>`;
}
function row(e) {
  const w = week(),
    s = w.shifts[e.shift],
    i = w.employees.indexOf(e),
    ae = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  const shiftSel = `<select class="tbl-sel" data-employee="${i}" data-field="shift" ${e.fixo !== undefined ? 'disabled title="Turno fixo: desmarque \'Turno fixo\' na ficha para trocar"' : ''} aria-label="Turno de ${ae(e.name)}">${w.shifts.map((sh, k) => (sh.posto && sh.posto !== e.station ? '' : `<option value="${k}" ${k === e.shift ? 'selected' : ''}>${escape(sh.name)} · ${sh.start}</option>`)).join('')}</select><label class="fixa-tbl" title="Mantém a colaboradora neste turno em todas as semanas e no gerador"><input type="checkbox" data-employee="${i}" data-field="fixo" ${e.fixo !== undefined ? 'checked' : ''} /> Turno fixo</label>`;
  const stSel = hasPosts()
    ? `<select class="tbl-sel" data-employee="${i}" data-field="station" aria-label="Posto de ${ae(e.name)}">${postKeys()
        .map((k) => `<option value="${k}" ${k === e.station ? 'selected' : ''}>${POST_NAMES[k]}</option>`)
        .join('')}</select>`
    : '';
  const pdvSel =
    hasPdv() && e.station === 'caixa'
      ? `<select class="tbl-sel tbl-pdv" data-employee="${i}" data-field="pdv" aria-label="PDV de ${ae(e.name)}">${Array.from({ length: w.pdvCount }, (_, k) => `<option value="${k + 1}" ${k + 1 === e.pdv ? 'selected' : ''}>PDV ${pdvN(k + 1)}</option>`).join('')}</select>`
      : '';
  const dd = (k) => short(date(k)).slice(0, 5),
    ausChip = (k, rot, cls) => {
      const a = ausente(e, k);
      return a
        ? `<label class="off-chip aus ${cls}" title="${AUS_TIPOS[a.tipo]}: ${brData(a.de)} a ${brData(a.ate)}"><input type="checkbox" disabled /><span>${rot} <i>${dd(k)}</i>${cls ? `<b>${AUS_TIPOS[a.tipo].toLowerCase()}</b>` : ''}</span></label>`
        : '';
    },
    /* feriado com a loja fechada: chip verde "feriado" (não é folga); feriado comum: chip normal com contorno verde */
    ferChip = (k, rot) => {
      const h = closedDay(k) && holiday(date(k));
      return h ? `<label class="off-chip feriado" title="Feriado: ${ae(h.name)} · loja fechada (não conta como folga)"><input type="checkbox" disabled /><span>${rot} <i>${dd(k)}</i><b>feriado</b></span></label>` : '';
    },
    ferAb = (k) => {
      const h = !closedDay(k) && holiday(date(k));
      return h ? ` fer-aberto" data-fer="${ae(h.name)}` : '';
    },
    domChip = ausChip('domingo', 'Dom', 'dom')
      ? ausChip('domingo', 'Dom', 'dom')
      : ferChip('domingo', 'Dom')
      ? ferChip('domingo', 'Dom')
      : e.sundayWork
      ? `<label class="off-chip dom works" title="Trabalha no domingo: desmarque a caixa para ele virar folga"><input type="checkbox" data-sun-toggle="${i}" /><span>Dom <i>${dd('domingo')}</i><b>trabalha</b></span></label>`
      : `<label class="off-chip dom${semDomingo(e) ? ' travada' : ''}" title="${semDomingo(e) ? 'Domingo é folga fixa: não trabalha aos domingos (desmarque Folga fixa para liberar)' : 'Domingo é folga: desmarque a caixa para ele trabalhar'}"><input type="checkbox" checked ${semDomingo(e) ? 'disabled' : `data-sun-toggle="${i}"`} /><span>Dom <i>${dd('domingo')}</i><b>${semDomingo(e) ? 'folga fixa' : 'folga'}</b></span></label>`,
    chips =
      domChip +
      DAYS.filter((d) => d[0] !== 'domingo')
        .map(
          (d) =>
            ausChip(d[0], d[1].replace('.', ''), '') ||
            ferChip(d[0], d[1].replace('.', '')) ||
            `<label class="off-chip${travada(e, d[0]) ? ' travada' : ''}${ferAb(d[0])}" title="${travada(e, d[0]) ? 'Folga fixa' : 'Folga'} na ${d[0]} (${dd(d[0])})${holiday(date(d[0])) ? ' · feriado: ' + ae(holiday(date(d[0])).name) + ' (loja aberta)' : ''}"><input type="checkbox" data-employee="${i}" data-off="${d[0]}" ${e.offDays.includes(d[0]) ? 'checked' : ''} ${travada(e, d[0]) ? 'disabled' : ''} /><span>${d[1].replace('.', '')} <i>${dd(d[0])}</i></span></label>`,
        )
        .join('');
  const fora = foraSemana(e),
    aus1 = fora || ausSemana(e),
    nomeBtn = `<button class="employee-link${aus1 ? ' aus-nome' : ''}" data-jump="${e.id}" type="button"${aus1 ? ' title="Em férias / atestado nesta semana"' : ''}>${escape(e.name)}</button>${marcaFerias(e)}`;
  /* férias/atestado a semana inteira: sem turno, posto, PDV nem horários */
  if (fora)
    return `<tr class="aus-row fora"><td class="c-name">${nomeBtn}${cadTurno(e)}</td><td data-label="Turno">—</td>${hasPosts() ? `<td data-label="Posto" data-print="${ae(POST_NAMES[e.station] || '—')}">${escape(POST_NAMES[e.station] || '—')}</td>` : ''}<td data-label="Entrada">—</td><td data-label="Almoço">—</td><td data-label="Saída">—</td><td data-label="Folgas" class="c-off" data-ei="${i}" data-print="${ae(offText(e))}" data-cel="${ae(folgaCel(e))}"><div class="off-chips">${chips}</div><small class="off-count">${ausNota(e).replace(/^ · /, '')}</small></td><td data-label="Saída máx. (c/ extra)">—</td></tr>`;
  return `<tr${aus1 ? ' class="aus-row"' : ''}><td class="c-name">${nomeBtn}${cadTurno(e)}</td><td data-label="Turno"><i class="shift-pill" style="background:${s.color}"></i>${shiftSel}</td>${hasPosts() ? `<td data-label="Posto" data-print="${ae(stationText(e) + swapNote(e).replace(/<[^>]+>/g, ''))}">${stSel}${pdvSel}${swapNote(e)}</td>` : ''}<td data-label="Entrada">${s.start}</td><td data-label="Almoço">${s.lunchStart}–${s.lunchEnd}</td><td data-label="Saída">${s.end}</td><td data-label="Folgas" class="c-off" data-ei="${i}" data-print="${ae(offText(e))}" data-cel="${ae(folgaCel(e))}"><div class="off-chips">${chips}</div><small class="off-count">${e.offDays.filter((d) => !diaFeriado(d)).length}/${offLimit(e)} folga${offLimit(e) === 1 ? '' : 's'}${ausNota(e)}</small><label class="fixa-tbl" title="Trava os dias de folga marcados em todas as semanas"><input type="checkbox" data-employee="${i}" data-field="folgaFixa" ${e.folgaFixa ? 'checked' : ''} /> Folga fixa</label></td><td data-label="Saída máx. (c/ extra)">${plus(s.end, EXTRA_MAX)}</td></tr>`;
}
function renderSchedule() {
  /* quem está fora a semana inteira (férias/atestado): com postos, fica no fim do PRÓPRIO posto (com a marca de férias); sem postos, no fim da tabela */
  const L = staff().filter((e) => !saiuDaSemana(e)),
    faixas = hasPosts(),
    pk = postKeys(),
    pIdx = (e) => (pk.indexOf(e.station) < 0 ? 99 : pk.indexOf(e.station)),
    fora = (e) => (foraSemana(e) ? 1 : 0),
    ordem = faixas
      ? ordemFixa
        ? L /* ordem congelada após trocar turno: as linhas ficam onde estão */
        : [...L].sort((a, b) => pIdx(a) - pIdx(b) || fora(a) - fora(b))
      : [...L.filter((e) => !fora(e)), ...L.filter((e) => fora(e))];
  const cols = 7 + (hasPosts() ? 1 : 0);
  let atual = null;
  const linhas = ordem.map((e, k) => {
    if (!faixas) return row(e);
    let band = '';
    if (e.station !== atual) {
      atual = e.station;
      /* cada trecho seguido do mesmo posto tem a sua faixa; a contagem é de quem está trabalhando na semana */
      let n = 0;
      for (let j = k; ordem[j] && ordem[j].station === atual; j++) if (!fora(ordem[j])) n++;
      band = `<tr class="grp"><td colspan="${cols}">${escape(POST_NAMES[atual] || 'Sem posto')} · ${n} ${n === 1 ? 'pessoa' : 'pessoas'}</td></tr>`;
    }
    return band + row(e);
  });
  document.getElementById('scheduleTable').innerHTML = `${heading()}<tbody>${linhas.join('')}</tbody>`;
}
/* build 215: prévia do domingo com o mesmo cabeçalho de ordenar da prévia da semana (toque no título da coluna; de novo inverte).
   Fica gravado por semana em week().domSort = { f, dir }; enquanto não escolher, segue a ordem da prévia da semana. */
function domSortAtual() {
  const w = week(),
    validos = ['name', 'shift', 'station', 'start', 'lunch', 'end'];
  if (w.domSort && validos.includes(w.domSort.f)) return w.domSort;
  const f = validos.includes(w.sortField) ? (w.sortField === 'station' && !hasPosts() ? 'start' : w.sortField) : 'start';
  return { f, dir: w.sortDirection === 'desc' ? 'desc' : 'asc' };
}
function ordenaDomingo(list) {
  const { f, dir } = domSortAtual(),
    w = week(),
    v = (e) => {
      const pl = sundayPlan(w, e);
      if (f === 'name') return e.name.toLocaleLowerCase('pt-BR');
      if (f === 'shift') return (turnosDomingo(w) ? turnoDomDe(e.name, w) : 0) * 2000 + pl.st;
      if (f === 'station') {
        const i = postKeys().indexOf(e.station),
          p = e.station === 'caixa' && hasPdv() ? pdvsDomingo().get(e) : null;
        return (i < 0 ? 99 : i) * 10000000 + (p ? pdvN(p) : 0) * 2000 + pl.st;
      }
      if (f === 'lunch') return pl.brk ? pl.brk[0] : 99999;
      if (f === 'end') return pl.en;
      return pl.st;
    },
    s = dir === 'desc' ? -1 : 1;
  return list.slice().sort((a, b) => {
    const x = v(a),
      y = v(b);
    return (x < y ? -s : x > y ? s : 0) || a.name.localeCompare(b.name, 'pt-BR');
  });
}
function setDomSort(f) {
  const a = domSortAtual();
  week().domSort = { f, dir: a.f === f && a.dir === 'asc' ? 'desc' : 'asc' };
  render();
}
function renderSunday() {
  const list = ordenaDomingo(sundayWorkers()),
    minimum = sundayMin(),
    head = '',
    rows = list
      .map((e) => {
        const pl = sundayPlan(week(), e),
          end = time(pl.en),
          lunch = pl.brk ? time(pl.brk[0]) + '–' + time(pl.brk[1]) + ' (' + (pl.brk[1] - pl.brk[0]) + ' min)' : '—';
        return `<tr data-ei="${week().employees.indexOf(e)}"><td class="d-nome">${escape(e.name)}</td><td class="d-turno">${seletorTurnoDom(e)}</td>${hasPosts() ? `<td class="d-posto">${sundayStationText(e)}</td>` : ''}<td class="d-ent">${time(pl.st)}</td><td class="d-int">${lunch}</td><td class="d-sai">${end}</td><td class="sun-rem"><button type="button" class="remove-btn" data-sun-rem="${week().employees.indexOf(e)}" title="Tirar ${escape(e.name)} deste domingo">Remover</button></td></tr>`;
      })
      .join('');
  const columns = (ehCaixa() ? 6 : 5) + 1;
  document.getElementById('sundaySchedule').innerHTML =
    `<div class="print-brand"><img src="logo.png" alt="" /><b>${escape(SECTORS[state.selectedSector])}</b><span>Escala de domingo · ${short(date('domingo'))}</span></div><div class="section-heading"><div><p class="eyebrow">ESCALA DE DOMINGO</p><h2>Domingo · ${short(date('domingo'))}</h2><p>${SECTORS[state.selectedSector]} · mínimo de ${minimum} colaboradora${minimum === 1 ? '' : 's'}.</p></div><span class="tag">${list.length} programada${list.length === 1 ? '' : 's'}</span></div><div class="table-wrap"><table><thead><tr>${[['name', 'Colaboradora'], ['shift', 'Turno'], ...(hasPosts() ? [['station', 'Posto']] : []), ['start', 'Entrada'], ['lunch', 'Intervalo'], ['end', 'Saída']]
      .map(([f, n]) => {
        const a = domSortAtual();
        return `<th><button class="sort-button" data-dom-sort="${f}" type="button">${n} <span>${a.f === f ? (a.dir === 'asc' ? '↑' : '↓') : '↕'}</span></button></th>`;
      })
      .join('')}<th class="sun-rem"></th></tr></thead><tbody>${rows || `<tr><td colspan="${columns}">Nenhuma colaboradora programada para este domingo.</td></tr>`}</tbody></table></div><p class="table-note">${week().sunday.mode === 'dia' ? 'Domingo dia todo, com almoço de 2h' : 'Domingo até ' + week().sunday.end + ', direto e sem intervalo'}. ${cctIvai() ? 'CCT de Ivaiporã: no mínimo 1 domingo de descanso por mês para os homens e 2, alternados, para as mulheres; a folga pelo domingo trabalhado não pode cair em feriado.' : 'CCT de mercados: abono de R$ 94,00 por domingo trabalhado, além da folga semanal (confirme o valor vigente).'}</p>`;
  /* build 307: sem ninguém no domingo, uma linha só em vez da tabela vazia */
  if (!rows) {
    const tw = document.querySelector('#sundaySchedule > .table-wrap');
    if (tw) tw.outerHTML = '<p class="dom-vazio">Ninguém programada para este domingo ainda. Use "Adicionar ao domingo" logo abaixo.</p>';
  }
}
function ausNota(e) {
  const vistos = [];
  DAYS.forEach((d) => {
    const a = ausente(e, d[0]);
    if (a && !vistos.includes(a) && a.tipo !== 'saiu' && a.tipo !== 'entra') vistos.push(a);
  });
  return vistos.map((a) => ` · <b class="aus-nota">${AUS_TIPOS[a.tipo]} ${brData(a.de).slice(0, 5)} a ${brData(a.ate).slice(0, 5)}</b>`).join('');
}
const ausAbertos = new Set();
function ausBox(i) {
  const r = roster()[i] || {},
    /* build 277: saída/entrada na escala não é férias — fica fora desta lista (k = posição real em r.aus, para o Remover) */
    l = (r.aus || []).map((x, k) => ({ ...x, k })).filter((x) => x.tipo !== 'saiu' && x.tipo !== 'entra'),
    chave = state.selectedSector + ':' + i;
  return `<details class="aus-box" data-aus-i="${i}" ${ausAbertos.has(chave) ? 'open' : ''}><summary><span>Férias / atestado</span>${l.length ? `<b class="aus-qtd">${l.length} registrada${l.length === 1 ? '' : 's'}</b>` : '<small>nenhuma</small>'}</summary>${
    l.length
      ? '<ul class="aus-list">' +
        l
          .map(
            (x) =>
              `<li><b>${AUS_TIPOS[x.tipo] || 'Afastamento'}</b> ${brData(x.de)} ${x.ate >= '9999' ? 'em diante' : 'a ' + brData(x.ate)} <button type="button" class="remove-btn" data-aus-del="${i}" data-k="${x.k}">Remover</button></li>`,
          )
          .join('') +
        '</ul>'
      : ''
  }<div class="aus-form"><select data-aus-tipo aria-label="Tipo de ausência"><option value="ferias">Férias</option><option value="atestado">Atestado</option><option value="falta">Falta</option><option value="outro">Afastamento</option></select><label>De <input type="date" data-aus-de /></label><label>Até <input type="date" data-aus-ate /></label><button type="button" class="button outline" data-aus-add="${i}">Adicionar</button></div><p class="helper">Vale pelas datas, em qualquer semana. Nesses dias a pessoa sai da escala, da cobertura e do domingo, e as folgas da semana são recalculadas.</p></details>`;
}
/* lembra quais blocos estão abertos, para não fecharem quando a tela é redesenhada */
document.addEventListener(
  'toggle',
  (ev) => {
    const d = ev.target;
    if (!d.classList || !d.classList.contains('aus-box')) return;
    const chave = state.selectedSector + ':' + d.dataset.ausI;
    d.open ? ausAbertos.add(chave) : ausAbertos.delete(chave);
  },
  true,
);
/* build 303: no cadastro cada pessoa é uma linha (turno, PDV e folgas); clicar abre a ficha completa. Fica aberta até clicar de novo. */
const cartoesAbertos = new Set();
function cartaoAberto(id) {
  return cartoesAbertos.has(state.selectedSector + ':' + id);
}
function abreCartao(id, abrir) {
  const k = state.selectedSector + ':' + id;
  const card = document.getElementById('operator-' + id);
  const vai = abrir === undefined ? !cartoesAbertos.has(k) : abrir;
  vai ? cartoesAbertos.add(k) : cartoesAbertos.delete(k);
  if (!card) return;
  card.classList.toggle('fechado', !vai);
  const h = card.querySelector('.oc-head');
  if (h) h.setAttribute('aria-expanded', vai);
  const a = card.querySelector('.oc-abrir');
  if (a) a.textContent = vai ? '▴ fechar' : window.soVer() ? '▾ ver' : '▾ editar';
}
/* build 338: tocar no nome abre a ficha por cima da escala: a página não sai do lugar */
let fichaId = null,
  fichaRolagem = 0;
document.addEventListener('scroll', (ev) => { if (ev.target.classList && ev.target.classList.contains('flutua')) fichaRolagem = ev.target.scrollTop; }, true);
function poeFicha() {
  document.querySelectorAll('.operator-card.flutua').forEach((c) => c.classList.remove('flutua'));
  const c = fichaId && document.getElementById('operator-' + fichaId);
  if (fichaId && !c) fichaId = null;
  document.body.classList.toggle('com-ficha', !!c);
  let f = document.getElementById('fichaFundo');
  if (!f) {
    f = document.createElement('div');
    f.id = 'fichaFundo';
    document.body.appendChild(f);
    f.addEventListener('click', () => fechaFicha());
  }
  if (!c) return;
  c.classList.add('flutua');
  c.classList.remove('fechado');
  const h = c.querySelector('.oc-abrir');
  if (h) h.textContent = '✕';
  if (!c.querySelector('.ficha-pe')) {
    const p = document.createElement('div');
    p.className = 'ficha-pe';
    /* build 349: travada, a ficha diz o que não muda e como destravar */
    const sem = week().travada,
      cad = cadTravado(),
      trava =
        sem && cad
          ? 'Semana e cadastro travados: aqui é só para ver. Para mudar, destrave a semana ao lado das datas e desmarque "Travar cadastro".'
          : sem
            ? 'Semana travada: turno, posto e folgas são só para ver. Para mudar, destrave a semana ao lado das datas.'
            : cad
              ? 'Cadastro travado: aqui é só para ver. Para mudar, desmarque "Travar cadastro" em Colaboradoras ativas.'
              : '';
    p.innerHTML = (trava ? '<p class="ficha-trava">🔒 ' + trava + '</p>' : '') + '<span>Semana ' + (state.selectedWeek + 1) + ' · ' + range() + '</span>' + (trava ? '' : '<button type="button" class="button outline" data-ficha-troca>Trocar folga com outra pessoa</button>') + '<button type="button" class="button" data-ficha-fecha>' + (window.soVer() ? 'Fechar' : 'Pronto') + '</button>';
    c.appendChild(p);
  }
  /* cada mudança redesenha a ficha: continua no ponto em que estava */
  c.scrollTop = fichaRolagem;
}
function abreFicha(id) {
  fichaId = String(id);
  fichaRolagem = 0;
  poeFicha();
}
function fechaFicha() {
  const id = fichaId;
  fichaId = null;
  poeFicha();
  if (id) {
    const c = document.getElementById('operator-' + id);
    if (c) c.querySelector('.ficha-pe')?.remove();
    abreCartao(id, false);
  }
}
document.addEventListener(
  'click',
  (ev) => {
    if (!fichaId || !ev.target.closest) return;
    if (ev.target.closest('[data-ficha-fecha]') || (ev.target.closest('.operator-card.flutua .oc-head') && !ev.target.closest('.remove-btn'))) {
      ev.stopPropagation();
      return fechaFicha();
    }
    if (ev.target.closest('[data-ficha-troca]')) {
      const id = fichaId;
      fechaFicha();
      trocaFolga(id);
    }
  },
  true,
);
document.addEventListener('keydown', (ev) => ev.key === 'Escape' && fichaId && !document.querySelector('.ask-overlay') && fechaFicha());
function resumoCartao(e) {
  const w = week(),
    s = w.shifts[e.shift];
  const partes = [];
  if (s) partes.push(`<b>${escape(s.name)}</b> ${s.start}–${s.end}`);
  if (hasPdv() && e.station === 'caixa' && e.pdv) partes.push('PDV ' + pdvN(e.pdv));
  else if (hasPosts() && POST_NAMES[e.station]) partes.push(escape(POST_NAMES[e.station]));
  const folgas = DAYS.filter((d) => d[0] !== 'domingo' && (e.offDays || []).includes(d[0])).map((d) => d[1].replace('.', '').toLowerCase());
  partes.push((e.sundayWork ? 'trabalha dom' : 'folga dom') + (folgas.length ? ' + ' + folgas.join(', ') : ''));
  return partes.join(' · ');
}
document.addEventListener('click', (ev) => {
  const h = ev.target.closest && ev.target.closest('.oc-head');
  if (!h || ev.target.closest('button')) return;
  abreCartao(h.dataset.oc);
});
document.addEventListener('keydown', (ev) => {
  const h = ev.target.closest && ev.target.closest('.oc-head');
  if (!h || ev.target !== h || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  abreCartao(h.dataset.oc);
});
function renderOperators() {
  const w = week(),
    optionsDe = (e) => w.shifts.map((s, i) => (s.posto && s.posto !== e.station ? '' : `<option value="${i}">${escape(s.name)} · ${s.start}–${s.end}</option>`)).join(''),
    pdv = Array.from({ length: w.pdvCount }, (_, i) => `<option value="${i + 1}">PDV ${pdvN(i + 1)}</option>`).join(''),
    stations = postKeys()
      .map((k) => `<option value="${k}">${POST_NAMES[k]}</option>`)
      .join(''),
    label = neededOff() === 1 ? 'obrigatório marcar 1' : 'obrigatório marcar 2';
  document.getElementById('operatorsList').innerHTML = w.employees
    .map(
      (e, i) =>
        saiuDaSemana(e) ? '' : `<article class="operator-card${cartaoAberto(e.id) ? '' : ' fechado'}" id="operator-${e.id}"><h3 class="oc-head" data-oc="${e.id}" role="button" tabindex="0" aria-expanded="${cartaoAberto(e.id)}"><span class="oc-nome">${escape(e.name || 'Colaboradora ' + e.id)}</span><span class="oc-res">${resumoCartao(e)}</span><span class="oc-abrir">${cartaoAberto(e.id) ? '▴ fechar' : '▾ editar'}</span><button type="button" class="remove-btn" data-remove="${i}">Excluir</button></h3><div class="operator-fields"><label>Nome<input data-employee="${i}" data-field="name" value="${escape(e.name)}" /></label><label>Turno<select data-employee="${i}" data-field="shift" ${e.fixo !== undefined ? 'disabled' : ''}>${optionsDe(e)}</select></label><label class="check-row fixo-row"><input type="checkbox" data-employee="${i}" data-field="fixo" ${e.fixo !== undefined ? 'checked' : ''} /> Turno fixo <small>${e.fixo !== undefined ? '(travado nas 4 semanas)' : '(sempre neste turno)'}</small></label>${hasPosts() ? `<label>Posto<select data-employee="${i}" data-field="station">${stations}</select></label>` : ''}${hasPdv() && e.station === 'caixa' ? `<label class="pdv-pick">PDV da semana<select data-employee="${i}" data-field="pdv">${pdv}</select></label>` : ''}<fieldset class="off-days"><legend>Dias de folga <small>(${week().model === '6x1' ? 'até ' : 'marcar '}${offLimit(e)}${e.sundayWork ? '' : ' + domingo'})</small></legend><div class="days-list">${e.sundayWork ? '' : `<label><input type="checkbox" checked disabled />domingo <small>${short(date('domingo')).slice(0, 5)}</small> (folga)</label>`}${DAYS.filter(
          (d) => d[0] !== 'domingo',
        )
          .map(
            (d) =>
              `<label><input type="checkbox" data-employee="${i}" data-off="${d[0]}" ${e.offDays.includes(d[0]) ? 'checked' : ''} ${travada(e, d[0]) ? 'disabled' : ''} />${d[0]} <small>${short(date(d[0])).slice(0, 5)}</small></label>`,
          )
          .join('')}</div><label class="check-row fixo-folga"><input type="checkbox" data-employee="${i}" data-field="folgaFixa" ${e.folgaFixa ? 'checked' : ''} /> Folga fixa <small>${e.folgaFixa ? '(travada nas 4 semanas)' : '(sempre nestes dias)'}</small></label></fieldset><label>Trabalha no domingo <small>(${short(date('domingo'))})</small><select data-employee="${i}" data-field="sundayWork"><option value="false">Não</option><option value="true">Sim</option></select></label><label class="check-row restricted"><input type="checkbox" data-employee="${i}" data-field="restricted" ${e.restricted ? 'checked' : ''} /> Estudante/mãe: sem escala após 18h <small>${cctIvai() ? '(combinado da loja)' : '(CCT)'}</small></label>${ausBox(i)}</div></article>`,
    )
    .join('');
  document.querySelectorAll('[data-employee]:not([data-off])').forEach((el) => {
    const e = w.employees[+el.dataset.employee],
      f = el.dataset.field;
    el.value = String(e[f]);
  });
}
function active(e, d, at) {
  const s = week().shifts[e.shift],
    point = mins(at),
    end = d[0] === 'domingo' ? Math.min(mins(s.end), sc()) : Math.min(mins(s.end), mins(fechaSem()));
  /* feriado aberto com escala própria: presença vem da escala do feriado */
  const fa = feriadoAberto(date(d[0]));
  if (fa) {
    const ef = escFeriado(iso(date(d[0])));
    if (!ef || !ef.ok || ef.pessoas[e.name] === undefined || ausente(e, d[0])) return false;
    const m = turnoFerMin(ef.turnos[ef.pessoas[e.name]] || {});
    return point >= m.a && point < m.b && !(m.alm && point >= m.alm[0] && point < m.alm[1]);
  }
  if (closedDay(d[0]) || ausente(e, d[0])) return false;
  /* horário especial do dia (feriado até 18h, véspera até 12h...): ninguém antes da abertura nem depois do fechamento */
  const he = horarioEspecial(date(d[0]));
  if (he && (point < he.abre || point >= he.fecha)) return false;
  if (d[0] === 'domingo') {
    if (!e.sundayWork) return false;
    const pl = sundayPlan(week(), e);
    return point >= pl.st && point < pl.en && !(pl.brk && point >= pl.brk[0] && point < pl.brk[1]);
  } else if (e.offDays.includes(d[0])) return false;
  const brk = [mins(s.lunchStart), Math.min(mins(s.lunchEnd), end)];
  return point >= mins(s.start) && point < end && !(brk && point >= brk[0] && point < brk[1]);
}
function cover(d, start, end, emps) {
  const values = [],
    list = emps || week().employees;
  for (let n = mins(start); n < mins(end); n += 30) values.push(list.filter((e) => active(e, d, time(n))).length);
  return values.length ? Math.min(...values) : 0;
}
/* para o quadro: quantas estão na MAIOR PARTE da faixa (minuto a minuto) e, se o número muda dentro dela por 5 min ou mais
   (entrada, almoço, saída), o outro número e o horário (ex.: "3 até 09:06", "4 das 07:40") */
/* build 234 (velocidade): os mesmos horários de active(), mas como intervalos [início, fim) do dia — calculados uma vez por pessoa e dia */
function intervalosAtivo(e, d) {
  const s = week().shifts[e.shift];
  if (!s) return [];
  const menos = (a, b, brk) => (brk && brk[0] < brk[1] ? [[a, Math.min(b, brk[0])], [Math.max(a, brk[1]), b]] : [[a, b]]).filter((x) => x[1] > x[0]);
  const dt = date(d[0]),
    fa = feriadoAberto(dt);
  if (fa) {
    const ef = escFeriado(iso(dt));
    if (!ef || !ef.ok || ef.pessoas[e.name] === undefined || ausente(e, d[0])) return [];
    const m = turnoFerMin(ef.turnos[ef.pessoas[e.name]] || {});
    return menos(m.a, m.b, m.alm);
  }
  if (closedDay(d[0]) || ausente(e, d[0])) return [];
  const he = horarioEspecial(dt),
    corta = (l) => (he ? l.map(([a, b]) => [Math.max(a, he.abre), Math.min(b, he.fecha)]).filter((x) => x[1] > x[0]) : l);
  if (d[0] === 'domingo') {
    if (!e.sundayWork) return [];
    const pl = sundayPlan(week(), e);
    return corta(menos(pl.st, pl.en, pl.brk));
  }
  if (e.offDays.includes(d[0])) return [];
  const end = Math.min(mins(s.end), mins(fechaSem()));
  return corta(menos(mins(s.start), end, [mins(s.lunchStart), Math.min(mins(s.lunchEnd), end)]));
}
/* quantas pessoas da lista estão trabalhando em cada minuto do dia (vetor de 1440), guardado durante um render */
let cobMinCache = null;
function cobMinuto(d, list) {
  const k = d[0] + '|' + state.selectedSector + '|' + state.selectedWeek,
    c = cobMinCache && cobMinCache.list === list ? cobMinCache : (cobMinCache = { list, m: {} });
  if (c.m[k]) return c.m[k];
  const v = new Int16Array(1441);
  list.forEach((e) => intervalosAtivo(e, d).forEach(([a, b]) => {
    v[Math.max(0, a)]++;
    v[Math.min(1440, b)]--;
  }));
  for (let i = 1; i < 1441; i++) v[i] += v[i - 1];
  return (c.m[k] = v);
}
/* build 258: números dos PDVs ativos em cada faixa da cobertura por horário (operadoras que trabalham pelo menos metade da faixa, fora do almoço).
   Segunda a sábado: PDV do dia (o mesmo da "Escala do dia", com as trocas na folga da dona); domingo: PDVs do domingo. */
function pdvsDaFaixaFn(emps) {
  if (!hasPdv() || (boardPosto && boardPosto !== 'caixa')) return Object.assign(() => '', { avisos: new Set() });
  const avisos = new Set();
  const dom = pdvsDomingo(),
    porDia = {};
  DAYS.forEach((d) => {
    if (closedDay(d[0])) return (porDia[d[0]] = []);
    if (d[0] === 'domingo') return (porDia[d[0]] = sundayCaixa().filter((e) => emps.includes(e)).map((e) => ({ e, pdv: dom.get(e), dom: true })));
    const ids = new Set(emps.map((e) => e.id));
    porDia[d[0]] = pessoasDoDia(state.selectedWeek, d[0]).trab.filter((x) => x.e.station === 'caixa' && ids.has(x.e.id)).map((x) => ({ e: x.e, pdv: x.pdv, manual: x.manual }));
  });
  /* build 262: PDV fora dos "PDVs de cada turno" fica destacado e explica o motivo (trocado à mão no dia, ou mais operadoras que PDVs marcados) */
  const plano = planoPdv(week()),
    marcados = new Set(Object.values(plano).flat().map(Number)),
    temPlano = marcados.size > 0;
  const fn = (d, start, end) => {
    const a = mins(start),
      b = mins(end),
      meio = Math.max(1, (b - a) / 2),
      ativos = (porDia[d[0]] || []).filter((x) => x.pdv && intervalosAtivo(x.e, d).reduce((t, [i, f]) => t + Math.max(0, Math.min(f, b) - Math.max(i, a)), 0) >= meio),
      ns = ativos
        .map((x) => +pdvN(x.pdv))
        .filter((n, i, l) => l.indexOf(n) === i)
        .sort((x, y) => x - y);
    if (!ns.length) return '';
    const marca = (n) => {
      const xs = ativos.filter((x) => +pdvN(x.pdv) === n),
        mao = xs.find((x) => x.manual);
      if (mao) avisos.add(`PDV ${n} na ${d[1].replace('.', '').toLowerCase()}: trocado à mão para ${escape(mao.e.name.split(' ')[0])} na Escala do dia`);
      if (mao) return `<u class="pdv-fora" title="PDV ${n}: trocado à mão só neste dia para ${escape(mao.e.name)} (Escala do dia). Para voltar ao automático, abra a Escala do dia ou use Aplicar PDVs.">${n}</u>`;
      if (temPlano && !xs.some((x) => x.dom) && !marcados.has(Number(n))) {
        const t = xs[0] && week().shifts[xs[0].e.shift],
          noTurno = xs[0] ? (plano[xs[0].e.shift] || []).length : 0,
          juntas = xs[0] ? (porDia[d[0]] || []).filter((y) => y.e.shift === xs[0].e.shift).length : 0;
        avisos.add(`PDV ${n} na ${d[1].replace('.', '').toLowerCase()}: fora dos PDVs marcados (${t ? escape(t.name) + ' com ' : ''}${juntas} operadoras e ${noTurno} PDV${noTurno === 1 ? '' : 's'} marcado${noTurno === 1 ? '' : 's'})`);
        return `<u class="pdv-fora" title="PDV ${n} não está marcado em PDVs de cada turno. ${xs.map((x) => escape(x.e.name)).join(', ')}${t ? ' (' + escape(t.name) + ')' : ''}: neste dia ${juntas} operadora${juntas === 1 ? '' : 's'} desse turno trabalha${juntas === 1 ? '' : 'm'} e só ${noTurno} PDV${noTurno === 1 ? ' está marcado' : 's estão marcados'} para ele, e os PDVs dos outros turnos estão ocupados nesse horário. Marque mais um PDV para o turno ou mude uma folga para esse dia.">${n}</u>`;
      }
      return String(n);
    };
    return `<small class="cov-pdv" title="PDVs abertos nesta faixa">PDV ${ns.map((n, i) => (i < ns.length - 1 ? `<span class="junto">${marca(n)} ·</span>` : marca(n))).join(' ')}</small>`;
  };
  return Object.assign(fn, { avisos });
}
function coverDetalhe(d, start, end, emps) {
  const list = emps || week().employees,
    tempo = {},
    seq = [];
  const porMin = cobMinuto(d, list);
  for (let n = mins(start); n < mins(end); n++) {
    const c = porMin[n];
    tempo[c] = (tempo[c] || 0) + 1;
    seq.push([n, c]);
  }
  if (!seq.length) return { n: 0 };
  const n = +Object.keys(tempo).sort((a, b) => tempo[b] - tempo[a] || b - a)[0];
  /* trechos seguidos com outro número; fica o mais longo (5 min ou mais) */
  const trechos = [];
  seq.forEach(([m, c]) => {
    const t = trechos[trechos.length - 1];
    if (t && t.v === c && t.fim === m) t.fim = m + 1;
    else trechos.push({ v: c, ini: m, fim: m + 1 });
  });
  const outro = trechos.filter((t) => t.v !== n && t.fim - t.ini >= 5).sort((a, b) => b.fim - b.ini - (a.fim - a.ini) || a.v - b.v)[0];
  if (!outro) return { n };
  return { n, min: outro.v, de: time(outro.ini), ate: time(outro.fim) };
}
let modoAjuste = false,
  boardPosto = '';
/* a colaboradora cobre a faixa se o turno dela cobre todos os horários dela (fora do almoço), independente de folga */
function cobreFaixa(e, start, end) {
  const s = week().shifts[e.shift],
    fim = Math.min(mins(s.end), mins(fechaSem()));
  for (let n = mins(start); n < mins(end); n += 30) {
    if (n < mins(s.start) || n >= fim || (n >= mins(s.lunchStart) && n < Math.min(mins(s.lunchEnd), fim))) return false;
  }
  return true;
}
const ctlBtns = (attrs, folga) =>
  `<span class="oa-ctl"><button type="button" class="oa-b" ${attrs} data-dl="-1" aria-label="menos 1" title="${folga ? 'Tirar 1 folga deste dia' : 'Tirar 1 pessoa deste dia'}">−</button><button type="button" class="oa-b" ${attrs} data-dl="1" aria-label="mais 1" title="${folga ? 'Colocar mais 1 folga neste dia' : 'Colocar mais 1 pessoa neste dia'}">+</button></span>`;
const BOARD_PASSOS = [[15, '15 min'], [30, '30 min'], [60, '1 hora'], [120, '2 horas']];
function boardPasso() {
  let v = 60;
  try { v = +localStorage.getItem('bd_board_passo') || 60; } catch (_) {}
  return BOARD_PASSOS.some((p) => p[0] === v) ? v : 60;
}
function renderBoard() {
  cobMinCache = null;
  const bands = [],
    close = mins(fechaSem());
  /* começa na abertura do setor (a menor entre segunda a sábado e domingo); a 1ª faixa vai até a próxima hora cheia */
  const ab = aberturaSetor();
  /* build 248: intervalo do quadro escolhido pelo gerente (30 min, 1 h ou 2 h), guardado neste aparelho */
  const passo = boardPasso();
  for (let start = Math.min(mins(ab.sem), mins(ab.dom)), stop; start < close; start = stop) {
    stop = Math.min(Math.floor(start / passo) * passo + passo, close);
    bands.push([time(start) + '–' + time(stop), time(start), time(stop)]);
  }
  const keys = hasPosts() ? postKeys().filter((k) => week().employees.some((e) => e.station === k)) : [];
  if (boardPosto && !keys.includes(boardPosto)) boardPosto = '';
  const emps = week().employees.filter((e) => !boardPosto || e.station === boardPosto);
  document.getElementById('boardNote').textContent =
    'Segunda a sábado até ' +
    fechaSem() +
    '; domingo até ' +
    fechaDom() +
    '. O número é quantas estão na maior parte de cada faixa; quando muda dentro da faixa (entrada, almoço, saída), a linha pequena mostra o outro número e o horário. Verde indica maior cobertura e vermelho a menor.' +
    (boardPosto ? ' Mostrando só: ' + POST_NAMES[boardPosto] + '.' : '');
  const table = document.getElementById('coverageBoard'),
    wrap = table.closest('.table-wrap');
  let bar = document.getElementById('boardBar');
  if (!bar) {
    bar = document.createElement('div');
    bar.id = 'boardBar';
    bar.className = 'board-bar';
    wrap.parentNode.insertBefore(bar, wrap);
  }
  bar.innerHTML =
    (keys.length
      ? `<div class="board-chips" role="group" aria-label="Posto"><button type="button" class="chip${boardPosto ? '' : ' on'}" data-bpost="">Todos</button>${keys.map((k) => `<button type="button" class="chip${boardPosto === k ? ' on' : ''}" data-bpost="${k}">${POST_NAMES[k]}</button>`).join('')}</div>`
      : '') +
    `<div class="board-chips board-passo" role="group" aria-label="Intervalo"><span class="bp-rot">Intervalo:</span>${BOARD_PASSOS.map(([v, r]) => `<button type="button" class="chip${passo === v ? ' on' : ''}" data-bpasso="${v}">${r}</button>`).join('')}</div>` +
    `<button type="button" class="button ${modoAjuste ? 'secondary' : 'outline'} adj-toggle" data-ajuste>${modoAjuste ? 'Ajuste ligado: use + e − nas células' : 'Ajustar escala por aqui'}</button>` +
    podeTrocarPainel();
  const calcRows = () => {
    cobMinCache = null;
    const rs = bands.map(([label, start, end]) => ({
      label,
      start,
      end,
      det: DAYS.map((d) =>
        closedDay(d[0]) || (d[0] === 'domingo' && mins(start) >= sc())
          ? null
          : coverDetalhe(d, start, d[0] === 'domingo' && mins(end) > sc() ? fechaDom() : end, emps),
      ),
    }));
    rs.forEach((r) => (r.counts = r.det.map((x) => (x ? x.n : null))));
    return rs;
  };
  /* build 310: com rascunho, o quadro mostra como vai ficar (e "era N" onde muda); a escala só muda no Aplicar */
  const eraRows = calcRows(),
    temRasc = modoAjuste && cobRascAtivo();
  let rows = eraRows;
  const sim = temRasc ? cobRascSimula(() => (rows = calcRows())) : null;
  cobMinCache = null;
  bar.insertAdjacentHTML('beforeend', modoAjuste ? cobRascPainel(sim || { erros: [], mud: [] }) : '');
  const pendDe = (d, r) => {
    const g = temRasc && cobRasc.g[(boardPosto || '') + '|' + r.start + '|' + r.end];
    return g && g.delta[d[0]] ? g.delta[d[0]] : 0;
  };
  const all = rows.flatMap((r) => r.counts.filter(Number.isFinite)),
    low = Math.min(...all),
    high = Math.max(...all),
    cls = (n) =>
      n === null
        ? 'coverage-none'
        : high === low
          ? 'coverage-mid'
          : n === high
            ? 'coverage-high'
            : n === low
              ? 'coverage-low'
              : 'coverage-mid';
  /* trecho dentro da hora abaixo do menor número do quadro (contando só horas com gente); a 1ª e a última faixa ficam de fora (abertura/fechamento) */
  const lowAberto = Math.min(...all.filter((n) => n > 0)),
    ehBuraco = (x, ri, di) => {
      if (!x || x.min === undefined || !(x.min < x.n) || !(x.min < lowAberto) || ri === 0 || ri === rows.length - 1) return false;
      /* minutos de abertura/fechamento do próprio dia (domingo abre e fecha em outro horário) não contam */
      const dom = DAYS[di] && DAYS[di][0] === 'domingo',
        abre = mins(dom ? ab.dom : ab.sem),
        fecha = mins(dom ? fechaDom() : fechaSem());
      return mins(x.de) > abre && mins(x.ate) < fecha;
    };
  document.getElementById('coverageBoardHead').innerHTML =
    `<tr><th>Período</th>${DAYS.map((d) => `<th>${d[1]}<br>${short(date(d[0]))}${holidayTag(d[0])}</th>`).join('')}</tr>`;
  const pdvTag = rows !== eraRows ? Object.assign(() => '', { avisos: new Set() }) : pdvsDaFaixaFn(emps);
  document.getElementById('coverageBoardBody').innerHTML = rows
    .map(
      (r) =>
        `<tr><td>${r.label}</td>${r.counts
          .map((n, i) => {
            const d = DAYS[i];
            const x = r.det[i],
              buraco = ehBuraco(x, rows.indexOf(r), i),
              nota = x && x.min !== undefined ? `<small class="cov-nota${buraco ? ' baixa' : ''}" title="Dentro desta hora o número muda: ${x.min} das ${x.de} às ${x.ate}">${buraco ? '⚠ ' : ''}${x.min} ${x.de === r.start ? 'até ' + x.ate : 'das ' + x.de + (x.ate === r.end ? '' : ' às ' + x.ate)}</small>` : '';
            const pv = n ? pdvTag(d, r.start, r.end) : '';
            /* build 310: rascunho da cobertura: "era N" onde o número muda; "+1/−1 no rascunho" onde clicou e ainda não fecha a conta */
            const era = eraRows[rows.indexOf(r)].counts[i],
              mudou = rows !== eraRows && n !== era,
              pend = rows === eraRows ? pendDe(d, r) : 0,
              rascTxt = mudou ? `<small class="cov-era">era ${era}</small>` : pend ? `<small class="cov-era">${pend > 0 ? '+' : '−'}${Math.abs(pend)} no rascunho</small>` : '';
            return `<td class="${cls(n)}${mudou || pend ? ' cov-draft' : ''}">${n === null ? '—' : n}${nota}${rascTxt}${pv}${modoAjuste && n !== null && d[0] !== 'domingo' ? ctlBtns(`data-oa="faixa" data-day="${d[0]}" data-ini="${r.start}" data-fim="${r.end}" data-post="${boardPosto}"`) : ''}</td>`;
          })
          .join('')}</tr>`,
    )
    .join('');
  /* build 247: trecho dentro da hora com menos gente que o menor número da tabela vira alerta vermelho */
  const buracos = [];
  rows.forEach((r) =>
    r.det.forEach((x, i) => {
      if (ehBuraco(x, rows.indexOf(r), i)) buracos.push({ d: DAYS[i], x, ord: i * 10000 + mins(x.de) });
    }),
  );
  buracos.sort((a, b) => a.ord - b.ord);
  /* build 262: aviso visível (no celular não há "passar o mouse") dos PDVs fora dos marcados */
  const notaEl = document.getElementById('boardNote');
  if (notaEl) {
    let av = notaEl.parentNode.querySelector('.cov-pdv-aviso');
    const l = [...(pdvTag.avisos || [])];
    if (l.length) {
      if (!av) {
        av = document.createElement('p');
        av.className = 'cov-pdv-aviso';
        notaEl.after(av);
      }
      av.innerHTML = '⚠ ' + l.join(' · ');
    } else if (av) av.remove();
  }
  const tab = document.getElementById('coverageBoardBody').closest('table');
  let av = document.getElementById('covBuracos');
  if (!av && tab) {
    av = document.createElement('div');
    av.id = 'covBuracos';
    tab.parentElement.after(av);
  }
  if (av) {
    const quem = ehCaixa() ? 'operadora' : 'pessoa';
    av.className = 'cov-buracos';
    av.hidden = !buracos.length;
    av.innerHTML = buracos.length
      ? `<strong>⚠ Horário descoberto dentro da faixa</strong><ul>${buracos.map((b) => `<li><b>${b.d[1]} ${b.x.de}–${b.x.ate}:</b> ${b.x.min === 0 ? 'nenhuma ' + quem : 'só ' + b.x.min + ' ' + quem + (b.x.min === 1 ? '' : 's')}</li>`).join('')}</ul><small>Normalmente é almoço de várias pessoas ao mesmo tempo. Ajuste os almoços na aba Turnos ou mude uma folga.</small>`
      : '';
  }
}
function renderAlerts() {
  const box = document.getElementById('trafficAlerts');
  const panel = box.closest('.alerts-panel');
  if (panel) panel.hidden = !ehCaixa();
  if (!ehCaixa()) {
    box.innerHTML = '<p class="empty-alert">Alertas de fluxo são usados somente na Frente de Caixa.</p>';
    return;
  }
  /* build 308: horários e mínimos vêm da aba Regras (padrão em TRAFFIC, base.js) */
  box.innerHTML = periodosCriticos().map(([label, start, end, min]) => {
    if (!min) return `<article class="alert-card ok"><strong>${label} · ${start}–${end}</strong><span>Sem mínimo nesta faixa.</span><small>Ajuste na aba Regras.</small></article>`;
    const days = DAYS.filter((d) => d[0] !== 'domingo' && !closedDay(d[0]) && cover(d, start, end) < min);
    return `<article class="alert-card ${days.length ? 'critical' : 'ok'}"><strong>${label} · ${start}–${end}</strong><span>${days.length ? 'Atenção: ' + days.map((d) => d[1]).join(', ').replace(/\.?$/, '.') : 'Cobertura atende o mínimo de ' + min + '.'}</span><small>Mínimo planejado: ${min} ${min === 1 ? 'operadora' : 'operadoras'}.</small></article>`;
  }).join('');
}
/* impressão travada por erro: abre a lista e leva até ela */
function mostraErrosSemana() {
  const el = document.getElementById('scheduleWarning'),
    d = el.querySelector('details');
  if (d) d.open = true;
  abreParteDe(el);
  el.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
function renderWarning() {
  const list = issues(),
    el = document.getElementById('scheduleWarning');
  el.hidden = !list.length;
  /* lista recolhida: os mesmos erros já estão no botão vermelho do topo */
  const aberta = !!el.querySelector('details[open]');
  el.innerHTML = `<details class="erros-dobra"${aberta ? ' open' : ''}><summary>${list.length} erro${list.length === 1 ? '' : 's'} nesta semana</summary>${list.map((t, i) => '<div class="warn-line">• ' + escape(t) + fixBtn(list.fix && list.fix[i], t) + '</div>').join('')}</details>`;
}
/* guarda o estado do setor antes de uma ação grande: o botão Desfazer (topo da página) volta a ele */
/* build 353: a mudança que também troca de semana ou de setor (Gerar, Restaurar, falta pela tela Hoje) entra no
   Desfazer; sem o aviso, sync.js acha que foi só a troca de tela e a mudança ficava sem volta */
var mudancaDeVerdade = false;
function marcaMudanca() {
  mudancaDeVerdade = true;
}
function snapDesfazer() {
  marcaMudanca();
  const sel = state.selectedSector;
  state.undo = { ...(state.undo || {}), [sel]: { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) } };
}
function atualizaDesfazer() {
  const b = document.getElementById('undoTopBtn'),
    u = state.undo && state.undo[state.selectedSector];
  if (!b) return;
  b.disabled = !u;
  b.title = u ? 'Volta a última alteração grande deste setor (' + pad(new Date(u.at).getHours()) + ':' + pad(new Date(u.at).getMinutes()) + ')' : 'Nada para desfazer';
  /* build 307: fica dentro da lista do botão Desfazer */
  b.innerHTML = u ? '⟲ Voltar o setor para antes do último Gerar, Completar, Copiar ou Importar <small>' + pad(new Date(u.at).getHours()) + ':' + pad(new Date(u.at).getMinutes()) + '</small>' : '⟲ Desfazer em lote <small>nada para desfazer</small>';
}
/* Ganchos pós-desenho: tudo o que precisa rodar depois de cada render() entra em afterRender
   (barras de adicionar, painéis recolhidos, sincronização com a nuvem em sync.js etc.). */
var afterRender = [() => poeFicha()];
/* build 307: explicação longa embaixo do título fica escondida; o "?" ao lado do título mostra */
function poeAjudas() {
  document.querySelectorAll('main .section-heading, main .hero').forEach((h) => {
    const ps = [...h.querySelectorAll(':scope > div > p:not(.eyebrow):not(.validation)')].filter((p) => p.textContent.trim().length > 90);
    ps.forEach((p) => p.classList.add('ajuda-txt'));
    const t = h.querySelector('h1,h2');
    if (!ps.length || !t || t.querySelector('.ajuda-btn')) return;
    t.insertAdjacentHTML('beforeend', ' <button type="button" class="ajuda-btn" aria-expanded="false" title="O que é isto?" aria-label="O que é isto?">?</button>');
  });
}
afterRender.push(poeAjudas);
/* build 348: na Configuração da semana, as explicações ficam atrás do "?" ao lado do nome de cada opção; o que está aberto continua aberto depois de um desenho.
   Cada linha: chave, onde fica o "?" e quais textos ele mostra. Avisos e valores calculados continuam sempre à vista. */
const DOBRAS = [
    ['pdv', '.pdv-setting>label[for=pdvCount]', '.pdv-setting>.helper'],
    ['carga', '#cargaInfo .load-info>strong', '#cargaInfo .helper'],
    ['domVarios', '#domVariosPanel .check-row', '#domVariosPanel .helper'],
    ['autoAlmoco', '.auto-flags .check-row:has([data-autoflag=autoAlmoco])', '.auto-flags .check-row:has([data-autoflag=autoAlmoco])>small'],
    ['autoSaida', '.auto-flags .check-row:has([data-autoflag=autoSaida])', '.auto-flags .check-row:has([data-autoflag=autoSaida])>small'],
    ['porPosto', '.auto-flags .pp-toggle', '.auto-flags .pp-toggle>small'],
    ['modeloRod', '.rodizio-periodo>label', '.rodizio-periodo>.helper'],
    ['rodPostos', '.post-plan>label', '.post-plan>.helper'],
    ['gerar', '#genPanel>.gen-col:nth-child(1)>.setting-block>label', '#genPanel>.gen-col:nth-child(1)>.setting-block>.helper'],
    ['movimento', '#genPanel>.gen-col:nth-child(2)>.setting-block>label', '#genPanel>.gen-col:nth-child(2)>.setting-block>.helper'],
    ['ciclo', '#genPanel .ciclos-block>label', '#genPanel .ciclos-block>label+.helper,#genPanel>.gen-col:nth-child(3)>.helper'],
  ],
  dobraAberta = new Set();
function dobraAjudas() {
  DOBRAS.forEach(([chave, onde, quais]) => {
    const t = document.querySelector(onde),
      ps = document.querySelectorAll(quais),
      on = dobraAberta.has(chave);
    if (!t || !ps.length) return;
    ps.forEach((p) => {
      p.classList.add('dobra');
      p.classList.toggle('dobra-on', on);
    });
    let b = t.querySelector('.ajuda-btn');
    if (!b) {
      t.insertAdjacentHTML('beforeend', ` <button type="button" class="ajuda-btn" data-dobra="${chave}" title="O que é isto?" aria-label="O que é isto?">?</button>`);
      b = t.querySelector('.ajuda-btn');
    }
    if (b.getAttribute('aria-expanded') !== String(on)) b.setAttribute('aria-expanded', on);
  });
}
afterRender.push(dobraAjudas);
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('.ajuda-btn');
  if (!b) return;
  if (b.dataset.dobra) {
    ev.preventDefault();
    const k = b.dataset.dobra;
    dobraAberta.has(k) ? dobraAberta.delete(k) : dobraAberta.add(k);
    return dobraAjudas();
  }
  const h = b.closest('.section-heading, .hero, .tem-ajuda');
  const on = h.classList.toggle('mostra-ajuda');
  /* aba Regras: pedir a explicação de uma regra recolhida abre a regra junto */
  if (on && h.dataset.regra) abreRegra(h.dataset.regra, true);
  b.setAttribute('aria-expanded', on);
});
document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest('#addEmpBtn')) {
    const sel = document.getElementById('addEmpPost');
    const nm = document.getElementById('addEmpName');
    const st = sel ? sel.value : undefined,
      nome = nm ? nm.value : '';
    askEscolha('Adicionar ' + (nome.trim() || 'a colaboradora') + '?\n\nAs folgas das outras só mudam se você escolher recalcular. Semana travada não muda.', [['so', 'Adicionar (folgas das outras não mudam)'], ['recalc', 'Adicionar e recalcular as folgas' + (hasPdv() ? ' e PDVs' : '')]], 'recalc').then((v) => {
      if (!v) return;
      addEmployee(st, nome, v === 'recalc');
      const n2 = document.getElementById('addEmpName');
      if (n2) n2.value = '';
    });
    return;
  }
  if (e.target.closest && e.target.closest('#addSunBtn')) {
    const v = document.getElementById('addSunSel').value,
      tSel = document.getElementById('addSunTurno');
    if (v !== '' && tSel) {
      /* turno escolhido na hora de adicionar (vários turnos no domingo) */
      const w = week(),
        nome = w.employees[+v] && w.employees[+v].name,
        sec = sector();
      if (nome) {
        w.domTurnoSel = w.domTurnoSel || {};
        w.domTurnoSel[nome] = +tSel.value;
        sec.domTurnoPref = sec.domTurnoPref || {};
        sec.domTurnoPref[nome] = +tSel.value;
      }
    }
    if (v !== '') addSundayWorker(+v);
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'addEmpName') {
    e.preventDefault();
    document.getElementById('addEmpBtn').click();
  }
});

/* Painéis que recolhem/expandem (a escolha é só visual e fica guardada no aparelho) */
function painelRecolhivel(secao, botao, chave, fechadoNaPrimeira = false) {
  if (!secao || !botao) return;
  const set = (c) => {
    secao.classList.toggle('collapsed', c);
    botao.textContent = c ? 'Expandir ▾' : 'Recolher ▴';
    botao.setAttribute('aria-expanded', String(!c));
    try {
      localStorage.setItem(chave, c ? '1' : '0');
    } catch (e) {}
  };
  let c = fechadoNaPrimeira;
  try {
    const v = localStorage.getItem(chave);
    if (v !== null) c = v === '1';
  } catch (e) {}
  set(c);
  botao.addEventListener('click', () => set(!secao.classList.contains('collapsed')));
}
/* build 334: + e − das tabelas (Cobertura por horário e Análise de folgas), Aplicar e Descartar redesenham a tela e a barra do rascunho
   muda de tamanho: a tela pulava para cima/baixo e para o lado. Aqui o botão tocado (ou a tabela, no Aplicar/Descartar) volta para o
   mesmo lugar da tela antes do próximo quadro, na página e dentro da tabela que rola para o lado. */
const ANCORA_SEL = '[data-oa],[data-ajuste],[data-bpost],[data-bpasso],#cobAplicar,#cobDescartar,#rascAplicar,#rascDescartar,#decreaseActive,#increaseActive,#decreasePdv,#increasePdv';
function chaveAncora(el) {
  if (el.id === 'cobAplicar' || el.id === 'cobDescartar') return { sel: '#coverageBoard', i: 0 };
  if (el.id === 'rascAplicar' || el.id === 'rascDescartar') return { sel: '#offAnalysis .oa-unif', i: 0 };
  if (el.id) return { sel: '#' + CSS.escape(el.id), i: 0 };
  const sel = el.tagName.toLowerCase() + [...el.attributes].filter((a) => a.name.startsWith('data-')).map((a) => '[' + a.name + '="' + CSS.escape(a.value) + '"]').join('');
  return { sel, i: [...document.querySelectorAll(sel)].indexOf(el) };
}
function posAncora(k) {
  const el = document.querySelectorAll(k.sel)[Math.max(0, k.i)];
  if (!el) return null;
  const r = el.getBoundingClientRect(),
    w = el.closest('.table-wrap');
  return { el, top: r.top, left: r.left, w };
}
function seguraNoLugar(t) {
  const k = chaveAncora(t),
    p0 = posAncora(k);
  if (!p0) return;
  const corrige = () => {
    const p1 = posAncora(k);
    if (!p1) return;
    const dx = p1.left - p0.left,
      dy = p1.top - p0.top;
    if (p1.w && Math.abs(dx) >= 1) p1.w.scrollLeft += dx;
    if (Math.abs(dy) >= 1) window.scrollBy(0, dy);
  };
  /* depois de todos os cliques terem redesenhado a tela, antes de pintar */
  setTimeout(corrige, 0);
  requestAnimationFrame(() => {
    corrige();
    requestAnimationFrame(corrige); /* textos resumidos ("Saiba mais") só acertam a altura no quadro seguinte */
  });
}
document.addEventListener(
  'click',
  (ev) => {
    const t = ev.target.closest && ev.target.closest(ANCORA_SEL);
    if (t) seguraNoLugar(t);
  },
  true,
);
/* build 336: o mesmo para os campos da configuração (quantidade, turnos, domingo, caixinhas) e da ficha: o aviso "A Semana 2 está
   diferente" aparece em cima deles e empurrava a tela */
document.addEventListener(
  'change',
  (ev) => {
    const t = ev.target;
    if (t.closest && t.closest('.settings,.operator-card:not(.flutua)') && (t.id || Object.keys(t.dataset).length)) seguraNoLugar(t);
  },
  true,
);
