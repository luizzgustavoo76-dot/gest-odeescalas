/* domingos.js — domingos: turnos, quem trabalha, mínimos e ajustes
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* ===== domingo com turno próprio: "Até o meio-dia" (direto, sem intervalo) ou "Dia todo" (com almoço, como nos dias normais) ===== */
function normSunday(sd, model, wi) {
  sd = sd && typeof sd === 'object' ? sd : {};
  const ok = (v) => /^\d{2}:\d{2}$/.test(v || ''),
    mode = sd.mode === 'dia' ? 'dia' : 'meio';
  const out = {
    mode,
    start: ok(sd.start) ? sd.start : mode === 'dia' ? '07:00' : '07:40',
    end: ok(sd.end) ? sd.end : '12:00',
    lunchStart: ok(sd.lunchStart) ? sd.lunchStart : '11:00',
  };
  if (mode === 'dia') {
    out.lunchEnd = plus(out.lunchStart, 120);
    if (!ok(sd.end)) out.end = plus(out.start, workDuration(model, wi) + 120);
  }
  return out;
}
function sundayPlan(w, e) {
  /* vários turnos no domingo: cada pessoa no turno dela */
  const dt = e && turnosDomingo(w);
  if (dt && dt.length) {
    const t = dt[turnoDomDe(e.name, w)] || dt[0],
      m = turnoFerMin(t);
    return { st: m.a, en: m.b, len: m.b - m.a, brk: m.alm, work: m.trab, nome: t.nome };
  }
  const sd = w.sunday || normSunday(null, w.model, 0),
    st = mins(sd.start),
    en = mins(sd.end);
  if (sd.mode === 'dia') {
    const ls = mins(sd.lunchStart),
      le = mins(sd.lunchEnd);
    return { st, en, len: en - st, brk: [ls, le], work: en - st - (le - ls) };
  }
  return { st, en, len: en - st, brk: null, work: Math.max(0, en - st) };
}

/* ===== Vários turnos no domingo =====
   Turnos POR DOMINGO: semana.domTurnos = [{ nome, ini, fim, alm }] (o balão tem "Salvar e replicar nos próximos domingos").
   Quem fica em cada turno: semana.domTurnoSel[nome]; se não escolheu nesse domingo, vale o último turno dela (sector().domTurnoPref[nome])
   (quem fez a manhã volta na manhã no próximo domingo). Sem turnos cadastrados, vale o horário único do domingo. */
/* opcional por setor (build 207): chave "Domingo com vários turnos" na aba Regras, desligada no padrão.
   Setor que já tinha turnos de domingo salvos fica ligado sozinho. Desligado, os turnos guardados são ignorados
   (o domingo volta ao horário único) e voltam se ligar de novo. */
/* build 259: a chave passa a ser de CADA SEMANA (semana.domVarios). Semana que ainda não tem a sua segue a chave antiga do setor.
   "Replicar turnos nas outras semanas" leva a chave e os turnos do domingo junto. */
function betaDomTurnos(s = sector(), w = null) {
  if (!s) return false;
  if (s.domVarios === undefined) s.domVarios = !!((Array.isArray(s.domTurnos) && s.domTurnos.length) || (s.weeks || []).some((w) => Array.isArray(w.domTurnos) && w.domTurnos.length));
  const ws = s.weeks || [],
    ww = w || ws[state.selectedWeek] || ws[0];
  return ww && ww.domVarios !== undefined ? !!ww.domVarios : !!s.domVarios;
}
const algumDomVarios = (s = sector()) => !!s && (s.weeks || []).some((w) => betaDomTurnos(s, w));
/* ===== build 210: abertura do setor (segunda a sábado e domingo), cada setor com a sua; o fechamento continua da loja toda =====
   sector().abertura = { sem, dom }. Contas antigas: começa igual à entrada do 1º turno e ao início do domingo de hoje (nada muda sozinho). */
function aberturaSetor(s = sector()) {
  if (!s) return { sem: '07:00', dom: '07:00' };
  if (!s.abertura || !s.abertura.sem || !s.abertura.dom) {
    const ws = s.weeks || [],
      w = ws[state.selectedWeek] || ws[0];
    const sem = w && Array.isArray(w.shifts) && w.shifts.some((x) => x && x.start) ? time(Math.min(...w.shifts.filter((x) => x && x.start).map((x) => mins(x.start)))) : '07:00',
      dom = w ? time(Math.min(mins((w.sunday && w.sunday.start) || '07:40'), ...(Array.isArray(w.domTurnos) ? w.domTurnos.map((t) => mins(t.ini)) : []))) : '07:40';
    s.abertura = { sem: (s.abertura && s.abertura.sem) || sem, dom: (s.abertura && s.abertura.dom) || dom };
  }
  return s.abertura;
}
/* muda a abertura e leva junto quem abria no horário antigo (da semana aberta em diante) */
function acompanhaAbertura(campo, antes, depois) {
  const a = mins(antes),
    d = mins(depois) - a;
  let semanas = 0;
  if (!d) return 0;
  sector().weeks.forEach((w, k) => {
    if (k < state.selectedWeek || !w || w.realizada || w.travada) return;
    let mexeu = false;
    if (campo === 'sem' && Array.isArray(w.shifts)) {
      w.shifts.forEach((x) => (!x.end || !x.lunchEnd) && x.start && x.lunchStart && sync(x, w.model, k, w));
      w.shifts.forEach((x) => {
        if (mins(x.start) !== a) return;
        x.start = plus(x.start, d);
        x.lunchStart = plus(x.lunchStart, d);
        if (!autoSaida(w)) x.end = plus(x.end, d);
        sync(x, w.model, k, w);
        mexeu = true;
      });
      if (mexeu) {
        fitShifts(w, k);
        if (gapOf(w)) autoLunch(w, k, 0);
      }
    } else if (campo === 'dom') {
      const fecha = mins(fechaDom());
      if (w.sunday && w.sunday.start && mins(w.sunday.start) === a) {
        w.sunday.start = plus(w.sunday.start, d);
        if (w.sunday.lunchStart) w.sunday.lunchStart = plus(w.sunday.lunchStart, d);
        if (w.sunday.end) w.sunday.end = time(Math.min(mins(w.sunday.end) + d, fecha));
        mexeu = true;
      }
      (Array.isArray(w.domTurnos) ? w.domTurnos : []).forEach((t) => {
        if (mins(t.ini) !== a) return;
        t.ini = plus(t.ini, d);
        t.fim = time(Math.min(mins(t.fim) + d, fecha));
        if (t.alm) t.alm = plus(t.alm, d);
        mexeu = true;
      });
    }
    if (mexeu) semanas++;
  });
  return semanas;
}
/* build 240: preferências do Gerar (por setor) */
function prefGerarPanel() {
  const fs = folgasSeparadas(),
    ac = autoCorrigir(),
    di = domingosIguais();
  return `<label class="check-row"><input type="checkbox" id="prefFolgasSep" ${fs ? 'checked' : ''} /> <b>Folgas não seguidas</b></label><p class="helper">Ao sortear (Gerar, Sugerir folgas, Corrigir), o app tenta não colocar as folgas da pessoa uma do lado da outra (ex.: segunda e terça, ou sábado e o domingo seguinte). Folga fixa, cobertura dos postos e quem não folga junto vêm antes; se não houver outro jeito, ele junta, sem dar erro. Você pode juntar à mão quando quiser.</p>
  <label class="check-row"><input type="checkbox" id="prefAutoCorrigir" ${ac ? 'checked' : ''} /> <b>Corrigir sozinho ao Gerar</b></label><p class="helper">${ac ? 'Ligado: no fim do Gerar e do ciclo novo o app faz o "Corrigir todos" sozinho e avisa só o que não teve jeito.' : 'Desligado: o Gerar monta a escala e só avisa o que ficou fora da regra; você corrige um por um (ou "Corrigir todos") na caixinha de erros.'} Os domingos da CCT e os dias seguidos continuam sendo acertados na montagem.</p>
  <label class="check-row"><input type="checkbox" id="prefDomIguais" ${di ? 'checked' : ''} /> <b>Domingos divididos por igual</b></label><p class="helper">Ao escolher quem trabalha no domingo (Gerar e ciclo novo), entra primeiro quem trabalhou menos domingos, somando os ciclos guardados deste setor. Se alguém ficou com 2 ou mais domingos a mais que uma colega do mesmo posto, o app troca, sempre sem domingo seguido e sem passar de 2 no mês.</p>
  <p class="helper">Vale para este setor. Nada muda na escala já montada: só no próximo Gerar.</p>`;
}
function domVariosPanel() {
  const on = betaDomTurnos();
  return `<label class="check-row"><input type="checkbox" id="domVarios" ${on ? 'checked' : ''} /> <b>Domingo com vários turnos</b></label><p class="helper">Vale só para a Semana ${state.selectedWeek + 1}. Os botões "Turnos e domingo" (embaixo dos turnos) levam esta escolha e os turnos do domingo para as outras semanas. ${
    on
      ? 'Ligado: cada domingo pode ter vários turnos (botão "Turnos deste domingo" na escala do domingo), o Gerar distribui as pessoas nos turnos, a impressão mostra a coluna Turno e a semana avisa turno abaixo do mínimo e hora sem ninguém.'
      : 'Desligado: o domingo tem um horário só para todo mundo. Ligue se este setor precisa dividir o domingo em turnos (ex.: manhã e tarde).'
  }</p>`;
}
function turnosDomingo(w = week()) {
  if (!w || !betaDomTurnos(sector(), w)) return null;
  const s = sector();
  /* versão anterior guardava os turnos no setor (iguais em todos os domingos): passa para cada semana */
  if (Array.isArray(s.domTurnos) && s.domTurnos.length) {
    s.weeks.forEach((x) => !x.domTurnos && (x.domTurnos = JSON.parse(JSON.stringify(s.domTurnos))));
    delete s.domTurnos;
  }
  const t = w.domTurnos;
  return Array.isArray(t) && t.length ? t : null;
}
function turnoDomDe(nome, w = week()) {
  const n = (turnosDomingo(w) || []).length,
    sel = w && w.domTurnoSel && w.domTurnoSel[nome],
    p = Number.isInteger(sel) ? sel : (sector().domTurnoPref || {})[nome];
  return Number.isInteger(p) && p < n ? p : 0;
}
/* build 203: quem fecha no sábado e trabalha no domingo vai, só naquele domingo, para o turno de domingo que entra
   depois de 11h de descanso (art. 66 da CLT): o turno que entra mais cedo entre os que dão 11h (com 2 turnos, é o da tarde).
   Grava como a escolha daquele domingo (semana.domTurnoSel), igual a escolher no painel; o turno lembrado da pessoa não muda.
   Não mexe no sábado, nas folgas nem em quem trabalha no domingo. Devolve true se a pessoa ficou sem problema de descanso. */
function ajustaTurnoDomDescanso(wi, i) {
  const weeks = sector().weeks,
    w = weeks[wi],
    ant = weeks[wi - 1],
    e = w && w.employees[i],
    dt = turnosDomingo(w);
  if (!dt || dt.length < 2 || !e) return false;
  const a = ant && ant.employees[i];
  if (!e.sundayWork || ausente(e, 'domingo', wi) || closedDay('domingo', wi) || !a || closedDay('sábado', wi - 1) || !worksOn(a, 'sábado', wi - 1) || !ant.shifts[a.shift]) return true;
  const sai = mins(ant.shifts[a.shift].end);
  if (1440 - sai + turnoFerMin(dt[turnoDomDe(e.name, w)]).a >= 660) return true;
  const c = turnoDomQueResolve(wi, i);
  if (!c) return false;
  w.domTurnoSel = w.domTurnoSel || {};
  w.domTurnoSel[e.name] = c.k;
  return true;
}
/* turno de domingo que dá 11h de descanso depois do sábado (o que entra mais cedo entre eles), sem mexer em nada: { k, t } ou null */
function turnoDomQueResolve(wi, i) {
  const weeks = sector().weeks,
    w = weeks[wi],
    ant = weeks[wi - 1],
    e = w && w.employees[i],
    a = ant && e && ant.employees[i],
    dt = w && turnosDomingo(w);
  if (!dt || dt.length < 2 || !a || !ant.shifts[a.shift]) return null;
  const sai = mins(ant.shifts[a.shift].end);
  return (
    dt
      .map((t, k) => ({ k, t, m: turnoFerMin(t) }))
      .filter((x) => 1440 - sai + x.m.a >= 660 && !(e.restricted && x.m.b > 1080))
      .sort((x, y) => x.m.a - y.m.a)[0] || null
  );
}
/* roda em todas as semanas a partir de "desde" (semanas travadas e as que vieram do ponto não mudam); devolve quantas pessoas mudaram de turno */
function ajustaTurnosDomDescanso(desde = 0) {
  if (!algumDomVarios()) return 0;
  let n = 0;
  sector().weeks.forEach((w, wi) => {
    if (wi < desde || w.travada || w.realizada || !turnosDomingo(w)) return;
    w.employees.forEach((e, i) => {
      const antes = turnoDomDe(e.name, w);
      ajustaTurnoDomDescanso(wi, i);
      if (turnoDomDe(e.name, w) !== antes) n++;
    });
  });
  return n;
}
/* distribui quem trabalha no domingo pelos turnos do domingo: cumpre o mínimo de cada turno, divide cada posto entre
   os turnos e, quando dá, mantém a pessoa no último turno que fez; respeita 11h de descanso depois do sábado e a
   restrição de quem não pode passar das 18h. Domingos travados ou já realizados não mudam. */
function distribuiDomingo(wi) {
  const weeks = sector().weeks,
    w = weeks[wi];
  if (!w || w.travada || w.realizada) return 0;
  const dt = turnosDomingo(w);
  if (!dt || dt.length < 2 || closedDay('domingo', wi)) return 0;
  const ant = weeks[wi - 1],
    quem = w.employees.filter((e) => e.sundayWork && !ausente(e, 'domingo', wi));
  if (!quem.length) return 0;
  const tm = dt.map((t) => turnoFerMin(t)),
    sai = (e) => {
      const i = w.employees.indexOf(e),
        a = ant && ant.employees[i];
      return a && worksOn(a, 'sábado', wi - 1) && ant.shifts[a.shift] ? mins(ant.shifts[a.shift].end) : null;
    },
    podeT = (e, k) => {
      const s = sai(e);
      if (s !== null && 1440 - s + tm[k].a < 660) return false;
      if (e.restricted && tm[k].b > 1080) return false;
      return true;
    },
    cnt = dt.map(() => 0),
    porPosto = {},
    pref = sector().domTurnoPref || {};
  const ordem = quem.slice().sort((a, b) => dt.filter((_, k) => podeT(a, k)).length - dt.filter((_, k) => podeT(b, k)).length);
  const sel = {};
  /* 1º: uma pessoa em cada turno (para não ficar hora sem ninguém), depois os mínimos, nível por nível */
  const maxMin = Math.max(1, ...dt.map((t) => +t.min || 0));
  for (let lvl = 1; lvl <= maxMin; lvl++)
    dt.forEach((t, k) => {
      if (cnt[k] >= lvl || (lvl > 1 && lvl > (+t.min || 0))) return;
      const livres = ordem.filter((x) => sel[x.name] === undefined && podeT(x, k));
      const pe = livres.find((x) => pref[x.name] === k) || livres[0];
      if (!pe) return;
      sel[pe.name] = k;
      cnt[k]++;
      const ps = hasPosts() ? pe.station : '_';
      porPosto[ps] = porPosto[ps] || dt.map(() => 0);
      porPosto[ps][k]++;
    });
  /* 2º: o resto, dividindo cada posto entre os turnos (preferindo o último turno da pessoa) */
  ordem.forEach((e) => {
    if (sel[e.name] !== undefined) return;
    const ps = hasPosts() ? e.station : '_';
    porPosto[ps] = porPosto[ps] || dt.map(() => 0);
    let best = -1,
      bc = Infinity;
    dt.forEach((_, k) => {
      if (!podeT(e, k)) return;
      const c = porPosto[ps][k] * 100 + cnt[k] * 10 + (pref[e.name] === k ? -5 : 0);
      if (c < bc) (bc = c), (best = k);
    });
    if (best < 0) best = Number.isInteger(pref[e.name]) && pref[e.name] < dt.length ? pref[e.name] : 0;
    sel[e.name] = best;
    cnt[best]++;
    porPosto[ps][best]++;
  });
  w.domTurnoSel = sel;
  return quem.length;
}
/* problemas do domingo com vários turnos: turno abaixo do mínimo e horas com a loja aberta sem ninguém */
function problemasDomingo(wi = state.selectedWeek) {
  const w = sector().weeks[wi],
    dt = turnosDomingo(w),
    out = [];
  if (!dt || closedDay('domingo', wi)) return out;
  const quem = w.employees.filter((e) => e.sundayWork && !ausente(e, 'domingo', wi));
  if (!quem.length) return out;
  const dia = short(date('domingo', wi)).slice(0, 5);
  dt.forEach((t, k) => {
    const n = quem.filter((e) => turnoDomDe(e.name, w) === k).length,
      min = +t.min || 0;
    if (n < min) out.push('Domingo ' + dia + ': turno "' + t.nome + '" com ' + n + ' pessoa' + (n === 1 ? '' : 's') + ' (mínimo ' + min + ').');
  });
  const ini = Math.min(...dt.map((t) => mins(t.ini))),
    fim = Math.min(mins(fechaDom()), Math.max(...dt.map((t) => mins(t.fim)))),
    vazio = [];
  for (let p = ini; p < fim; p += 30) {
    const n = quem.filter((e) => {
      const m = turnoFerMin(dt[turnoDomDe(e.name, w)] || {});
      return p >= m.a && p < m.b && !(m.alm && p >= m.alm[0] && p < m.alm[1]);
    }).length;
    if (!n) vazio.push(p);
  }
  if (vazio.length) {
    const faixas = [];
    vazio.forEach((p) => {
      const u = faixas[faixas.length - 1];
      if (u && u[1] === p) u[1] = p + 30;
      else faixas.push([p, p + 30]);
    });
    out.push('Domingo ' + dia + ': loja aberta sem ninguém ' + faixas.map(([a, b]) => 'das ' + time(a) + ' às ' + time(b)).join(', ') + '. Mude o turno de alguém ou ajuste os turnos do domingo.');
  }
  return out;
}
function seletorTurnoDom(e) {
  const dt = turnosDomingo();
  /* build 217/219: igual à prévia da semana — "Turno N" (numerado, igual aos cartões) e, do lado, a entrada (ex.: "Turno 1 · 07:40") */
  /* bolinha colorida do turno (mesmas cores dos turnos da semana), como na prévia da semana */
  const pill = (k) => `<i class="shift-pill" style="background:${COLORS[k % COLORS.length]}"></i>`;
  if (!dt || dt.length < 2) return pill(0) + (dt ? 'Turno 1 · ' + dt[0].ini : 'Domingo · ' + time(sundayPlan(week(), e).st));
  const cur = turnoDomDe(e.name);
  return pill(cur) + `<select class="tbl-sel dom-turno" data-dom-turno="${escape(e.name)}" aria-label="Turno de domingo de ${escape(e.name)}">${dt.map((t, i) => `<option value="${i}" ${i === cur ? 'selected' : ''}>Turno ${i + 1} · ${t.ini}</option>`).join('')}</select>`;
}
function lojaDomingo() {
  const sd = week().sunday || {};
  const abre = mins(aberturaSetor().dom),
    fecha = mins(fechaDom());
  return { abre, fecha };
}
function problemasTurnoDom(t) {
  const m = turnoFerMin(t),
    { fecha } = lojaDomingo(),
    out = [],
    max = workDuration(week().model, state.selectedWeek) + 90;
  if (!(m.b > m.a)) out.push('saída antes da entrada');
  if (m.b > fecha) out.push('passa do fechamento de domingo (' + time(fecha) + ', aba Regras)');
  if (m.b - m.a > 360 && !t.alm) out.push('mais de 6h: precisa de almoço');
  if (m.alm && (m.alm[0] < m.a + 60 || m.alm[1] > m.b - 60)) out.push('almoço fora do turno');
  if (m.trab > max) out.push('passa de ' + hm(max) + ' de trabalho');
  return out;
}
function modeloDomingo(modo, abre, fecha, nAlm = 3) {
  const span = fecha - abre,
    work = workDuration(week().model, state.selectedWeek),
    r30 = (x) => Math.round(x / 30) * 30;
  if (modo === 'um' || span <= 360) return [{ nome: span <= 360 ? 'Domingo (direto)' : 'Domingo', ini: time(abre), fim: time(fecha), alm: span > 360 ? time(r30(abre + 240)) : '' }];
  if (modo === 'duas') {
    if (span <= 720) {
      const meio = abre + Math.round(span / 2 / 5) * 5;
      return [
        { nome: 'Manhã', ini: time(abre), fim: time(meio), alm: '' },
        { nome: 'Tarde', ini: time(meio), fim: time(fecha), alm: '' },
      ];
    }
    const dur = Math.min(work + ALM_FER, span),
      a1 = r30(abre + 240),
      ini2 = fecha - dur,
      a2 = Math.min(fecha - 60 - ALM_FER, Math.max(ini2 + 60, a1 + ALM_FER));
    return [
      { nome: 'Abertura', ini: time(abre), fim: time(abre + dur), alm: time(a1) },
      { nome: 'Fechamento', ini: time(ini2), fim: time(fecha), alm: time(a2) },
    ];
  }
  const fim = Math.min(fecha, abre + work + ALM_FER),
    out = [];
  for (let k = 0; k < nAlm; k++) {
    const al = r30(abre + 240) + k * 60;
    if (al + ALM_FER > fim - 60) break;
    out.push({ nome: 'Dia inteiro · almoço ' + time(al), ini: time(abre), fim: time(fim), alm: time(al) });
  }
  return out.length ? out : modeloDomingo('um', abre, fecha);
}
function abreTurnosDomingo() {
  const loja0 = lojaDomingo(),
    atual = turnosDomingo();
  const rasc = {
    modo: week().domModo || (atual && atual.length ? 'livre' : 'um'),
    abre: atual && atual.length ? Math.min(...atual.map((t) => mins(t.ini))) : loja0.abre,
    turnos: atual && atual.length ? JSON.parse(JSON.stringify(atual)) : modeloDomingo('um', loja0.abre, loja0.fecha),
  };
  const ov = document.createElement('div');
  ov.className = 'ask-overlay';
  ov.innerHTML = '<div class="ask-box fer-box" role="dialog" aria-modal="true" aria-label="Turnos do domingo"></div>';
  const box = ov.querySelector('.fer-box'),
    fecha = loja0.fecha;
  const desenha = () => {
    const probs = rasc.turnos.map(problemasTurnoDom),
      modos = [
        ['um', 'Um turno só', 'Todo mundo no mesmo horário (como era antes).'],
        ['duas', '2 equipes', 'Uma equipe abre e outra fecha (manhã e tarde).'],
        ['inteiro', 'Todos o dia inteiro', 'Mesmo horário, com almoço escalonado em horários diferentes.'],
        ['livre', 'Personalizado', 'Monte os turnos como quiser (até meio-dia, dia inteiro…).'],
      ];
    box.innerHTML = `<h3>Turnos do domingo ${short(date('domingo'))} · ${escape(SECTORS[state.selectedSector])}</h3><p class="helper">Abertura <input type="time" id="domAbre" value="${time(rasc.abre)}"> · fechamento ${time(fecha)} (aba Regras). Até 6h: sem almoço; mais de 6h: almoço de 2h. Vale para este domingo; use "Salvar e replicar" para levar os mesmos turnos aos próximos domingos. Quem fica em cada turno você escolhe no painel "Escala de domingo" de cada semana.</p>
<div class="setting-block fer-bloco"><label>Modelo de turno</label><div class="model-toggle fer-modos" role="radiogroup">${modos.map(([k, n]) => `<label class="model-button fer-modo${rasc.modo === k ? ' active on' : ''}"><input type="radio" name="domModo" value="${k}" ${rasc.modo === k ? 'checked' : ''}>${n}</label>`).join('')}</div><p class="helper">${modos.find((m) => m[0] === rasc.modo)[2]}</p></div>
${rasc.modo === 'inteiro' ? `<label class="fer-nalm">Horários de almoço (leque) <select id="domNAlm">${[1, 2, 3, 4].map((n) => `<option ${rasc.turnos.length === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>` : ''}
<div class="fer-cards">${rasc.turnos
      .map((t, i) => {
        const comAlm = mins(t.fim) - mins(t.ini) > 360 || t.alm;
        return `<div class="shift-card fer-card${probs[i].length ? ' fer-card-erro' : ''}"><div class="fer-card-top"><span class="fer-tnome fer-tnome-fixo">${escape((t.nome = 'Turno ' + (i + 1)))}</span>${
          rasc.turnos.length > 1 ? `<button type="button" class="fer-card-del" data-dt-del="${i}" title="Remover este turno" aria-label="Remover ${escape(t.nome)}">✕</button>` : ''
        }</div><div class="time-grid"><label>Entrada<input type="time" data-dt="${i}" data-c="ini" value="${t.ini}"></label><label>Saída<input type="time" data-dt="${i}" data-c="fim" value="${t.fim}"></label>${
          comAlm
            ? `<label>Saída para almoço<input type="time" data-dt="${i}" data-c="alm" value="${t.alm || ''}"></label><label>Retorno (+2h)<input type="time" value="${t.alm ? time(mins(t.alm) + ALM_FER) : ''}" disabled></label>`
            : '<p class="helper fer-semalm" style="grid-column:1/-1">Até 6h de turno: sem almoço.</p>'
        }<label>Mínimo de pessoas<input type="number" min="0" max="50" data-dt="${i}" data-c="min" value="${+t.min || 0}"></label></div><p class="helper">Trabalho: <b>${hm(Math.max(0, turnoFerMin(t).trab))}</b></p>${probs[i].length ? `<p class="fer-erro">${escape(probs[i].join('; '))}</p>` : ''}</div>`;
      })
      .join('')}<button type="button" class="fer-card-add" data-dt-add="1">+ Adicionar turno</button></div>
<div class="ask-actions"><button type="button" class="button outline" data-dx="0">Cancelar</button>${atual && atual.length ? '<button type="button" class="button outline" data-dx="limpa">Voltar a um horário só neste domingo</button>' : ''}<button type="button" class="button outline" data-dx="1">Salvar só neste domingo</button>${state.selectedWeek < sector().weeks.length - 1 ? '<button type="button" class="button" data-dx="rep">Salvar e replicar nos próximos domingos</button>' : ''}</div><p class="fer-msg" role="alert"></p>`;
  };
  const gera = (n) => (rasc.turnos = rasc.modo === 'livre' ? rasc.turnos : modeloDomingo(rasc.modo, rasc.abre, fecha, n));
  box.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.name === 'domModo') {
      rasc.modo = t.value;
      gera();
    } else if (t.id === 'domAbre') {
      rasc.abre = mins(t.value);
      gera(rasc.modo === 'inteiro' ? rasc.turnos.length : undefined);
    } else if (t.id === 'domNAlm') gera(+t.value);
    else if (t.dataset.dt !== undefined) {
      const tt = rasc.turnos[+t.dataset.dt];
      tt[t.dataset.c] = t.dataset.c === 'min' ? Math.max(0, +t.value || 0) : t.value;
      if (t.dataset.c === 'ini' || t.dataset.c === 'fim') {
        if (mins(tt.fim) - mins(tt.ini) > 360 && !tt.alm) tt.alm = time(Math.round((mins(tt.ini) + 240) / 30) * 30);
        if (mins(tt.fim) - mins(tt.ini) <= 360) tt.alm = '';
      }
      if (t.dataset.c !== 'nome' && t.dataset.c !== 'min') rasc.modo = 'livre';
    } else return;
    desenha();
  });
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.dtAdd) {
      const u = rasc.turnos[rasc.turnos.length - 1];
      rasc.turnos.push({ nome: 'Turno ' + (rasc.turnos.length + 1), ini: u.ini, fim: u.fim, alm: u.alm });
      rasc.modo = 'livre';
      desenha();
    } else if (b.dataset.dtDel !== undefined) {
      rasc.turnos.splice(+b.dataset.dtDel, 1);
      rasc.modo = 'livre';
      desenha();
    } else if (b.dataset.dx === '0') ov.remove();
    else if (b.dataset.dx === 'limpa') {
      delete week().domTurnos;
      delete week().domModo;
      delete week().domTurnoSel;
      ov.remove();
      render();
      toast('Domingo voltou a ter um horário só.', true);
    } else if (b.dataset.dx === '1' || b.dataset.dx === 'rep') {
      const pt = rasc.turnos.map(problemasTurnoDom).findIndex((p) => p.length);
      if (pt >= 0) return (box.querySelector('.fer-msg').textContent = 'Acerte o turno "' + rasc.turnos[pt].nome + '" antes de salvar.');
      const wi0 = state.selectedWeek,
        alvo = sector().weeks
          .map((x, k) => [x, k])
          .filter(([x, k]) => k === wi0 || (b.dataset.dx === 'rep' && k > wi0 && !x.travada && !x.realizada));
      alvo.forEach(([x]) => {
        x.domVarios = true;
        x.domTurnos = JSON.parse(JSON.stringify(rasc.turnos));
        x.domModo = rasc.modo;
        if (x !== week()) delete x.domTurnoSel; /* replica só os turnos: quem fica em cada um você escolhe em cada domingo */
      });
      ov.remove();
      render();
      toast(
        b.dataset.dx === 'rep'
          ? 'Turnos do domingo salvos neste domingo e replicados em mais ' + (alvo.length - 1) + ' domingo(s). Escolha o turno de cada pessoa no painel "Escala de domingo" de cada semana.'
          : 'Turnos salvos só para o domingo ' + short(date('domingo')) + '.',
        true,
      );
    }
  });
  desenha();
  document.body.appendChild(ov);
}
document.addEventListener('click', (ev) => {
  if (ev.target.closest && ev.target.closest('[data-dom-turnos]')) abreTurnosDomingo();
  if (ev.target.closest && ev.target.closest('[data-dom-distribui]')) {
    const n = distribuiDomingo(state.selectedWeek);
    render();
    toast(n ? 'Turnos do domingo distribuídos (' + n + ' pessoas): mínimos de cada turno, postos divididos e 11h de descanso respeitadas.' : 'Nada para distribuir neste domingo.', !!n);
  }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t.dataset || t.dataset.domTurno === undefined) return;
  const s = sector();
  s.domTurnoPref = s.domTurnoPref || {};
  s.domTurnoPref[t.dataset.domTurno] = +t.value;
  const w = week();
  w.domTurnoSel = w.domTurnoSel || {};
  w.domTurnoSel[t.dataset.domTurno] = +t.value;
  render();
});
function sundayCard() {
  const w = week(),
    sd = w.sunday,
    full = sd.mode === 'dia';
  return (
    /* com turnos montados: só o cartão dos turnos (o Tipo de domingo some). Sem turnos: só o cartão do horário único,
       com o botão para montar turnos dentro dele quando a chave do setor está ligada. */
    (turnosDomingo()
      ? `<div class="shift-card sunday-card dom-multi"><h3>Domingo ${short(date('domingo')).slice(0, 5)} · vários turnos</h3><p>${turnosDomingo().map((t) => `<b>${escape(t.nome)}</b> ${t.ini}–${t.fim}${t.alm ? ' (almoço ' + t.alm + ')' : ''}`).join('<br>')}</p><button type="button" class="button outline" data-dom-turnos="1">Editar turnos deste domingo</button></div>`
      : '') +
    `<div class="shift-card sunday-card"${turnosDomingo() ? ' hidden' : ''}><h3>Domingo</h3><div class="time-grid${full ? ' dom-dia' : ''}"><label class="dom-tipo">Tipo de domingo<select data-sunday="mode"><option value="meio" ${full ? '' : 'selected'}>Até o meio-dia (direto, sem intervalo)</option><option value="dia" ${full ? 'selected' : ''}>Dia todo (com almoço)</option></select></label>` +
    (full
      ? `<label>Entrada<input data-sunday="start" type="time" value="${sd.start}" /></label><label>Saída<input data-sunday="end" type="time" value="${sd.end}" /></label><label>Saída para almoço<input data-sunday="lunchStart" type="time" value="${sd.lunchStart}" /></label><label>Retorno automático (+2h)<input type="time" value="${sd.lunchEnd}" disabled /></label>`
      : `<label>Entrada<input data-sunday="start" type="time" value="${sd.start}" /></label><label>Saída<input data-sunday="end" type="time" value="${sd.end}" /></label>`) +
    `</div><p class="helper">${full ? 'Sugestão inicial pela carga do modelo (' + hm(workDuration(w.model, state.selectedWeek)) + ' + 2h de almoço), mas você pode alterar a saída livremente.' : 'Trabalho direto até ' + sd.end + ', sem intervalo. Se passar de 6h seguidas, use "Dia todo".'}</p>${betaDomTurnos() ? `<button type="button" class="button outline dom-usa-turnos" data-dom-turnos="1">Dividir este domingo em turnos</button>` : ''}</div>`
  );
}
function weekMin(e, w = week(), wi = state.selectedWeek) {
  return DAYS.reduce(
    (t, d) => (!worksOn(e, d[0], wi) ? t : t + (d[0] === 'domingo' ? sundayPlan(w, e).work : workDuration(w.model, wi))),
    0,
  );
}
function needBase(b = 0) {
  state.selectedWeek = b;
  toast(
    hasPosts()
      ? 'Escolha primeiro, na Semana 1, quem trabalha no domingo ("Trabalha no domingo = Sim"), incluindo pelo menos 1 colaboradora em cada posto obrigatório: ' +
          sundayPosts()
            .map((p) => POST_NAMES[p])
            .join(' e ') +
          '. Depois o app faz o revezamento das outras semanas.'
      : 'Escolha primeiro, na Semana 1, quais colaboradoras trabalham no domingo ("Trabalha no domingo = Sim"). Depois o app faz o revezamento das outras semanas.',
  );
  render();
}
const baseOk = (b = 0) => {
  const w0 = sector().weeks[b];
  normalizeWeek(w0);
  const s = w0.employees.filter((e) => e.sundayWork);
  if (!s.length) return false;
  return sundayPosts().every((p) => s.some((e) => e.station === p));
};
/* Preenche os domingos das semanas 2-4 a partir da Semana 1, sem substituir semanas que já tenham domingo definido. */
function fillSundays(base = 0) {
  const weeks = sector().weeks;
  weeks.forEach((w) => {
    normalizeWeek(w);
    sortShifts(w);
  });
  const k = weeks[base].employees.filter((e) => e.sundayWork).length,
    filled = [],
    short = [],
    noPost = [];
  /* domingo de férias/atestado não conta como domingo trabalhado */
  const domT = (w, i) => !!(w && w.employees[i] && w.employees[i].sundayWork && !ausente(w.employees[i], 'domingo', weeks.indexOf(w)));
  const hist = weeks[0].employees.map((e) => (domingosIguais() ? domingosAntes(e.name) : 0));
  const worked = (i) => weeks.reduce((t, w) => t + (domT(w, i) ? 1 : 0), 0) + (hist[i] || 0);
  const works = (w, i) => domT(w, i);
  weeks.forEach((w, wi) => {
    if (wi <= base || w.employees.some((e) => e.sundayWork)) return;
    /* o posto é da colaboradora: nas semanas vazias, quem estiver no PDV herda o posto Pacote/Fiscal/Recepção da Semana 1 */
    const cand = w.employees
      .map((e, i) => i)
      .filter((i) => !works(weeks[wi - 1], i) && !works(weeks[wi + 1], i) && !ausente(w.employees[i], 'domingo', wi) && !semDomingo(w.employees[i]))
      .sort((a, b) => worked(a) - worked(b) || a - b);
    const pick = [],
      take = (i) => {
        if (i !== undefined && !pick.includes(i) && pick.length < k) pick.push(i);
      };
    if (hasPosts())
      sundayPosts(w).forEach((p) => {
        for (let n = 0; n < sundayPostMin(p, w); n++) {
          const c = cand.find((i) => w.employees[i].station === p && !pick.includes(i));
          if (c === undefined) {
            if (n === 0) noPost.push(wi + 1 + ' (' + POST_NAMES[p] + ')');
            break;
          }
          take(c);
        }
      });
    cand.forEach(take);
    pick.forEach((i) => {
      w.employees[i].sundayWork = true;
    });
    filled.push(wi);
    if (pick.length < k) short.push(wi + 1);
  });
  return { k, filled, short, noPost };
}
function sundayNote(r) {
  return (
    (r.filled.length
      ? 'Domingos preenchidos nas semanas ' +
        r.filled.map((x) => x + 1).join(', ') +
        ' a partir da Semana 1 (ninguém repete domingo). '
      : 'Nenhuma semana vazia para preencher; os domingos que você definiu foram mantidos. ') +
    (r.short.length
      ? 'Atenção: nas semanas ' +
        r.short.join(', ') +
        ' não há colaboradoras suficientes sem domingo na semana vizinha para repetir a quantidade da Semana 1. '
      : '') +
    (r.noPost && r.noPost.length
      ? 'Atenção: faltou colaboradora disponível em ' +
        r.noPost.join(', ') +
        ' para o domingo; defina o posto dessas semanas. '
      : '') +
    'Quem não trabalha no domingo ficou com o domingo de folga.'
  );
}
/* CCT: no mínimo 2 domingos de folga por mês e nunca 2 domingos seguidos. Troca o domingo de quem passou disso com quem tem folga sobrando
   (mesmo posto primeiro, respeitando o mínimo de cada posto). Semanas até `base` (a base que o gestor marcou) não são mexidas. */
function corrigirDomingos(base = 0) {
  const weeks = sector().weeks,
    keep = state.selectedWeek,
    n = Math.max(...weeks.map((w) => w.employees.length)), /* build 337: inclui quem entrou depois da Semana 1 */
    ficha = (i) => (weeks.find((w) => w.employees[i]) || weeks[0]).employees[i];
  const works = (wi, i) => !!(weeks[wi].employees[i] && weeks[wi].employees[i].sundayWork && !ausente(weeks[wi].employees[i], 'domingo', wi)),
    worked = (i) => weeks.filter((_, wi) => works(wi, i)).length,
    seguido = (i) => weeks.some((_, wi) => wi < weeks.length - 1 && works(wi, i) && works(wi + 1, i)),
    viola = (i) => worked(i) > 2 || seguido(i);
  const mudou = new Set(),
    sem = new Set();
  let trocas = 0;
  for (let guard = 0; guard < 300; guard++) {
    let p = -1;
    for (let i = 0; i < n; i++) if (!sem.has(i) && viola(i) && (p < 0 || worked(i) > worked(p))) p = i;
    if (p < 0) break;
    const muito = worked(p) > 2;
    let feito = false;
    for (let wi = weeks.length - 1; wi > base && !feito; wi--) {
      const w = weeks[wi];
      if (!works(wi, p) || w.realizada || w.travada) continue;
      if (!muito && !(works(wi - 1, p) || works(wi + 1, p))) continue;
      state.selectedWeek = wi;
      const sp = w.employees[p].station;
      const cand = [];
      for (let q = 0; q < n; q++) {
        const eq = w.employees[q];
        if (!eq || q === p || works(wi, q) || (eq.folgaFixa && eq.folgaFixa.includes('domingo')) || sundayEligible(q)) continue;
        if (hasPosts() && eq.station !== sp && w.employees.filter((e) => e.station === sp && e.sundayWork).length - 1 < sundayPostMin(sp, w)) continue;
        cand.push(q);
      }
      cand.sort((x, y) => (w.employees[x].station === sp ? 0 : 1) - (w.employees[y].station === sp ? 0 : 1) || worked(x) - worked(y) || x - y);
      if (cand.length) {
        w.employees[p].sundayWork = false;
        w.employees[cand[0]].sundayWork = true;
        mudou.add(wi);
        trocas++;
        feito = true;
        continue;
      }
      /* ninguém livre para trocar, mas o domingo tem gente além do mínimo (do posto ou do setor): ela só folga esse domingo */
      const noDom = (f) => w.employees.filter((e, q) => f(e) && works(wi, q)).length;
      if (hasPosts() ? noDom((e) => e.station === sp) - 1 >= sundayPostMin(sp, w) && noDom(() => true) - 1 >= sundayMin(w) : noDom(() => true) - 1 >= sundayMin(w)) {
        w.employees[p].sundayWork = false;
        mudou.add(wi);
        trocas++;
        feito = true;
        continue;
      }
      /* posto pequeno (ex.: Recepção com 2 pessoas): a colega também trabalha o domingo seguinte, então troca as DUAS semanas
         (sim/não): p folga neste domingo e trabalha o próximo; a colega trabalha neste e folga o próximo */
      const w2 = weeks[wi + 1];
      if (!w2 || w2.realizada || w2.travada || works(wi + 1, p)) continue;
      const livre = (q, k) => !ausente(weeks[k].employees[q], 'domingo', k) && !(weeks[k].employees[q].folgaFixa && weeks[k].employees[q].folgaFixa.includes('domingo')) && !closedDay('domingo', k);
      const par = [];
      for (let q = 0; q < n; q++) {
        if (q === p || !w.employees[q] || !w2.employees[q] || !w2.employees[p] || w.employees[q].station !== sp || works(wi, q) || !works(wi + 1, q)) continue;
        if (wi > 0 && works(wi - 1, q)) continue; /* a colega não pode ter trabalhado o domingo anterior */
        if (weeks[wi + 2] && works(wi + 2, p)) continue; /* p não pode trabalhar o domingo depois do próximo */
        if (!livre(q, wi) || !livre(p, wi + 1)) continue;
        par.push(q);
      }
      if (par.length) {
        const q = par[0];
        w.employees[p].sundayWork = false;
        w.employees[q].sundayWork = true;
        w2.employees[q].sundayWork = false;
        w2.employees[p].sundayWork = true;
        mudou.add(wi);
        mudou.add(wi + 1);
        trocas += 2;
        feito = true;
      }
    }
    if (!feito) sem.add(p);
  }
  /* sobrou alguém sem jeito com trocas de 1 ou 2 semanas: refaz o revezamento do posto dela a partir da semana-base
     (quem trabalhou no domingo anterior folga; depois quem trabalhou menos). Só fica se diminuir os erros. */
  if (sem.size) {
    const conta = () => {
      let c = 0;
      for (let i = 0; i < n; i++) if (viola(i)) c++;
      return c;
    };
    const grupos = hasPosts() ? [...new Set([...sem].map((i) => ficha(i).station))] : [null];
    grupos.forEach((sp) => {
      const antes = conta(),
        guarda = weeks.map((w) => w.employees.map((e) => e.sundayWork)),
        doGrupo = (i) => sp === null || ficha(i).station === sp,
        mexidas = [];
      for (let wi = base + 1; wi < weeks.length; wi++) {
        const w = weeks[wi];
        if (w.realizada || w.travada || closedDay('domingo', wi)) continue;
        const pode = (i) => {
          const e = w.employees[i];
          return e && doGrupo(i) && !ausente(e, 'domingo', wi) && !(e.folgaFixa && e.folgaFixa.includes('domingo')) && !(sp === null && hasPosts());
        };
        const idx = [];
        for (let i = 0; i < n; i++) if (pode(i)) idx.push(i);
        const precisa = Math.max(sp === null ? sundayMin(w) : sundayPostMin(sp, w), 0),
          quantos = Math.min(idx.length, Math.max(precisa, Math.min(idx.filter((i) => w.employees[i].sundayWork).length, precisa)));
        const feitos = (i) => weeks.filter((_, k) => k < wi && works(k, i)).length;
        idx.sort((x, y) => (works(wi - 1, x) ? 1 : 0) - (works(wi - 1, y) ? 1 : 0) || feitos(x) - feitos(y) || x - y);
        idx.forEach((i, j) => (w.employees[i].sundayWork = j < quantos));
        mexidas.push(wi);
      }
      if (conta() < antes) mexidas.forEach((wi) => mudou.add(wi));
      else weeks.forEach((w, wi) => w.employees.forEach((e, i) => (e.sundayWork = guarda[wi][i])));
    });
    [...sem].forEach((i) => !viola(i) && sem.delete(i));
  }
  mudou.forEach((wi) => {
    state.selectedWeek = wi;
    balanceOffs(weeks[wi], true);
  });
  state.selectedWeek = keep;
  const restam = [...sem].map((i) => ficha(i).name);
  return { trocas, restam };
}
function corrigirNota(c) {
  return (
    (c.trocas ? ' Revezei ' + c.trocas + ' domingo' + (c.trocas === 1 ? '' : 's') + ' para ninguém ficar com menos de 2 domingos de folga (CCT). ' : '') +
    (c.restam.length ? 'Atenção: não deu para garantir 2 domingos de folga para ' + c.restam.join(', ') + ' (o mínimo de domingo está alto para o tamanho da equipe, ou as trocas possíveis conflitam com folga fixa, férias ou posto). ' : '')
  );
}
function suggestOffDays() {
  if (!baseOk()) {
    needBase();
    return;
  }
  const r = fillSundays(),
    cd = corrigirDomingos(0);
  r.filled.forEach((wi) => suggestOffFor(sector().weeks[wi]));
  suggestOffFor(week());
  state.notice = 'Folgas sugeridas nesta semana. ' + sundayNote(r) + corrigirNota(cd) + MOVE_NOTE;
  render();
}
function suggestOffAll() {
  if (!baseOk()) {
    needBase();
    return;
  }
  const r = fillSundays(),
    cd = corrigirDomingos(0);
  sector().weeks.forEach((w) => balanceOffs(w, true));
  corrigirSequencias(0);
  state.notice = 'Folgas sugeridas nas 4 semanas. ' + sundayNote(r) + corrigirNota(cd) + MOVE_NOTE;
  render();
}
/* "Completar as 4 semanas": a Semana 1 é sempre a base. Copia equipe, modelo, PDVs e turnos para as semanas 2-4, escolhe os domingos
   (se a Semana 1 ainda não tem domingos definidos, o app escolhe; se já tem, mantém os seus) e calcula as folgas das 4 semanas. */
const sigOutras = (b = 0) =>
  JSON.stringify([b, ...sector().weeks.slice(b + 1).map((w) => w.employees.map((e) => [e.shift, e.station, e.pdv, !!e.sundayWork, e.offDays]))]);
/* texto do botão: a semana aberta é a base; só as semanas depois dela são refeitas */
function rotuloCompletar(b = state.selectedWeek) {
  const resta = 3 - b;
  if (b === 0) return ['Completar as 4 semanas', '(equipe, modelo, PDVs, domingos e folgas)', 'A Semana 1 é a base: preencha ela primeiro. Ela não é alterada além das folgas.'];
  if (resta <= 0) return ['Última semana', '(não há semanas depois para completar)', 'Esta é a última semana do ciclo. Abra uma semana anterior para completar as seguintes.'];
  const lista = Array.from({ length: resta }, (_, k) => b + 2 + k);
  return [
    'Completar ' + (resta === 1 ? 'a Semana ' + lista[0] : 'as Semanas ' + lista.join(' e ')),
    '(a partir da Semana ' + (b + 1) + ')',
    'A Semana ' + (b + 1) + ' é a base. ' + (b === 1 ? 'A Semana 1 não é alterada.' : 'As semanas 1 a ' + b + ' não são alteradas.'),
  ];
}
/* "Completar": a semana aberta é a base. Copia equipe, modelo, PDVs e turnos para as semanas SEGUINTES, escolhe os domingos
   (ninguém repete domingo) e recalcula as folgas delas. As semanas anteriores à base ficam como estão. */
async function completarSemanas() {
  const weeks = sector().weeks,
    b = state.selectedWeek,
    wb = weeks[b],
    depois = weeks.map((_, i) => i).filter((i) => i > b),
    lista = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : String(l[0] || '')),
    /* build 354: a pergunta não diz mais que vai substituir semana travada (ela nunca muda) */
    presas = depois.filter((i) => weeks[i].travada).map((i) => i + 1),
    nums = depois.filter((i) => !weeks[i].travada).map((i) => i + 1),
    nomes = lista(nums);
  if (depois.length && !nums.length) return toast((presas.length > 1 ? 'As semanas ' + lista(presas) + ' estão travadas' : 'A semana ' + presas[0] + ' está travada') + ' 🔒: nada para completar.', true);
  if (!depois.length) return toast('Esta é a última semana do ciclo: não há semanas depois dela para completar.', true);
  /* pergunta antes de substituir semanas que já têm conteúdo (e avisa o que NÃO muda) */
  const temConteudo = depois.some((i) => weeks[i].employees.some((e) => e.sundayWork));
  if (!window.TESTE_AUTO_OK || (temConteudo && sector().sigCompletar !== sigOutras(b))) {
    const ok = await askConfirm(
      (nums.length > 1 ? 'As semanas ' : 'A semana ') + nomes + (nums.length > 1 ? ' têm' : ' tem') + ' alterações feitas depois do último preenchimento automático.\n\n' +
        'Completar vai substituir ' + (nums.length > 1 ? 'as semanas ' : 'a semana ') + nomes + ' pelo cálculo a partir da Semana ' + (b + 1) + '.' +
        (b === 1 ? ' A Semana 1 não será alterada.' : b > 1 ? ' As semanas 1 a ' + b + ' não serão alteradas.' : '') +
        (presas.length ? (presas.length > 1 ? ' As semanas ' + lista(presas) + ' estão travadas 🔒 e não mudam.' : ' A semana ' + presas[0] + ' está travada 🔒 e não muda.') : '') +
        '\n\nContinuar?\n\n(Se precisar, dá para voltar com o botão Desfazer.)',
    );
    if (!ok) return toast('Nada foi alterado.', true);
  }
  normalizeWeek(wb);
  if (!wb.employees.length || wb.activeCount < 1) {
    render();
    toast('Erro: preencha primeiro a Semana ' + (b + 1) + ' (colaboradoras, turnos e modelo). As semanas seguintes são calculadas a partir dela.');
    return;
  }
  let auto = false;
  if (!baseOk(b)) {
    /* domingos da semana base: mantém quem já foi marcado, garante o mínimo de cada posto e completa até metade da equipe no máximo */
    auto = true;
    const n = wb.employees.length,
      /* com postos que têm mínimo de domingo, o total é exatamente a soma dos mínimos (ex.: Produção 1 = uma vaga, que roda entre as 4 pessoas); sem isso, 40% da equipe */
      alvo = hasPosts() && sundayPosts(wb).length ? Math.max(1, sundayMin(wb) || 0) : Math.max(1, Math.min(Math.max(sundayMin(wb) || 0, Math.ceil(n * 0.4)), Math.floor(n / 2) || 1));
    const marca = (e) => {
      if (e && !e.sundayWork) e.sundayWork = true;
    };
    if (hasPosts())
      sundayPosts(wb).forEach((p) => {
        for (let k = wb.employees.filter((e) => e.station === p && e.sundayWork).length; k < sundayPostMin(p, wb); k++) {
          const c = wb.employees.find((e) => e.station === p && !e.sundayWork && !ausente(e, 'domingo', b));
          if (!c) break;
          marca(c);
        }
      });
    const falta = () => alvo - wb.employees.filter((e) => e.sundayWork).length;
    /* completa distribuindo entre os turnos (quem tem menos domingos no turno primeiro) */
    while (falta() > 0) {
      const livres = wb.employees.filter((e) => !e.sundayWork && !ausente(e, 'domingo', b));
      if (!livres.length) break;
      const porTurno = (s) => wb.employees.filter((e) => e.shift === s && e.sundayWork).length;
      livres.sort((a, c) => porTurno(a.shift) - porTurno(c.shift) || wb.employees.indexOf(a) - wb.employees.indexOf(c));
      marca(livres[0]);
    }
  }
  snapDesfazer();
  /* copia a semana base (equipe, modelo, PDVs, turnos) para as seguintes e recalcula domingos e folgas */
  const antes = state.selectedWeek;
  state.selectedWeek = b;
  const base = clone(wb);
  /* a base pode ter vindo do ponto: as semanas completadas são escala planejada, sem a marca "veio do ponto" nem o plano antigo
     (senão a tela restaurava o plano antigo da base nelas e os domingos sugeridos sumiam) */
  delete base.realizada;
  delete base.travada;
  delete base.planoAntes;
  delete base.realizadaLiberada;
  delete base.pdvDia;
  depois.forEach((index) => {
    if (weeks[index].travada || cadTravado(weeks[index])) return; /* semana travada (cadeado) ou com cadastro travado fica como está */
    /* build 278: quem entrou DEPOIS da semana base (só existe nas semanas seguintes) continua nelas */
    const extra = weeks[index].employees.slice(base.employees.length);
    weeks[index] = clone(base);
    if (extra.length) {
      weeks[index].employees.push(...clone(extra));
      weeks[index].activeCount = weeks[index].employees.length;
    }
    normalizeWeek(weeks[index]);
    sortShifts(weeks[index]);
    weeks[index].employees.forEach((e) => {
      e.sundayWork = false;
    });
  });
  const r = fillSundays(b),
    cd = corrigirDomingos(b);
  weeks.forEach((w, i) => {
    if (i > b || b === 0) balanceOffs(w, true);
  });
  /* art. 67: ninguém com mais de 6 dias seguidos (inclusive na virada de semana) */
  corrigirSequencias(b === 0 ? 0 : b + 1);
  ajustaTurnosDomDescanso(b + 1);
  state.selectedWeek = antes;
  sector().sigCompletar = sigOutras(b);
  const aviso = r.short.length || (r.noPost && r.noPost.length);
  state.notice =
    (depois.length === 1 ? 'Semana ' : 'Semanas ') + nomes + ' completada' + (depois.length === 1 ? '' : 's') + ' a partir da Semana ' + (b + 1) + '. ' +
    (b > 0 ? 'As semanas anteriores não foram alteradas. ' : '') +
    (auto ? 'Os domingos da Semana ' + (b + 1) + ' foram escolhidos pelo app (você pode trocar e clicar de novo). ' : 'Os domingos que você marcou na Semana ' + (b + 1) + ' foram mantidos. ') +
    sundayNote(r) +
    corrigirNota(cd) +
    MOVE_NOTE;
  render();
  toast(
    aviso || cd.restam.length
      ? 'Semanas completadas, mas com atenção: confira os avisos de domingo na tela.'
      : 'Pronto: equipe, modelo, PDVs, domingos e folgas ' + (b === 0 ? 'das 4 semanas' : 'das semanas ' + nomes) + ' calculados a partir da Semana ' + (b + 1) + '.',
    !(aviso || cd.restam.length),
  );
}
function suggestSundays() {
  if (!baseOk()) {
    needBase();
    return;
  }
  const r = fillSundays(),
    cd = corrigirDomingos(0);
  r.filled.forEach((wi) => suggestOffFor(sector().weeks[wi]));
  const counts = sector().weeks.map((w) => w.employees.filter((e) => e.sundayWork).length),
    min = sundayMin();
  state.notice =
    sundayNote(r) +
    corrigirNota(cd) +
    ' Colaboradoras por domingo: ' +
    counts.join(' / ') +
    '.' +
    (Math.min(...counts) < min ? ' O mínimo do setor é ' + min + ' por domingo.' : '');
  render();
}

/* ===== mínimo de colaboradoras por domingo (aba Regras) ===== */
/* controle do mínimo no domingo de um posto (usado no cartão do posto, na aba Regras) */
function situacaoMinimo(k) {
  const mn = sundayPostMin(k),
    n = sundayWorkers().filter((e) => e.station === k).length,
    tem = week().employees.filter((e) => e.station === k).length;
  return { mn, n, tem, pouco: mn > 0 && tem < 2 * mn };
}
function postoMinimo(k) {
  const { mn, n, tem, pouco } = situacaoMinimo(k);
  return `<div class="number-row"><button class="stepper" data-spm="${k}" data-d="-1" type="button" aria-label="Diminuir mínimo de ${escape(POST_NAMES[k])}">−</button><input type="number" min="0" max="50" data-spm-in="${k}" value="${mn}" aria-label="Mínimo de ${escape(POST_NAMES[k])} no domingo" /><button class="stepper" data-spm="${k}" data-d="1" type="button" aria-label="Aumentar mínimo de ${escape(POST_NAMES[k])}">+</button></div><small class="${n < mn ? 'post-warn' : 'posto-hoje'}">hoje ${n} no domingo</small>${pouco ? `<small class="post-warn" data-pouco="${k}">Equipe pequena: para alternar os domingos este posto precisa de ${2 * mn} pessoas (tem ${tem}). Aumente a equipe ou baixe o mínimo para ${Math.floor(tem / 2)}.</small>` : ''}`;
}
function sundayMinResumo() {
  const custom = !!(sector().sundayPostMin && Object.keys(sector().sundayPostMin).length);
  return `<p class="helper fica">Total mínimo no domingo: <b>${sundayMin()}</b> (este domingo tem ${sundayWorkers().length}).</p><p class="helper">O painel de conformidade avisa quando um posto fica abaixo e a sugestão de domingos tenta cumprir cada posto.</p>${custom ? '<button class="link-btn" id="spmReset" type="button">Voltar ao padrão do setor</button>' : ''}`;
}
function setSundayPostMin(k, v) {
  /* build 260: muda só a semana aberta (na 1ª mudança a semana guarda os mínimos de todos os postos) */
  const w = week();
  if (!w.sundayPostMin) w.sundayPostMin = Object.fromEntries(todosPostos().map((p) => [p, sundayPostMin(p, w)]));
  w.sundayPostMin[k] = Math.max(0, Math.min(50, Math.floor(+v) || 0));
  render();
}
/* regras dos postos da semana aberta: na 1ª mudança a semana guarda as regras atuais de todos os postos */
function regrasPostoSemana(w = week()) {
  if (!w.regrasPosto) {
    const rp = { podeVazio: todosPostos().filter((k) => podeVazio(k, w)), avoidDays: Object.fromEntries(todosPostos().map((k) => [k, [...diasEvitar(k, w)]])) };
    w.regrasPosto = rp;
  }
  w.regrasPosto.avoidDays = w.regrasPosto.avoidDays || {};
  if (!Array.isArray(w.regrasPosto.podeVazio)) w.regrasPosto.podeVazio = [];
  return w.regrasPosto;
}
document.addEventListener('change', (e) => {
  const k = e.target.dataset && e.target.dataset.spmIn;
  if (k) setSundayPostMin(k, e.target.value);
});
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-spm],#spmReset');
  if (!t) return;
  if (t.id === 'spmReset') {
    delete sector().sundayPostMin;
    render();
    return;
  }
  setSundayPostMin(t.dataset.spm, sundayPostMin(t.dataset.spm) + +t.dataset.d);
});

/* ===== adicionar colaboradora (semana) e escalar no domingo (domingo) na prévia ===== */
function addBars() {
  const eb = document.getElementById('addEmpBar');
  if (eb) {
    const opts = hasPosts()
      ? `<label>Posto <select id="addEmpPost">${postKeys()
          .map((k) => `<option value="${k}">${POST_NAMES[k]}</option>`)
          .join('')}</select></label>`
      : '';
    const keep = document.getElementById('addEmpName') ? document.getElementById('addEmpName').value : '';
    eb.innerHTML = `<label>Nome <input id="addEmpName" type="text" maxlength="60" placeholder="Nome da nova colaboradora" autocapitalize="words" value="${escape(keep)}" /></label>${opts}<button class="button outline" id="addEmpBtn" type="button">+ Adicionar colaboradora</button><small>${state.selectedWeek > 0 ? 'Entra da Semana ' + (state.selectedWeek + 1) + ' em diante' : 'Entra nas 4 semanas'}. As folgas das outras só mudam se você pedir.</small>`;
  }
  const sd = document.getElementById('sundaySchedule');
  if (sd && sd.querySelector('#addSunBar')) infoAddSun(false);
  if (sd && !sd.querySelector('#addSunBar')) {
    const wi = state.selectedWeek,
      w = week(),
      list = w.employees.map((e, i) => ({ e, i, r: sundayEligible(i) })).filter((x) => !x.e.sundayWork && !semDomingo(x.e) && !saiuDaSemana(x.e, wi));
    const ok = list.filter((x) => x.r === ''),
      no = list.filter((x) => x.r !== ''),
      fixos = w.employees.filter((e) => semDomingo(e) && !foraSemana(e, wi));
    sd.insertAdjacentHTML(
      'beforeend',
      `<div class="add-bar" id="addSunBar"><label>Colaboradora <select id="addSunSel">${ok.map((x) => `<option value="${x.i}">${escape(x.e.name)}${hasPosts() ? ' · ' + (POST_NAMES[x.e.station] || '') : ''}${turnoSemanaTxt(w, x.e)}</option>`).join('') || '<option value="">Nenhuma disponível</option>'}${no.length ? '<optgroup label="Não podem (regras de domingo)">' + no.map((x) => `<option disabled>${escape(x.e.name)} — ${x.r}</option>`).join('') + '</optgroup>' : ''}</select></label>${(turnosDomingo() || []).length > 1 ? `<label>Turno <select id="addSunTurno">${turnosDomingo().map((t, k) => `<option value="${k}">${escape(t.nome)} · ${t.ini}–${t.fim}</option>`).join('')}</select></label>` : ''}<button class="button outline" id="addSunBtn" type="button" ${ok.length ? '' : 'disabled'}>+ Adicionar ao domingo</button>${betaDomTurnos() ? `<button class="button outline" type="button" data-dom-turnos="1">${turnosDomingo() ? 'Turnos deste domingo' : 'Usar vários turnos neste domingo'}</button>` : ''}${(turnosDomingo() || []).length > 1 ? '<button class="button outline" type="button" data-dom-distribui="1">Distribuir nos turnos</button>' : ''}<small id="addSunInfo" class="add-sun-info"></small><small>Só colaboradoras já cadastradas, respeitando as regras de domingo.</small></div>${
        fixos.length
          ? `<p class="dom-fixos">🔒 <b>Domingo é folga fixa</b> (não entram no domingo e o gerador não escala): ${fixos.map((e) => escape(formataNome(e.name)) + (hasPosts() ? ' · ' + escape(POST_NAMES[e.station] || '') : '')).join(', ')}. Para liberar, desmarque "Folga fixa" na linha da pessoa.</p>`
          : ''
      }`,
    );
    infoAddSun(true);
  }
}
/* regras de domingo: nunca dois domingos seguidos, no máximo 2 domingos trabalhados no mês (2 de folga), restrita não vai além das 18h */
/* domingo fixo como folga (não trabalha aos domingos): faz parte da folga fixa */
function semDomingo(e) {
  return !!(e && Array.isArray(e.folgaFixa) && e.folgaFixa.includes('domingo'));
}
/* build 350: na Semana 1 o domingo anterior está no ciclo guardado; sem olhar lá, a correção punha a pessoa em dois domingos seguidos */
function trabalhouDomingoAntesDoCiclo(nome) {
  const c = (sector().ciclos || []).find((x) => x.inicio === addDias(state.baseMonday, -28)),
    w = c && c.semanas && c.semanas[c.semanas.length - 1],
    i = w ? w.employees.findIndex((x) => x.name === nome) : -1,
    d = addDias(state.baseMonday, -7);
  return i >= 0 && !!w.employees[i].sundayWork && !((roster()[i] || {}).aus || []).some((x) => x.de <= d && d <= x.ate);
}
function sundayEligible(i) {
  const weeks = sector().weeks,
    wi = state.selectedWeek,
    w = weeks[wi],
    e = w.employees[i];
  if (closedDay('domingo')) return 'domingo fechado (feriado)';
  if (semDomingo(e)) return 'tem o domingo como folga fixa (não trabalha aos domingos)';
  const au = ausente(e, 'domingo', wi);
  if (au) return 'de ' + (AUS_TIPOS[au.tipo] || 'afastamento').toLowerCase();
  const works = (x) => !!(weeks[x] && weeks[x].employees[i] && weeks[x].employees[i].sundayWork);
  if (works(wi - 1)) return 'trabalhou o domingo anterior';
  if (wi === 0 && trabalhouDomingoAntesDoCiclo(e.name)) return 'trabalhou o domingo anterior';
  {
    const sec = sector(),
      ant = sec.realizado && sec.realizado[iso(date('domingo', wi - 1))],
      pp = ant && ant.pessoas[e.name];
    if (pp && pp[iso(date('domingo', wi - 1))] && pp[iso(date('domingo', wi - 1))].length) return 'trabalhou o domingo anterior (ponto)';
  }
  if (works(wi + 1)) return 'trabalha o próximo domingo';
  if (weeks.filter((_, x) => works(x)).length >= 2) return 'já tem 2 domingos no mês';
  if (e.restricted && sundayPlan(w, e).en > 1080) return 'restrição: domingo termina após as 18h';
  return '';
}
/* ===== build 267: no "Adicionar ao domingo", o turno da pessoa na semana (com horário) e o horário que ela faria no domingo ===== */
function turnoSemanaTxt(w, e) {
  const t = e && w.shifts[e.shift];
  return t ? ' · ' + t.name + ' ' + t.start + '–' + t.end : '';
}
function infoAddSun(escolheTurno) {
  const sel = document.getElementById('addSunSel'),
    info = document.getElementById('addSunInfo');
  if (!sel || !info) return;
  const w = week(),
    e = sel.value !== '' ? w.employees[+sel.value] : null;
  if (!e) {
    info.textContent = '';
    return;
  }
  const dt = turnosDomingo(w),
    tSel = document.getElementById('addSunTurno');
  if (dt && dt.length) {
    if (escolheTurno && tSel) tSel.value = String(turnoDomDe(e.name, w));
    const t = dt[tSel ? +tSel.value : turnoDomDe(e.name, w)] || dt[0];
    info.innerHTML = '<b>No domingo:</b> ' + escape(t.nome) + ' ' + t.ini + '–' + t.fim + (tSel ? ' (dá para trocar no "Turno")' : '');
  } else {
    const p = sundayPlan(w, e);
    info.innerHTML = '<b>No domingo:</b> ' + time(p.st) + '–' + time(p.en) + (p.brk ? ' · almoço ' + time(p.brk[0]) + '–' + time(p.brk[1]) : '') + ' (horário do domingo)';
  }
}
document.addEventListener('change', (ev) => {
  if (ev.target && ev.target.id === 'addSunSel') infoAddSun(true);
  else if (ev.target && ev.target.id === 'addSunTurno') infoAddSun(false);
});
/* ===== build 266: tirar ou pôr alguém no domingo pergunta o que fazer com as folgas =====
   'dela'   → acerta só as folgas dessa pessoa na semana (padrão);
   'manual' → não mexe em folga nenhuma (você ajusta à mão; os erros aparecem se faltar/sobrar folga);
   'todos'  → recalcula as folgas da semana de todo mundo (como era antes). */
async function modoFolgasDomingo(nome, entra) {
  return askEscolha(
    (entra ? nome + ' vai trabalhar no domingo' : nome + ' sai do domingo (vira folga)') +
      ' da Semana ' + (state.selectedWeek + 1) + '. E as folgas da semana?',
    [
      ['dela', 'Ajustar só as folgas ' + (entra ? 'dele(a)' : 'dela(e)')],
      ['manual', 'Não mexer: eu ajusto à mão'],
      ['todos', 'Recalcular as folgas de todo mundo'],
    ],
  );
}
/* acerta só a quantidade de folgas de UMA pessoa na semana, sem mexer nas outras.
   Folga fixa fica; sai a folga do dia em que o posto dela tem mais gente de folga; entra no dia com mais gente trabalhando. */
function acertaFolgasDe(w, wi, e) {
  if (!e || ausSemana(e, wi)) return;
  const dias = DAYS.filter((d) => d[0] !== 'domingo').map((d) => d[0]),
    ord = (k) => DAYS.findIndex((d) => d[0] === k),
    fixa = (e.folgaFixa || []).filter((d) => d !== 'domingo'),
    need = offLimit(e, w.model, wi),
    outrosFolga = (d) => w.employees.filter((o) => o !== e && o.station === e.station && o.offDays.includes(d)).length;
  let ok = e.offDays.filter((d) => d !== 'domingo' && !closedDay(d, wi));
  while (ok.length > need) {
    const tira = ok.filter((d) => !fixa.includes(d)).sort((x, y) => outrosFolga(y) - outrosFolga(x) || ord(y) - ord(x))[0];
    if (!tira) break;
    ok = ok.filter((d) => d !== tira);
  }
  while (ok.length < need) {
    const cand = dias.filter((d) => !ok.includes(d) && !closedDay(d, wi) && !ausente(e, d, wi));
    if (!cand.length) break;
    const custo = (d) =>
      w.employees.filter((o) => o !== e && o.station === e.station && o.shift === e.shift && o.offDays.includes(d)).length * 10 +
      outrosFolga(d) * 3 +
      (evitaDia(e.station, d, w) ? 5 : 0) +
      (noSameOff().includes(e.station) && w.employees.some((o) => o !== e && o.station === e.station && o.offDays.includes(d)) ? 50 : 0) +
      folgaColada(w, wi, e, d, ok) * 8;
    cand.sort((x, y) => custo(x) - custo(y) || ord(x) - ord(y));
    ok.push(cand[0]);
  }
  e.offDays = ok.sort((x, y) => ord(x) - ord(y));
}
function aplicaModoFolgas(w, i, modo) {
  const e = w.employees[i],
    wi = state.selectedWeek;
  if (modo === 'todos') {
    balanceOffs(w, true);
    return 'Folgas da semana de todo mundo recalculadas.';
  }
  if (modo === 'manual') return 'Folgas não mexidas: ajuste à mão (veja os erros da semana).';
  const antes = e.offDays.slice();
  acertaFolgasDe(w, wi, e);
  corrigirSequencia(i, wi); /* se passar do limite de dias seguidos, mexe só nas folgas dela */
  const depois = sector().weeks[wi].employees[i].offDays;
  const ab = (l) => l.map((d) => d.slice(0, 3)).join(', ') || 'nenhuma';
  return 'Só as folgas de ' + e.name + ' mudaram' + (antes.join() !== depois.join() ? ' (' + ab(antes) + ' → ' + ab(depois) + ')' : ' (nada a mudar)') + '; as outras pessoas não mudaram.';
}
function guardaDesfazer() {
  const sel = state.selectedSector;
  state.undo = {
    ...(state.undo || {}),
    [sel]: {
      at: new Date().toISOString(),
      weeks: clone(sector().weeks),
      roster: clone((state.roster && state.roster[sel]) || []),
    },
  };
}
async function addSundayWorker(i, modo) {
  let w = week();
  const
    r = sundayEligible(i);
  if (r) {
    toast('Não pode: ' + r + '.');
    render();
    return;
  }
  modo = modo || (await modoFolgasDomingo(w.employees[i].name, true));
  if (!modo) return render();
  w = week(); /* a tela pode ter sido redesenhada enquanto o balão estava aberto */
  guardaDesfazer();
  w.employees[i].sundayWork = true;
  const msg = aplicaModoFolgas(w, i, modo);
  state.notice = w.employees[i].name + ' foi escalada no domingo da Semana ' + (state.selectedWeek + 1) + '. ' + msg + ' Você pode desfazer em "Gerar".';
  render();
  toast(w.employees[i].name + ' adicionada ao domingo. ' + msg, true);
}
/* tira a colaboradora do domingo da semana aberta: o domingo vira folga e as folgas são acertadas do jeito escolhido */
async function removeSundayWorker(i, modo) {
  let w = week(),
    e = w.employees[i];
  if (!e || !e.sundayWork) return;
  modo = modo || (await modoFolgasDomingo(e.name, false));
  if (!modo) return render();
  w = week(); /* a tela pode ter sido redesenhada enquanto o balão estava aberto */
  e = w.employees[i];
  if (!e || !e.sundayWork) return render();
  guardaDesfazer();
  e.sundayWork = false;
  const msg = aplicaModoFolgas(w, i, modo);
  const resta = sundayWorkers(),
    min = sundayMin() || 0,
    semPosto = hasPosts() ? sundayPosts().filter((p) => resta.filter((x) => x.station === p).length < sundayPostMin(p)) : [],
    falta = resta.length < min || semPosto.length;
  state.notice = e.name + ' saiu do domingo da Semana ' + (state.selectedWeek + 1) + '. ' + msg + ' Você pode desfazer em "Gerar".';
  render();
  toast(
    e.name +
      ' removida do domingo. ' + msg +
      (falta
        ? ' Atenção: o domingo ficou abaixo do mínimo' +
          (semPosto.length ? ' em ' + semPosto.map((p) => POST_NAMES[p]).join(', ') : ' (' + resta.length + ' de ' + min + ')') +
          '; adicione outra colaboradora.'
        : ''),
    !falta,
  );
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-sun-rem]');
  if (b) removeSundayWorker(+b.dataset.sunRem);
});
