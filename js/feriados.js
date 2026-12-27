/* feriados.js — feriados e horários especiais
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
const HOL = {};
function easterDate(y) {
  const a = y % 19,
    b = Math.floor(y / 100),
    c = y % 100,
    dd = Math.floor(b / 4),
    ee = b % 4,
    f = Math.floor((b + 8) / 25),
    g = Math.floor((b - f + 1) / 3),
    h = (19 * a + b - dd - g + 15) % 30,
    i = Math.floor(c / 4),
    k = c % 4,
    l = (32 + 2 * ee + 2 * i - h - k) % 7,
    m = Math.floor((a + 11 * h + 22 * l) / 451),
    month = Math.floor((h + l - 7 * m + 114) / 31),
    day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, month - 1, day, 12);
}
function holidays(y) {
  const ck = y + '|' + cctId();
  if (HOL[ck]) return HOL[ck];
  /* CCT de Ivaiporã (cl. 28): é proibido trabalhar em qualquer feriado, salvo acordo coletivo → todos vêm como loja fechada */
  const todos = cctIvai(),
    cia = cctCia();
  const m = {},
    add = (mo, d, name, closed) => {
      m[y + '-' + pad(mo) + '-' + pad(d)] = { name, closed: !!closed || todos };
    };
  add(1, 1, 'Ano-Novo', 1);
  add(4, 21, 'Tiradentes');
  /* CCT de Cianorte (cl. 29, §3º): 1º de maio de 2027 cai num sábado e pode abrir das 8h às 18h (100% + abono de R$ 95) */
  add(5, 1, 'Dia do Trabalhador', !(cia && y === 2027));
  add(9, 7, 'Independência');
  add(10, 12, 'N. Sra. Aparecida');
  add(11, 2, 'Finados');
  add(11, 15, 'Proclamação da República');
  add(11, 20, 'Consciência Negra');
  add(12, 19, 'Emancipação do Paraná');
  add(12, 25, 'Natal', 1);
  const easter = easterDate(y),
    shiftDate = (n) => {
      const t = new Date(easter);
      t.setDate(t.getDate() + n);
      return t;
    };
  /* CCT de Cianorte (cl. 29, §3º): Sexta-feira da Paixão sem atendimento; a Páscoa não está na lista, vale como domingo comum */
  m[iso(shiftDate(-2))] = { name: 'Sexta-feira Santa', closed: todos || cia };
  if (!cia) m[iso(easter)] = { name: 'Páscoa', closed: true };
  return (HOL[ck] = m);
}
function extraHoliday(d) {
  if (state.settings.feriadosMigrados) return null; /* os feriados do campo de texto antigo já estão na lista nova */
  for (const l of String(state.settings.extraText || '')
    .split(/\n|;/)
    .map((x) => x.trim())
    .filter(Boolean)) {
    const m = l.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
    if (!m) continue;
    let y = m[3] ? +m[3] : 0;
    if (y && y < 100) y += 2000;
    if (+m[1] === d.getDate() && +m[2] === d.getMonth() + 1 && (!y || y === d.getFullYear()))
      return { name: 'Feriado cadastrado', closed: false };
  }
  return null;
}
/* feriados e horários especiais configurados na aba Regras: state.settings.feriados[aaaa-mm-dd ou mm-dd] =
   { tipo: 'fechado' | 'normal' | 'especial', abre, fecha, nome, naoFeriado } */
const feriadoCfg = (d) => {
  const f = state.settings.feriados || {},
    k = iso(d);
  return f[k] || f[k.slice(5)] || null;
};
const holiday = (d) => {
  const base = holidays(d.getFullYear())[iso(d)] || extraHoliday(d),
    ov = feriadoCfg(d);
  if (!ov) return base;
  if (ov.tipo === 'excluido') return null; /* feriado nacional/estadual que a cidade não segue */
  if (ov.naoFeriado) return base;
  return { name: ov.nome || (base && base.name) || 'Feriado cadastrado', closed: ov.tipo === 'fechado' };
};
/* horário especial da loja num dia (feriado ou véspera): { abre, fecha, nome } em minutos; null = horário normal */
function horarioEspecial(d) {
  const ov = feriadoCfg(d);
  if (!ov || ov.tipo !== 'especial' || (!ov.abre && !ov.fecha)) return null;
  const base = holidays(d.getFullYear())[iso(d)] || extraHoliday(d);
  return { abre: ov.abre ? mins(ov.abre) : 0, fecha: ov.fecha ? mins(ov.fecha) : 1440, nome: ov.nome || (base && base.name) || 'Horário especial', txt: (ov.abre ? ov.abre : '') + (ov.abre && ov.fecha ? '–' : '') + (ov.fecha ? (ov.abre ? '' : 'até ') + ov.fecha : '') };
}
/* fechado para a escala da semana: feriado com loja fechada, ou feriado aberto com escala própria */
const closedDay = (key, idx = state.selectedWeek) =>
  naTela('dia|' + state.baseMonday + '|' + idx + '|' + key, () => !!holiday(date(key, idx))?.closed || !!feriadoAberto(date(key, idx)));
/* ===== Escala separada do feriado com a loja ABERTA (beta: só contas com settings.betaFeriado) =====
   O dia do feriado sai da escala normal da semana (é dia livre extra: ninguém perde folga) e ganha uma escala própria,
   feita no balão "Escalar feriado": turnos do feriado (dentro do horário da loja nesse dia) e quem trabalha.
   Quem passaria do limite de dias seguidos ou das 11h de descanso fica bloqueado com o motivo. */
/* liberado para todas as contas (build 196); o administrador ainda pode desligar numa conta (betaFeriado === false) */
function betaFeriado() {
  return true; /* liberado para todas as contas, sem opção de teste (build 202) */
}
/* só feriado com HORÁRIO ESPECIAL (aba Regras) ganha escala própria; feriado em horário normal segue a escala da semana */
function feriadoAberto(d) {
  if (!betaFeriado()) return null;
  const h = holiday(d);
  return h && !h.closed && horarioEspecial(d) ? h : null;
}
/* feriados abertos da semana: [{ key, d, iso, h }] */
function feriadosAbertosSemana(wi = state.selectedWeek) {
  return DAYS.map((x) => ({ key: x[0], d: date(x[0], wi) }))
    .map((o) => ({ ...o, iso: iso(o.d), h: feriadoAberto(o.d) }))
    .filter((o) => o.h);
}
function lojaNoFeriado(d) {
  const he = horarioEspecial(d),
    w = week();
  const abre0 = Math.min(...(w.shifts || []).map((s) => mins(s.start)).filter((x) => x > 0), 7 * 60),
    fecha0 = d.getDay() === 0 ? mins(fechaDom()) : mins(fechaSem());
  return { abre: he && he.abre ? he.abre : abre0, fecha: he && he.fecha < 1440 ? he.fecha : fecha0 };
}
function escFeriado(isoD) {
  const s = sector();
  s.feriadoEscala = s.feriadoEscala || {};
  return s.feriadoEscala[isoD] || null;
}
function turnosPadraoFeriado(d) {
  return turnosModeloFeriado('duas', d, state.selectedWeek);
}
function turnosPadraoFeriadoAntigo(d) {
  const { abre, fecha } = lojaNoFeriado(d),
    span = fecha - abre;
  if (span <= 360) return [{ ini: time(abre), fim: time(fecha), alm: '' }];
  return [
    { ini: time(abre), fim: time(Math.min(fecha, abre + 360)), alm: '' },
    { ini: time(Math.max(abre, fecha - 360)), fim: time(fecha), alm: '' },
  ];
}
const ALM_FER = 120; /* almoço no feriado: 2h, como nos turnos da loja */
function turnoFerMin(t) {
  const a = mins(t.ini),
    b = mins(t.fim),
    l = t.alm ? ALM_FER : 0;
  return { a, b, trab: b - a - l, alm: t.alm ? [mins(t.alm), mins(t.alm) + ALM_FER] : null };
}
function problemasTurnoFeriado(t, d, wi) {
  const { abre, fecha } = lojaNoFeriado(d),
    m = turnoFerMin(t),
    out = [],
    max = workDuration(week().model, wi) + 90;
  if (!(m.b > m.a)) out.push('saída antes da entrada');
  if (m.a < abre || m.b > fecha) out.push('fora do horário da loja (' + time(abre) + '–' + time(fecha) + ')');
  if (m.b - m.a > 360 && !t.alm) out.push('mais de 6h: precisa de almoço');
  if (m.alm && (m.alm[0] < m.a + 60 || m.alm[1] > m.b - 60)) out.push('almoço fora do turno');
  if (m.trab > max) out.push('passa de ' + hm(max) + ' de trabalho (limite com hora extra)');
  return out;
}
/* trabalha no dia (escala normal ou escala de feriado já feita) — por nome, em qualquer semana do ciclo */
function trabalhaNaData(nome, d, extra) {
  const k = iso(d);
  if (extra && extra.iso === k) return true;
  const diff = Math.round((d - new Date(state.baseMonday + 'T12:00:00')) / 864e5);
  if (diff < 0 || diff >= sector().weeks.length * 7) return null; /* fora do ciclo: não sei */
  const wi = Math.floor(diff / 7),
    key = DAYS.find((x) => x[2] === d.getDay())[0],
    w = sector().weeks[wi],
    e = w && w.employees.find((x) => x.name === nome);
  if (!e) return false;
  const fe = feriadoAberto(d);
  if (fe) {
    const ef = escFeriado(k);
    return !!(ef && ef.pessoas && ef.pessoas[nome] !== undefined);
  }
  return worksOn(e, key, wi);
}
function seguidosComFeriado(nome, d) {
  let run = 1;
  for (let k = 1; k < 14; k++) {
    const x = new Date(d.getTime() - k * 864e5);
    if (trabalhaNaData(nome, x) === true) run++;
    else break;
  }
  for (let k = 1; k < 14; k++) {
    const x = new Date(d.getTime() + k * 864e5);
    if (trabalhaNaData(nome, x) === true) run++;
    else break;
  }
  return run;
}
/* horário do dia anterior / seguinte na escala normal (para as 11h de descanso) */
function horarioDia(nome, d) {
  const diff = Math.round((d - new Date(state.baseMonday + 'T12:00:00')) / 864e5);
  if (diff < 0 || diff >= sector().weeks.length * 7) return null;
  const wi = Math.floor(diff / 7),
    key = DAYS.find((x) => x[2] === d.getDay())[0],
    w = sector().weeks[wi],
    e = w && w.employees.find((x) => x.name === nome);
  if (!e || !worksOn(e, key, wi)) return null;
  if (key === 'domingo') {
    const p = sundayPlan(w, e);
    return { a: p.st, b: p.en };
  }
  const s = w.shifts[e.shift];
  return s ? { a: mins(s.start), b: Math.min(mins(s.end), mins(fechaSem())) } : null;
}
function bloqueioFeriado(e, d, t, wi, key) {
  if (ausente(e, key, wi)) return 'de férias/atestado nesse dia';
  const lim = maxSeguidos(wi),
    run = seguidosComFeriado(e.name, d);
  if (run > lim) return 'passaria a ' + run + ' dias seguidos de trabalho (limite ' + lim + ')';
  if (t) {
    const m = turnoFerMin(t),
      ant = horarioDia(e.name, new Date(d.getTime() - 864e5)),
      dep = horarioDia(e.name, new Date(d.getTime() + 864e5));
    if (ant && m.a + 1440 - ant.b < 660) return 'menos de 11h de descanso depois do dia anterior (saiu ' + time(ant.b) + ')';
    if (dep && dep.a + 1440 - m.b < 660) return 'menos de 11h de descanso até o dia seguinte (entra ' + time(dep.a) + ')';
  }
  return '';
}
function erroFeriadoSemana(wi = state.selectedWeek) {
  const out = [];
  feriadosAbertosSemana(wi).forEach((f) => {
    const ef = escFeriado(f.iso);
    if (!ef || !ef.ok) out.push(f.h.name + ' (' + short(f.d).slice(0, 5) + '): a loja abre e a escala do feriado ainda não foi feita. Clique em "Escalar feriado".');
    else if (!Object.keys(ef.pessoas || {}).length) out.push(f.h.name + ' (' + short(f.d).slice(0, 5) + '): ninguém escalado para o feriado.');
    else problemasCoberturaFeriado(ef, f.d).forEach((m) => out.push(f.h.name + ' (' + short(f.d).slice(0, 5) + '): ' + m));
  });
  return out;
}
/* turno abaixo do mínimo e horas com a loja aberta e ninguém trabalhando no feriado */
function problemasCoberturaFeriado(ef, d) {
  const out = [],
    v = Object.values(ef.pessoas || {});
  ef.turnos.forEach((t, k) => {
    const n = v.filter((x) => x === k).length,
      min = +t.min || 0;
    if (n < min) out.push('turno "' + t.nome + '" com ' + n + ' pessoa' + (n === 1 ? '' : 's') + ' (mínimo ' + min + ').');
  });
  const { abre, fecha } = lojaNoFeriado(d),
    faixas = [];
  for (let p = abre; p < fecha; p += 30) {
    const n = v.filter((ti) => {
      const m = turnoFerMin(ef.turnos[ti] || {});
      return p >= m.a && p < m.b && !(m.alm && p >= m.alm[0] && p < m.alm[1]);
    }).length;
    if (n) continue;
    const u = faixas[faixas.length - 1];
    if (u && u[1] === p) u[1] = p + 30;
    else faixas.push([p, p + 30]);
  }
  if (faixas.length) out.push('loja aberta sem ninguém ' + faixas.map(([a, b]) => 'das ' + time(a) + ' às ' + time(b)).join(', ') + '.');
  return out;
}
/* distribui as pessoas escaladas no feriado pelos turnos: mínimos primeiro, depois cada posto dividido entre os turnos */
function distribuiFeriado(rasc, d, wi, key) {
  const nomes = Object.keys(rasc.pessoas),
    emp = (n) => week().employees.find((x) => x.name === n),
    pode = (n, k) => {
      const e = emp(n);
      return e && !bloqueioFeriado(e, d, rasc.turnos[k], wi, key);
    },
    cnt = rasc.turnos.map(() => 0),
    porPosto = {},
    novo = {},
    poe = (n, k) => {
      const ps = hasPosts() ? (emp(n) || {}).station : '_';
      porPosto[ps] = porPosto[ps] || rasc.turnos.map(() => 0);
      porPosto[ps][k]++;
      cnt[k]++;
      novo[n] = k;
    };
  const maxMin = Math.max(1, ...rasc.turnos.map((t) => +t.min || 0));
  for (let lvl = 1; lvl <= maxMin; lvl++)
    rasc.turnos.forEach((t, k) => {
      if (cnt[k] >= lvl || (lvl > 1 && lvl > (+t.min || 0))) return;
      const n = nomes.find((x) => novo[x] === undefined && pode(x, k));
      if (n) poe(n, k);
    });
  nomes.forEach((n) => {
    if (novo[n] !== undefined) return;
    const ps = hasPosts() ? (emp(n) || {}).station : '_',
      pp = porPosto[ps] || rasc.turnos.map(() => 0);
    let best = -1,
      bc = Infinity;
    rasc.turnos.forEach((_, k) => {
      if (!pode(n, k)) return;
      const c = pp[k] * 100 + cnt[k];
      if (c < bc) (bc = c), (best = k);
    });
    poe(n, best < 0 ? rasc.pessoas[n] || 0 : best);
  });
  rasc.pessoas = novo;
}
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t.dataset || t.dataset.ferTurno === undefined) return;
  const ef = escFeriado(t.dataset.ferTurno);
  if (!ef) return;
  ef.pessoas[t.dataset.ferNome] = +t.value;
  render();
});
function renderFeriadoEscala() {
  let box = document.getElementById('feriadoEscala');
  const sd = document.getElementById('sundaySchedule');
  if (!box && sd) {
    box = document.createElement('section');
    box.id = 'feriadoEscala';
    box.className = 'sunday-dashboard feriado-escala';
    sd.parentNode.insertBefore(box, sd.nextSibling);
  }
  if (!box) return;
  const lista = feriadosAbertosSemana();
  if (!lista.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  box.innerHTML = lista
    .map((f) => {
      const ef = escFeriado(f.iso),
        loja = lojaNoFeriado(f.d),
        quem = ef && ef.ok ? week().employees.filter((e) => ef.pessoas[e.name] !== undefined) : [],
        linhas = quem
          .map((e) => {
            const t = ef.turnos[ef.pessoas[e.name]] || {},
              sel =
                ef.turnos.length > 1 && !week().travada
                  ? `<select class="tbl-sel" data-fer-turno="${f.iso}" data-fer-nome="${escape(e.name)}" aria-label="Turno do feriado de ${escape(e.name)}">${ef.turnos.map((x, i) => `<option value="${i}" ${i === ef.pessoas[e.name] ? 'selected' : ''}>${escape(x.nome)}</option>`).join('')}</select>`
                  : escape(t.nome || '');
            return `<tr><td>${escape(e.name)}</td>${hasPosts() ? `<td>${escape(POST_NAMES[e.station] || '')}</td>` : ''}<td>${sel}</td><td>${t.ini || ''}</td><td>${t.alm ? t.alm + '–' + time(mins(t.alm) + ALM_FER) : '—'}</td><td>${t.fim || ''}</td></tr>`;
          })
          .join('');
      return `<div class="section-heading"><div><p class="eyebrow">FERIADO · ESCALA PRÓPRIA</p><h2>${escape(f.h.name)} · ${short(f.d)}</h2><p>Loja aberta ${time(loja.abre)}–${time(loja.fecha)}. Esse dia não entra na escala da semana: quem não for escalado não trabalha, sem perder folga.</p></div><div class="fer-botoes"><button type="button" class="button" data-fer-abre="${f.iso}">${ef && ef.ok ? 'Editar escala do feriado' : 'Escalar feriado'}</button>${
        ef && ef.ok ? `<button type="button" class="button outline" data-fer-print="${f.iso}">🖨 Imprimir feriado</button>` : ''
      }${setoresDoFeriado().length > 1 ? `<button type="button" class="button outline" data-fer-print="${f.iso}" data-todos="1">🖨 Feriado · loja toda</button>` : ''}</div></div>${
        ef && ef.ok
          ? `<div class="table-wrap"><table class="fer-tab"><thead><tr><th>Colaboradora</th>${hasPosts() ? '<th>Posto</th>' : ''}<th>Turno</th><th>Entrada</th><th>Almoço</th><th>Saída</th></tr></thead><tbody>${linhas || `<tr><td colspan="5">Ninguém escalado.</td></tr>`}</tbody></table></div>`
          : '<p class="fer-falta">⚠️ Falta fazer a escala deste feriado. Enquanto não fizer, a semana fica com erro e não imprime.</p>'
      }`;
    })
    .join('');
}
/* modelos de turno do feriado: 2 equipes (entrada e saída) ou todos o dia inteiro com almoço escalonado */
function turnosModeloFeriado(modo, d, wi, nAlm = 3) {
  const { abre, fecha } = lojaNoFeriado(d),
    span = fecha - abre,
    work = workDuration(week().model, wi),
    r30 = (x) => Math.round(x / 30) * 30;
  if (span <= 360) return [{ nome: 'Turno do feriado', ini: time(abre), fim: time(fecha), alm: '' }];
  if (modo === 'duas') {
    /* até 12h de loja aberta: duas metades de até 6h, sem almoço. Mais que isso: duas equipes de jornada cheia
       (uma entra na abertura, a outra sai no fechamento), cada uma com 2h de almoço, sem almoçarem juntas */
    if (span <= 720) {
      const meio = abre + Math.round(span / 2 / 5) * 5;
      return [
        { nome: 'Equipe da entrada', ini: time(abre), fim: time(meio), alm: '' },
        { nome: 'Equipe da saída', ini: time(meio), fim: time(fecha), alm: '' },
      ];
    }
    const dur = Math.min(work + ALM_FER, span),
      a1 = r30(abre + 240),
      ini2 = fecha - dur,
      [lo2, hi2] = [ini2 + 60, fecha - 60 - ALM_FER],
      a2 = Math.min(hi2, Math.max(lo2, a1 + ALM_FER));
    return [
      { nome: 'Equipe da entrada', ini: time(abre), fim: time(abre + dur), alm: time(a1) },
      { nome: 'Equipe da saída', ini: time(ini2), fim: time(fecha), alm: time(a2) },
    ];
  }
  /* dia inteiro: todos entram na abertura e saem juntos; o almoço é escalonado (um leque de horários) */
  const fim = Math.min(fecha, abre + work + ALM_FER),
    out = [];
  let a0 = r30(abre + 240);
  for (let k = 0; k < nAlm; k++) {
    const al = a0 + k * 60;
    if (al < abre + 60 || al + ALM_FER > fim - 60) break;
    out.push({ nome: 'Dia inteiro · almoço ' + time(al), ini: time(abre), fim: time(fim), alm: time(al) });
  }
  return out.length ? out : [{ nome: 'Dia inteiro', ini: time(abre), fim: time(fim), alm: time(r30(abre + 240)) }];
}
function coberturaFeriado(rasc) {
  const ini = Math.min(...rasc.turnos.map((t) => mins(t.ini))),
    fim = Math.max(...rasc.turnos.map((t) => mins(t.fim))),
    out = [];
  for (let h = Math.floor(ini / 60) * 60; h < fim; h += 60) {
    const p = h + 30;
    const n = Object.values(rasc.pessoas).filter((ti) => {
      const m = turnoFerMin(rasc.turnos[ti] || {});
      return p >= m.a && p < m.b && !(m.alm && p >= m.alm[0] && p < m.alm[1]);
    }).length;
    out.push([time(h).slice(0, 2) + 'h', n]);
  }
  return out;
}
/* ===== Build 203: ferramentas do feriado (mínimo por posto, contador, sugestão, copiar, loja toda, imprimir) ===== */
/* roda fn com outro setor selecionado (mesma semana) e volta ao setor de antes */
function noSetor(k, fn) {
  const s0 = state.selectedSector;
  state.selectedSector = k;
  try {
    return fn();
  } finally {
    state.selectedSector = s0;
  }
}
/* setores com gente cadastrada na semana (conta presa a um setor: só ele) */
function setoresDoFeriado(wi = state.selectedWeek) {
  if (window.SETOR_TRAVADO) return [window.SETOR_TRAVADO];
  return Object.keys(SECTORS).filter((k) => {
    const s = state.sectors && state.sectors[k],
      w = s && s.weeks && s.weeks[wi];
    return w && w.employees.some((e) => e.name);
  });
}
/* quantos feriados a pessoa trabalhou no ano (escalas de feriado salvas em qualquer setor), sem contar o feriado `exceto` */
function feriadosNoAno(nome, ano, exceto) {
  let n = 0;
  Object.values(state.sectors || {}).forEach((s) =>
    Object.entries((s && s.feriadoEscala) || {}).forEach(([d, ef]) => {
      if (d !== exceto && d.slice(0, 4) === String(ano) && ef && ef.ok && ef.pessoas && ef.pessoas[nome] !== undefined) n++;
    }),
  );
  return n;
}
/* mínimo de pessoas por posto no feriado: o que o gerente pôs neste feriado, senão o mínimo do domingo */
function minFeriado(rasc, k) {
  const v = rasc.min && rasc.min[k];
  if (Number.isFinite(v)) return v;
  return k ? sundayPostMin(k) : sundayMin();
}
function gruposFeriado(wi = state.selectedWeek) {
  const emps = week().employees.filter((e) => e.name && !saiuDaSemana(e, wi)); /* build 280: quem saiu (ou ainda não entrou) não entra no feriado */
  return hasPosts() ? postKeys().map((k) => [k, emps.filter((e) => e.station === k)]).filter((g) => g[1].length) : [['', emps]];
}
/* postos abaixo do mínimo: [[nomeDoPosto, escaladas, mínimo]] */
function faltasFeriado(rasc) {
  return gruposFeriado()
    .map(([k, l]) => [k ? POST_NAMES[k] || k : 'Equipe', l.filter((e) => rasc.pessoas[e.name] !== undefined).length, Math.min(minFeriado(rasc, k), l.length)])
    .filter((x) => x[1] < x[2]);
}
/* sugere quem trabalha: em cada posto, o mínimo do feriado; primeiro quem trabalhou MENOS feriados no ano
   (empate: revezamento que muda a cada data), só quem não tem bloqueio; distribui pelos turnos com menos gente do posto */
function sugereFeriado(rasc, f, wi) {
  const ano = f.d.getFullYear(),
    semente = f.d.getMonth() * 31 + f.d.getDate(),
    pessoas = {},
    total = rasc.turnos.map(() => 0);
  gruposFeriado(wi).forEach(([k, l]) => {
    const precisa = Math.min(minFeriado(rasc, k), l.length),
      carga = rasc.turnos.map(() => 0);
    l.map((e, i) => ({ e, n: feriadosNoAno(e.name, ano, f.iso), r: (i * 7 + semente) % Math.max(1, l.length) }))
      .filter((c) => rasc.turnos.some((t) => !bloqueioFeriado(c.e, f.d, t, wi, f.key)))
      .sort((a, b) => a.n - b.n || a.r - b.r)
      .slice(0, precisa)
      .forEach((c) => {
        let best = -1;
        rasc.turnos.forEach((t, ti) => {
          if (bloqueioFeriado(c.e, f.d, t, wi, f.key)) return;
          if (best < 0 || carga[ti] < carga[best] || (carga[ti] === carga[best] && total[ti] < total[best])) best = ti;
        });
        if (best < 0) return;
        pessoas[c.e.name] = best;
        carga[best]++;
        total[best]++;
      });
  });
  /* setor sem mínimo definido (todos os postos com 0): põe ao menos 1 pessoa em cada turno */
  if (!Object.keys(pessoas).length) {
    const livres = week()
      .employees.filter((e) => e.name && !saiuDaSemana(e, wi))
      .map((e, i) => ({ e, n: feriadosNoAno(e.name, ano, f.iso), r: (i * 7 + semente) % 97 }))
      .sort((x, y) => x.n - y.n || x.r - y.r);
    rasc.turnos.forEach((t, ti) => {
      const c = livres.find((x) => pessoas[x.e.name] === undefined && !bloqueioFeriado(x.e, f.d, t, wi, f.key));
      if (c) pessoas[c.e.name] = ti;
    });
  }
  return pessoas;
}
/* escalas de feriado já feitas que dá para copiar: este setor em outras datas e outros setores nesta data */
function copiasFeriado(isoD) {
  const out = [];
  Object.entries(sector().feriadoEscala || {}).forEach(([d, ef]) => {
    if (d === isoD || !ef || !ef.ok) return;
    const dd = new Date(d + 'T12:00:00'),
      h = holiday(dd);
    out.push({ v: state.selectedSector + '|' + d, rot: (h ? h.name : 'Feriado') + ' · ' + short(dd), pessoas: true, d });
  });
  out.sort((a, b) => (a.d < b.d ? 1 : -1));
  setoresDoFeriado().forEach((k) => {
    if (k === state.selectedSector) return;
    const ef = state.sectors[k] && state.sectors[k].feriadoEscala && state.sectors[k].feriadoEscala[isoD];
    if (ef && ef.ok) out.push({ v: k + '|' + isoD, rot: SECTORS[k] + ' · este feriado (só os turnos)', pessoas: false });
  });
  return out;
}
/* folha própria do feriado: um setor ou a loja toda (cada setor com a sua tabela, agrupada por turno) */
async function imprimeFeriado(isoD, todos) {
  const d = new Date(isoD + 'T12:00:00'),
    h = feriadoAberto(d);
  if (!h) return;
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
  let logo = '';
  try {
    const r = await fetch('logo.png'),
      b = await r.blob();
    logo = await new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(fr.result);
      fr.onerror = () => ok('');
      fr.readAsDataURL(b);
    });
  } catch (e) {}
  const loja = lojaNoFeriado(d),
    setores = todos ? setoresDoFeriado() : [state.selectedSector],
    faltam = [];
  const blocos = setores
    .map((k) =>
      noSetor(k, () => {
        const ef = escFeriado(isoD);
        if (!ef || !ef.ok) {
          faltam.push(SECTORS[k]);
          return '';
        }
        const emps = week().employees.filter((e) => ef.pessoas[e.name] !== undefined);
        const linhas = ef.turnos
          .map((t, ti) => {
            const g = emps.filter((e) => ef.pessoas[e.name] === ti);
            if (!g.length) return '';
            return `<tr class="grp"><td colspan="${hasPosts() ? 2 : 1}">${esc(t.nome || 'Turno')} · ${t.ini} às ${t.fim}${t.alm ? ' · almoço ' + t.alm + '–' + time(mins(t.alm) + ALM_FER) : ' · sem almoço'} · ${g.length} pessoa${g.length > 1 ? 's' : ''}</td></tr>${g
              .map((e) => `<tr><td class="n">${esc(e.name)}</td>${hasPosts() ? `<td>${esc(POST_NAMES[e.station] || '')}</td>` : ''}</tr>`)
              .join('')}`;
          })
          .join('');
        return `<div class="setor"><h2>${esc(SECTORS[k])} <small>${emps.length} pessoa${emps.length === 1 ? '' : 's'}</small></h2><table><thead><tr><th${hasPosts() ? ' style="width:50%"' : ''}>Colaboradora</th>${hasPosts() ? '<th>Posto</th>' : ''}</tr></thead><tbody>${linhas}</tbody></table></div>`;
      }),
    )
    .join('');
  if (!blocos) return toast('Erro: ' + (todos ? 'nenhum setor fez' : 'este setor ainda não fez') + ' a escala deste feriado.');
  const css = `@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111}.top{display:flex;align-items:center;gap:12px;border-bottom:3px solid #f7c82c;padding-bottom:3mm;margin-bottom:4mm}.top img{height:14mm}.top h1{margin:0;font-size:17pt;color:#173766}.top p{margin:1mm 0 0;font-size:10pt;color:#444}.setor{break-inside:avoid;margin-bottom:5mm}.setor h2{font-size:12pt;color:#b91c1c;margin:0 0 2mm;text-transform:uppercase;letter-spacing:.3px}.setor h2 small{color:#555;font-size:9pt;text-transform:none;font-weight:normal}table{width:100%;border-collapse:collapse;font-size:11pt}th{background:#f5f7fa;color:#173766;font-size:8.5pt;text-transform:uppercase;text-align:left;padding:1.5mm 2mm;border-bottom:1px solid #ccd}td{padding:1.8mm 2mm;border-bottom:1px solid #666;font-weight:bold}td.n{font-weight:bold}tr.grp td{background:#173766;color:#fff;font-weight:bold;font-size:9.5pt;padding:1.3mm 2mm}.rod{margin-top:4mm;font-size:9pt;color:#555;border-top:1px solid #ddd;padding-top:2mm}`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Feriado ${esc(h.name)} ${short(d)}</title><style>${css}</style></head><body><div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${esc(comCidade('Escala do feriado · ' + h.name))}</h1><p>${DAYS[d.getDay()][1].replace('.', '')} ${short(d)} · loja aberta ${time(loja.abre)}–${time(loja.fecha)}${todos ? ' · loja toda' : ' · ' + esc(SECTORS[state.selectedSector])}</p></div></div>${blocos}<p class="rod">Quem não está nesta lista não trabalha no feriado (não perde folga).${faltam.length ? ' <b>Sem escala ainda: ' + esc(faltam.join(', ')) + '.</b>' : ''}</p></body></html>`;
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  document.body.appendChild(fr);
  fr.onload = () =>
    setTimeout(() => {
      try {
        fr.contentWindow.focus();
        fr.contentWindow.print();
      } catch (e) {
        toast('Não deu para imprimir aqui.');
      }
      setTimeout(() => fr.remove(), 120000);
    }, 400);
  window.ULTIMA_FOLHA_FERIADO = html; /* para os testes */
  fr.srcdoc = html;
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-fer-print]');
  if (b) imprimeFeriado(b.dataset.ferPrint, b.dataset.todos === '1');
});
function abreEscalaFeriado(isoD) {
  const f = feriadosAbertosSemana().find((x) => x.iso === isoD);
  if (!f) return;
  /* build 337: a escala do feriado faz parte da semana; travada não muda */
  if (week().travada) return alertaTravada([state.selectedWeek + 1], 'mudar a escala do feriado');
  const wi = state.selectedWeek,
    atual = escFeriado(isoD),
    loja = lojaNoFeriado(f.d);
  const rasc = atual ? JSON.parse(JSON.stringify(atual)) : { modo: 'duas', turnos: turnosModeloFeriado('duas', f.d, wi), pessoas: {} };
  rasc.modo = rasc.modo || 'livre';
  rasc.min = rasc.min || {};
  const ajuda = {}; /* build 341: explicações longas atrás do "?" */
  let avisoMin = false; /* salvar abaixo do mínimo pede um segundo clique */
  const lojaToda = !window.SETOR_TRAVADO && setoresDoFeriado(wi).length > 1;
  rasc.turnos.forEach((t, i) => (t.nome = 'Turno ' + (i + 1)));
  const domModelo = turnosDomingo(sector().weeks[wi]);
  let aba = atual ? 'pessoas' : 'turnos';
  const ov = document.createElement('div');
  ov.className = 'ask-overlay';
  ov.innerHTML = '<div class="ask-box fer-box" role="dialog" aria-modal="true" aria-label="Escala do feriado"></div>';
  const box = ov.querySelector('.fer-box');
  const desenha = () => {
    const probs = rasc.turnos.map((t) => problemasTurnoFeriado(t, f.d, wi));
    const emps = week().employees.filter((e) => e.name && !saiuDaSemana(e, wi)),
      grupos = hasPosts() ? postKeys().map((k) => [k, emps.filter((e) => e.station === k)]).filter((g) => g[1].length) : [['', emps]];
    const modos = [
      ['duas', '2 equipes', 'Uma equipe abre a loja e outra fecha (turno da entrada e turno da saída).'],
      ['inteiro', 'Todos o dia inteiro', 'Todo mundo entra na abertura e sai junto; o almoço é escalonado em horários diferentes.'],
      ['livre', 'Personalizado', 'Monte os turnos como quiser, como na aba Turnos.'],
    ];
    /* mesmo visual da aba Turnos: modelo em botões (como 5x2/6x1) e um cartão por turno com Entrada, Saída, Saída para almoço e Retorno */
    const copias = copiasFeriado(isoD);
    const copiaHtml = copias.length
      ? `<div class="fer-copia"><label for="ferCopiaDe">Copiar de outro feriado</label><div class="fer-copia-l"><select id="ferCopiaDe">${copias.map((c) => `<option value="${c.v}">${escape(c.rot)}</option>`).join('')}</select><button type="button" class="button outline" data-fer-copia="turnos">Copiar turnos</button>${
          copias.some((c) => c.pessoas) ? '<button type="button" class="button outline" data-fer-copia="tudo">Copiar turnos e pessoas</button>' : ''
        }</div></div>`
      : '';
    const turnosHtml = copiaHtml + `<div class="setting-block fer-bloco"><label>Modelo de turno</label><div class="model-toggle fer-modos" role="radiogroup">${modos
      .map(([k, n]) => `<label class="model-button fer-modo${rasc.modo === k ? ' active on' : ''}"><input type="radio" name="ferModo" value="${k}" ${rasc.modo === k ? 'checked' : ''}>${n}</label>`)
      .join('')}</div><p class="helper">${modos.find((m) => m[0] === rasc.modo)[2]}</p>${
      rasc.modo === 'inteiro'
        ? `<label class="fer-nalm">Horários de almoço (leque)<select id="ferNAlm">${[1, 2, 3, 4].map((n) => `<option value="${n}" ${rasc.turnos.length === n ? 'selected' : ''}>${n} horário${n > 1 ? 's' : ''}</option>`).join('')}</select></label>`
        : ''
    }</div><div class="fer-cards">${rasc.turnos
      .map((t, i) => {
        const longo = mins(t.fim) - mins(t.ini) > 360,
          comAlm = longo || t.alm;
        return `<div class="shift-card fer-card${probs[i].length ? ' fer-card-erro' : ''}"><div class="fer-card-top"><span class="fer-tnome fer-tnome-fixo">${escape((t.nome = 'Turno ' + (i + 1)))}</span>${
          rasc.turnos.length > 1 ? `<button type="button" class="fer-card-del" data-ft-del="${i}" title="Remover este turno" aria-label="Remover ${escape(t.nome)}">✕</button>` : ''
        }</div><div class="time-grid"><label>Entrada<input type="time" data-ft="${i}" data-c="ini" value="${t.ini}"></label><label>Saída<input type="time" data-ft="${i}" data-c="fim" value="${t.fim}"></label>${
          comAlm
            ? `<label>Saída para almoço<input type="time" data-ft="${i}" data-c="alm" value="${t.alm || ''}"></label><label>Retorno (+2h)<input type="time" value="${t.alm ? time(mins(t.alm) + ALM_FER) : ''}" disabled></label>`
            : '<p class="helper fer-semalm" style="grid-column:1/-1">Até 6h de turno: sem almoço.</p>'
        }<label>Mínimo de pessoas<input type="number" min="0" max="50" data-ft="${i}" data-c="min" value="${+t.min || 0}"></label></div><p class="helper">Trabalho: <b>${hm(Math.max(0, turnoFerMin(t).trab))}</b></p>${probs[i].length ? `<p class="fer-erro">${escape(probs[i].join('; '))}</p>` : ''}</div>`;
      })
      .join('')}<button type="button" class="fer-card-add" data-ft-add="1">+ Adicionar turno</button></div>${
      domModelo ? `<p class="fer-usa-dom"><button type="button" class="button outline" data-fer-dom="1">Usar os turnos do domingo ${short(date('domingo', wi)).slice(0, 5)} como modelo</button></p>` : ''
    }`;
    const cob = coberturaFeriado(rasc),
      avisos = Object.keys(rasc.pessoas).length ? problemasCoberturaFeriado(rasc, f.d) : [];
    const ano = f.d.getFullYear(),
      faltas = faltasFeriado(rasc);
    const pessoasHtml = `<div class="fer-sug"><button type="button" class="button secondary" data-fer-sugere="1">✨ Sugerir quem trabalha</button><button type="button" class="ajuda-btn" data-fer-ajuda="sug" aria-expanded="${!!ajuda.sug}" title="Como funciona?" aria-label="Como funciona?">?</button><p class="helper fer-ajuda" ${ajuda.sug ? '' : 'hidden'}>Escolhe o mínimo de cada posto, primeiro quem trabalhou menos feriados em ${ano}, sem quem passaria do limite de dias seguidos ou das 11h de descanso. Substitui a seleção atual.</p></div>${
      faltas.length ? `<p class="fer-falta-min">⚠️ Abaixo do mínimo: ${faltas.map((x) => escape(x[0]) + ' ' + x[1] + ' de ' + x[2]).join(' · ')}</p>` : ''
    }<p class="fer-cob"><b>Na loja por hora:</b> ${cob.map(([h, n]) => `<span class="${n < 2 ? 'baixo' : ''}">${h} ${n}</span>`).join(' ')}</p>${
      rasc.turnos.length > 1 && Object.keys(rasc.pessoas).length ? '<p><button type="button" class="button outline" data-fer-dist="1">Distribuir nos turnos</button></p>' : ''
    }${avisos.length ? `<p class="fer-erro">⚠️ ${escape(avisos.join(' '))}</p>` : ''}${grupos
      .map(([k, l]) => {
        const n = l.filter((e) => rasc.pessoas[e.name] !== undefined).length,
          mn = minFeriado(rasc, k),
          baixo = n < Math.min(mn, l.length);
        return (
          `<div class="fer-posto${baixo ? ' baixo' : ''}"><span>${k ? escape(POST_NAMES[k] || k) : 'Equipe'} · ${n} escalada${n === 1 ? '' : 's'}</span><label>mínimo <input type="number" min="0" max="50" data-fmin="${k}" value="${mn}" aria-label="Mínimo de ${escape(k ? POST_NAMES[k] || k : 'pessoas')} no feriado"></label></div>` +
          l
            .map((e) => {
              const sel = rasc.pessoas[e.name],
                blq = bloqueioFeriado(e, f.d, sel !== undefined ? rasc.turnos[sel] : rasc.turnos[0], wi, f.key),
                nf = feriadosNoAno(e.name, ano, isoD);
              return `<div class="fer-pessoa${blq ? ' blq' : ''}"><label><input type="checkbox" data-fp="${escape(e.name)}" ${sel !== undefined ? 'checked' : ''} ${blq && sel === undefined ? 'disabled' : ''}> ${escape(e.name)}</label><small class="fer-cont${nf ? ' tem' : ''}" title="Feriados trabalhados em ${ano} (sem contar este)">${nf} feriado${nf === 1 ? '' : 's'} em ${ano}</small>${
                sel !== undefined ? `<select data-fps="${escape(e.name)}">${rasc.turnos.map((t, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${escape(t.nome)} · ${t.ini}–${t.fim}</option>`).join('')}</select>` : ''
              }${blq ? `<small class="fer-blq">${escape(blq)}</small>` : ''}</div>`;
            })
            .join('')
        );
      })
      .join('')}`;
    const lojaHtml = lojaToda
      ? `<p class="helper">Situação deste feriado em cada setor. <button type="button" class="ajuda-btn" data-fer-ajuda="loja" aria-expanded="${!!ajuda.loja}" title="Como funciona?" aria-label="Como funciona?">?</button></p><p class="helper fer-ajuda" ${ajuda.loja ? '' : 'hidden'}>Os outros setores podem usar os mesmos turnos deste e receber a sugestão de quem trabalha (o mínimo de cada posto, quem trabalhou menos feriados). Depois, confira em cada setor.</p><div class="table-wrap"><table class="fer-loja"><thead><tr><th>Setor</th><th>Situação</th><th></th></tr></thead><tbody>${setoresDoFeriado(wi)
          .map((k) => {
            const ef = k === state.selectedSector ? (Object.keys(rasc.pessoas).length ? { ok: true, pessoas: rasc.pessoas, rasc: 1 } : null) : state.sectors[k].feriadoEscala && state.sectors[k].feriadoEscala[isoD];
            const n = ef && ef.ok ? Object.keys(ef.pessoas || {}).length : 0;
            return `<tr><td><b>${escape(SECTORS[k])}</b>${k === state.selectedSector ? ' <small>(aberto agora)</small>' : ''}</td><td>${ef && ef.ok ? `<span class="fer-ok">✔ ${n} pessoa${n === 1 ? '' : 's'}${ef.rasc ? ' (falta salvar)' : ''}</span>` : '<span class="fer-nao">⚠ falta escalar</span>'}</td><td>${
              k === state.selectedSector ? '' : `<button type="button" class="link-btn" data-fer-setor="${k}">abrir este setor</button>`
            }</td></tr>`;
          })
          .join('')}</tbody></table></div><label class="check-row fer-refaz"><input type="checkbox" id="ferRefaz"> Refazer também os setores que já estão escalados</label><button type="button" class="button secondary" data-fer-loja="1">Escalar os outros setores com os turnos deste</button>`
      : '';
    box.innerHTML = `<h3>${escape(f.h.name)} · ${short(f.d)} <button type="button" class="ajuda-btn" data-fer-ajuda="dia" aria-expanded="${!!ajuda.dia}" title="Como funciona?" aria-label="Como funciona?">?</button></h3><p class="helper">Loja aberta ${time(loja.abre)}–${time(loja.fecha)}</p><p class="helper fer-ajuda" ${ajuda.dia ? '' : 'hidden'}>O horário do feriado se muda na aba Regras. Até 6h de turno: sem almoço; mais de 6h: almoço de 2h. Esse dia não entra na escala da semana: quem não for escalado não trabalha e não perde folga.</p>
<div class="fer-abas" role="tablist"><button type="button" role="tab" data-fer-aba="turnos" class="${aba === 'turnos' ? 'on' : ''}">1. Turnos do feriado</button><button type="button" role="tab" data-fer-aba="pessoas" class="${aba === 'pessoas' ? 'on' : ''}">2. Quem trabalha (${Object.keys(rasc.pessoas).length})</button>${
      lojaToda ? `<button type="button" role="tab" data-fer-aba="loja" class="${aba === 'loja' ? 'on' : ''}">3. Loja toda</button>` : ''
    }</div>
<div class="fer-aba">${aba === 'turnos' ? turnosHtml : aba === 'loja' ? lojaHtml : pessoasHtml}</div>
<div class="ask-actions"><p class="fer-msg" role="alert"></p><button type="button" class="button outline" data-fx="0">Cancelar</button>${aba === 'turnos' ? '<button type="button" class="button outline" data-fer-aba="pessoas">Próximo: quem trabalha →</button>' : ''}<button type="button" class="button" data-fx="1">Salvar escala do feriado</button></div>`;
  };
  const msg = (t) => (box.querySelector('.fer-msg').textContent = t || '');
  const remapeia = (n) => Object.keys(rasc.pessoas).forEach((p) => (rasc.pessoas[p] = Math.min(rasc.pessoas[p], n - 1)));
  box.addEventListener('change', (ev) => {
    const t = ev.target;
    if (t.name === 'ferModo') {
      rasc.modo = t.value;
      if (t.value !== 'livre') {
        rasc.turnos = turnosModeloFeriado(t.value, f.d, wi);
        /* no dia inteiro, distribui quem já estava escalado pelos horários de almoço */
        const nomes = Object.keys(rasc.pessoas);
        nomes.forEach((p, i) => (rasc.pessoas[p] = t.value === 'inteiro' ? i % rasc.turnos.length : Math.min(rasc.pessoas[p], rasc.turnos.length - 1)));
      }
    } else if (t.id === 'ferNAlm') {
      rasc.turnos = turnosModeloFeriado('inteiro', f.d, wi, +t.value);
      Object.keys(rasc.pessoas).forEach((p, i) => (rasc.pessoas[p] = i % rasc.turnos.length));
    } else if (t.dataset.ft !== undefined) {
      const tt = rasc.turnos[+t.dataset.ft];
      tt[t.dataset.c] = t.dataset.c === 'min' ? Math.max(0, +t.value || 0) : t.value;
      if (t.dataset.c === 'ini' || t.dataset.c === 'fim') {
        if (mins(tt.fim) - mins(tt.ini) > 360 && !tt.alm) tt.alm = time(Math.round((mins(tt.ini) + 240) / 30) * 30);
        if (mins(tt.fim) - mins(tt.ini) <= 360) tt.alm = '';
      }
      if (rasc.modo !== 'livre' && t.dataset.c !== 'nome' && t.dataset.c !== 'min') rasc.modo = 'livre';
    } else if (t.dataset.fp !== undefined) {
      if (t.checked) {
        /* no dia inteiro, cada nova pessoa vai para o horário de almoço com menos gente */
        const cnt = rasc.turnos.map((_, i) => Object.values(rasc.pessoas).filter((x) => x === i).length);
        rasc.pessoas[t.dataset.fp] = rasc.modo === 'inteiro' ? cnt.indexOf(Math.min(...cnt)) : 0;
      } else delete rasc.pessoas[t.dataset.fp];
    } else if (t.dataset.fps !== undefined) rasc.pessoas[t.dataset.fps] = +t.value;
    else if (t.dataset.fmin !== undefined) rasc.min[t.dataset.fmin] = Math.max(0, Math.min(50, Math.floor(+t.value) || 0));
    else return;
    avisoMin = false;
    desenha();
  });
  box.addEventListener('click', (ev) => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.dataset.ferAjuda) {
      ev.stopPropagation(); /* o "?" das outras telas tem um clique próprio no documento */
      ajuda[b.dataset.ferAjuda] = !ajuda[b.dataset.ferAjuda];
      desenha();
    } else if (b.dataset.ferAba) {
      aba = b.dataset.ferAba;
      desenha();
    } else if (b.dataset.ferDom) {
      rasc.turnos = JSON.parse(JSON.stringify(domModelo));
      rasc.modo = 'livre';
      remapeia(rasc.turnos.length);
      desenha();
      msg('Turnos do domingo copiados. Confira se cabem no horário do feriado.');
    } else if (b.dataset.ferDist) {
      distribuiFeriado(rasc, f.d, wi, f.key);
      desenha();
    } else if (b.dataset.ftAdd) {
      const ult = rasc.turnos[rasc.turnos.length - 1];
      rasc.turnos.push({ nome: 'Turno ' + (rasc.turnos.length + 1), ini: ult ? ult.ini : time(loja.abre), fim: ult ? ult.fim : time(Math.min(loja.fecha, loja.abre + 360)), alm: ult ? ult.alm : '' });
      rasc.modo = 'livre';
      desenha();
    } else if (b.dataset.ftDel !== undefined) {
      const i = +b.dataset.ftDel;
      rasc.turnos.splice(i, 1);
      Object.keys(rasc.pessoas).forEach((n) => {
        if (rasc.pessoas[n] === i) rasc.pessoas[n] = 0;
        else if (rasc.pessoas[n] > i) rasc.pessoas[n]--;
      });
      rasc.modo = 'livre';
      desenha();
    } else if (b.dataset.ferSugere) {
      rasc.pessoas = sugereFeriado(rasc, f, wi);
      avisoMin = false;
      desenha();
      const fl = faltasFeriado(rasc);
      msg(fl.length ? 'Sugestão feita, mas faltou gente sem bloqueio em: ' + fl.map((x) => x[0] + ' (' + x[1] + ' de ' + x[2] + ')').join(', ') + '.' : '');
    } else if (b.dataset.ferCopia) {
      const sel = box.querySelector('#ferCopiaDe'),
        [k, d] = String((sel && sel.value) || '').split('|'),
        src = k && state.sectors[k] && state.sectors[k].feriadoEscala && state.sectors[k].feriadoEscala[d];
      if (!src) return;
      rasc.modo = src.modo || 'livre';
      rasc.turnos = clone(src.turnos);
      rasc.min = clone(src.min || {});
      const comPessoas = b.dataset.ferCopia === 'tudo' && k === state.selectedSector;
      if (comPessoas) {
        const fora = [];
        rasc.pessoas = {};
        Object.entries(src.pessoas || {}).forEach(([n, ti]) => {
          const e = week().employees.find((x) => x.name === n);
          if (!e) return fora.push(n + ' (não está no setor)');
          const blq = bloqueioFeriado(e, f.d, rasc.turnos[ti], wi, f.key);
          if (blq) return fora.push(n + ' (' + blq + ')');
          rasc.pessoas[n] = Math.min(ti, rasc.turnos.length - 1);
        });
        aba = 'pessoas';
        desenha();
        msg(fora.length ? 'Copiado. Ficaram de fora: ' + fora.join('; ') + '.' : '');
      } else {
        remapeia(rasc.turnos.length);
        desenha();
        msg('');
      }
      toast('Turnos copiados' + (comPessoas ? ' com as pessoas' : '') + '. Confira e salve.', true);
    } else if (b.dataset.ferSetor) {
      ov.remove();
      state.selectedSector = b.dataset.ferSetor;
      render();
      abreEscalaFeriado(isoD);
    } else if (b.dataset.ferLoja) {
      if (!Object.keys(rasc.pessoas).length) rasc.pessoas = sugereFeriado(rasc, f, wi); /* este setor ainda sem ninguém: sugere também */
      if (!salva(true, true)) return;
      const refaz = !!(box.querySelector('#ferRefaz') || {}).checked,
        feitos = [],
        pulou = [];
      setoresDoFeriado(wi).forEach((k) => {
        if (k === state.selectedSector) return;
        noSetor(k, () => {
          if (sector().weeks[wi].travada) return pulou.push(SECTORS[k] + ' (semana travada)');
          const ja = escFeriado(isoD);
          if (ja && ja.ok && !refaz) return pulou.push(SECTORS[k]);
          const r = { modo: rasc.modo, turnos: clone(rasc.turnos), pessoas: {}, min: {} };
          if (r.turnos.some((t) => problemasTurnoFeriado(t, f.d, wi).length)) return pulou.push(SECTORS[k] + ' (turnos fora do horário)');
          r.pessoas = sugereFeriado(r, f, wi);
          if (!Object.keys(r.pessoas).length) return pulou.push(SECTORS[k] + ' (ninguém sem bloqueio)');
          sector().feriadoEscala = sector().feriadoEscala || {};
          sector().feriadoEscala[isoD] = { ...r, ok: true };
          feitos.push(SECTORS[k] + ' (' + Object.keys(r.pessoas).length + ')');
        });
      });
      ov.remove();
      render();
      toast('Feriado escalado' + (feitos.length ? ': ' + feitos.join(', ') : ' só neste setor') + '.' + (pulou.length ? ' Sem mudança: ' + pulou.join(', ') + '.' : '') + ' Confira cada setor.', true);
    } else if (b.dataset.fx === '0') ov.remove();
    else if (b.dataset.fx === '1') {
      if (salva(false)) {
        ov.remove();
        render();
        toast('Escala do feriado salva: ' + Object.keys(rasc.pessoas).length + ' pessoa(s).', true);
      }
    }
  });
  /* valida e grava a escala deste setor; semMin: não para no aviso de mínimo; quieto: não fecha nem redesenha */
  function salva(semMin, quieto) {
    const pt = rasc.turnos.map((t) => problemasTurnoFeriado(t, f.d, wi)).findIndex((p) => p.length);
    if (pt >= 0) {
      aba = 'turnos';
      desenha();
      msg('Acerte o turno "' + rasc.turnos[pt].nome + '" antes de salvar.');
      return false;
    }
    const blq = Object.keys(rasc.pessoas)
      .map((n) => {
        const e = week().employees.find((x) => x.name === n);
        return e ? [n, bloqueioFeriado(e, f.d, rasc.turnos[rasc.pessoas[n]], wi, f.key)] : null;
      })
      .filter((x) => x && x[1]);
    if (blq.length) {
      msg('Não dá para escalar: ' + blq.map((x) => x[0] + ' (' + x[1] + ')').join('; ') + '.');
      return false;
    }
    if (!Object.keys(rasc.pessoas).length) {
      aba = 'pessoas';
      desenha();
      msg('Escale pelo menos uma pessoa (a loja abre nesse feriado).');
      return false;
    }
    const fl = faltasFeriado(rasc);
    if (fl.length && !semMin && !avisoMin) {
      avisoMin = true;
      aba = 'pessoas';
      desenha();
      avisoMin = true;
      msg('Abaixo do mínimo: ' + fl.map((x) => x[0] + ' ' + x[1] + ' de ' + x[2]).join(', ') + '. Clique em Salvar de novo para salvar assim.');
      return false;
    }
    const s = sector();
    s.feriadoEscala = s.feriadoEscala || {};
    s.feriadoEscala[isoD] = { modo: rasc.modo, turnos: rasc.turnos, pessoas: rasc.pessoas, min: rasc.min, ok: true };
    return true;
  }
  desenha();
  document.body.appendChild(ov);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-fer-abre]');
  if (b) abreEscalaFeriado(b.dataset.ferAbre);
});
/* página extra na impressão: a escala de cada feriado aberto da semana */
function feriadoPrintPages(img, esc, name) {
  return feriadosAbertosSemana()
    .map((f) => {
      const ef = escFeriado(f.iso);
      if (!ef || !ef.ok) return '';
      const rows = week()
        .employees.filter((e) => ef.pessoas[e.name] !== undefined)
        .map((e) => {
          const t = ef.turnos[ef.pessoas[e.name]] || {};
          return `<tr><td>${esc(e.name)}</td>${hasPosts() ? `<td>${esc(POST_NAMES[e.station] || '')}</td>` : ''}<td>${esc(t.nome || '')}</td><td>${t.ini || ''}</td><td>${t.alm ? t.alm + '–' + time(mins(t.alm) + ALM_FER) : '—'}</td><td>${t.fim || ''}</td></tr>`;
        })
        .join('');
      return `<section class="page"><div class="top"><div class="brand">${img}<span class="s"><b style="color:#173766">${esc(comCidade(name))}</b></span></div><div class="mid">Escala do feriado · ${esc(f.h.name)} · ${short(f.d)}</div></div><table class="sun" style="--f:11pt;--r:7mm"><thead><tr><th>Colaboradora</th>${hasPosts() ? '<th>Posto</th>' : ''}<th>Turno</th><th>Entrada</th><th>Almoço</th><th>Saída</th></tr></thead><tbody>${rows}</tbody></table></section>`;
    })
    .join('');
}

const holidayTag = (key, idx = state.selectedWeek) => {
  const h = holiday(date(key, idx)),
    he = horarioEspecial(date(key, idx));
  if (!h && !he) return '';
  return `<small class="holiday-tag">${escape(h ? h.name : he.nome)}${h && h.closed ? ' · fechado' : h && feriadoAberto(date(key, idx)) ? ' · escala do feriado' : he ? ' · ' + escape(he.txt) : ''}</small>`;
};
const hm = (n) => Math.floor(n / 60) + 'h' + (n % 60 ? pad(n % 60) : '');
const worksOn = (e, key, wi = state.selectedWeek) =>
  !closedDay(key, wi) && !ausente(e, key, wi) && (key === 'domingo' ? e.sundayWork : !e.offDays.includes(key));
const NATAL_COMP = ['2026-12-26', '2027-01-02', '2027-02-08', '2027-02-09'];

/* ===== Feriados e horários especiais (aba Regras) ===== */
function feriadosDoPeriodo() {
  const out = new Map(),
    ini = date('domingo', 0),
    fim = new Date(ini.getTime() + 120 * 864e5);
  for (let t = new Date(ini); t <= fim; t = new Date(t.getTime() + 864e5)) {
    const base = holidays(t.getFullYear())[iso(t)] || extraHoliday(t);
    if (base || feriadoCfg(t)) out.set(iso(t), { d: new Date(t), base });
  }
  /* datas cadastradas fora do período (ex.: só daqui a 5 meses) */
  Object.keys(state.settings.feriados || {}).forEach((k) => {
    if (/^\d{4}-/.test(k) && !out.has(k)) {
      const d = new Date(k + 'T12:00:00');
      out.set(k, { d, base: holidays(d.getFullYear())[k] || null });
    }
  });
  return [...out.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1));
}
function feriadosPanel() {
  const cfg = state.settings.feriados || {},
    linhas = feriadosDoPeriodo()
      .map(([k, { d, base }]) => {
        const ov = cfg[k] || {},
          excl = ov.tipo === 'excluido',
          tipo = ov.tipo || (base && base.closed ? 'fechado' : 'normal'),
          nome = ov.nome || (base ? base.name : 'Horário especial'),
          dia = DAYS[d.getDay()][1].replace('.', '') + ' ' + short(d);
        if (excl)
          return `<div class="fer-row fer-excl" data-fer-dia="${k}"><span class="fer-data"><b>${dia}</b> <s>${escape(nome)}</s> <small>(excluído: dia normal de trabalho)</small></span><button type="button" class="link-btn" data-fer-del="${k}" title="Voltar a ser feriado">Desfazer</button></div>`;
        return `<div class="fer-row" data-fer-dia="${k}"><span class="fer-data"><b>${dia}</b> ${escape(nome)}${base ? '' : ov.naoFeriado ? ' <small>(não é feriado)</small>' : ' <small>(cadastrado)</small>'}</span><select data-fer-tipo="${k}" aria-label="Como a loja funciona em ${dia}"><option value="fechado" ${tipo === 'fechado' ? 'selected' : ''}>Loja fechada</option><option value="normal" ${tipo === 'normal' ? 'selected' : ''}>Horário normal</option><option value="especial" ${tipo === 'especial' ? 'selected' : ''}>Horário especial</option></select>${tipo === 'especial' ? `<label>abre <input type="time" data-fer-abre="${k}" value="${ov.abre || ''}" /></label><label>fecha <input type="time" data-fer-fecha="${k}" value="${ov.fecha || ''}" /></label>` : ''}${base && cfg[k] ? `<button type="button" class="link-btn" data-fer-del="${k}" title="Voltar ao padrão deste feriado">padrão</button>` : ''}<button type="button" class="link-btn fer-excluir" data-fer-excluir="${k}" title="${base ? 'A cidade não segue este feriado: vira dia normal de trabalho' : 'Apagar esta data da lista'}">Excluir</button></div>`;
      })
      .join('');
  return `<div class="fer-lista">${linhas || '<p class="helper fica">Nenhum feriado nos próximos meses.</p>'}</div>
  <div class="fer-add"><input type="date" id="ferNovaData" aria-label="Data" /><input type="text" id="ferNovoNome" maxlength="40" placeholder="Nome (ex.: Aniversário da cidade, Véspera de Natal)" /><label class="check-row"><input type="checkbox" id="ferNovoEhFeriado" checked /> é feriado</label><button type="button" class="button outline" id="ferAdd">Adicionar data</button></div>
  <p class="helper">${cctCia() ? 'Pela CCT de Cianorte e Região (cl. 29), Natal, Ano-Novo, Sexta-feira da Paixão e 1º de Maio vêm como loja fechada (em 2027 o 1º de Maio cai num sábado e pode abrir das 8h às 18h); nos demais feriados a loja pode abrir das 8h às 18h (sexta ou sábado até 20h), com 100% sobre as horas.' : cctIvai() ? 'Pela CCT de Ivaiporã e Região (cláusula 28), é proibido trabalhar em feriado nacional, estadual ou municipal sem acordo coletivo: todos vêm como loja fechada. Se a loja tem acordo coletivo para abrir num feriado, mude para Horário normal ou Horário especial.' : 'Natal, Ano-Novo, 1º de Maio e Páscoa já vêm como loja fechada (CCT dos mercados); os demais feriados nacionais e o do Paraná, como horário normal.'} <b>Horário especial</b>: a loja abre e fecha no horário informado (ex.: feriado até 18:00, véspera até 12:00). Quem tem turno até depois sai no fechamento; quem entraria depois do fechamento não trabalha nesse dia (aparece o aviso para você decidir). Para datas que não são feriado (24/12, 31/12), desmarque “é feriado”.</p>`;
}
/* build 337: mudar como a loja funciona num dia muda quem trabalha nele. Se o dia está numa semana travada (de qualquer setor
   ou de um ciclo guardado), avisa e não muda. Devolve true quando está preso. */
function feriadoPreso(k) {
  const onde = [];
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk];
    if (!sec || !sec.weeks) return;
    [{ inicio: state.baseMonday, semanas: sec.weeks }, ...(sec.ciclos || [])].forEach((c) =>
      (c.semanas || []).forEach((w, wi) => {
        if (!w || !w.travada || !c.inicio) return;
        for (let n = 0; n < 7; n++) {
          const d = addDias(c.inicio, 7 * wi + n);
          if (d === k || d.slice(5) === k) onde.push(SECTORS[sk] + ' · Semana ' + (wi + 1) + (c.inicio === state.baseMonday ? '' : ' do ciclo ' + cicloTxt(c.inicio)));
        }
      }),
    );
  });
  if (!onde.length) return false;
  avisaBalao('🔒 Esse dia está numa semana travada:\n' + onde.slice(0, 6).join('\n') + (onde.length > 6 ? '\ne mais ' + (onde.length - 6) : '') + '\n\nMudar o funcionamento da loja nesse dia mudaria a escala dela. Destrave antes e tente de novo. Nada mudou.');
  return true;
}
function refazFeriados() {
  const fp = document.getElementById('feriadosPanel');
  if (fp) fp.innerHTML = feriadosPanel();
}
function setFeriado(k, patch) {
  if (feriadoPreso(k)) return void refazFeriados();
  const f = { ...(state.settings.feriados || {}) };
  f[k] = { ...(f[k] || {}), ...patch };
  state.settings.feriados = f;
  render();
  refazFeriados();
  return true;
}
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || !t.dataset) return;
  if (t.dataset.ferTipo) {
    const k = t.dataset.ferTipo,
      d = new Date(k + 'T12:00:00'),
      base = holidays(d.getFullYear())[k];
    const mudou = setFeriado(k, { tipo: t.value, ...(t.value === 'especial' && !(state.settings.feriados || {})[k]?.fecha ? { fecha: '18:00' } : {}) });
    if (mudou && t.value === 'normal' && base && base.closed) toast(cctCia() ? 'Atenção: pela CCT de Cianorte e Região é vedado atender ao público em ' + base.name + ' (cl. 29, §3º), com multa por empregado. Confirme se a loja vai mesmo abrir.' : cctIvai() ? 'Atenção: pela CCT de Ivaiporã e Região só dá para abrir em ' + base.name + ' com acordo coletivo de trabalho (cláusula 28). Confirme se a loja tem o acordo.' : 'Atenção: pela CCT dos mercados o comércio fica fechado em ' + base.name + '. Confirme se a loja vai mesmo abrir.');
  } else if (t.dataset.ferAbre) setFeriado(t.dataset.ferAbre, { abre: t.value });
  else if (t.dataset.ferFecha) setFeriado(t.dataset.ferFecha, { fecha: t.value });
});
document.addEventListener('click', (ev) => {
  const ex = ev.target.closest && ev.target.closest('[data-fer-excluir]');
  if (ex) {
    if (feriadoPreso(ex.dataset.ferExcluir)) return;
    const k = ex.dataset.ferExcluir,
      d = new Date(k + 'T12:00:00'),
      base = /^\d{4}-/.test(k) && holidays(d.getFullYear())[k],
      f = { ...(state.settings.feriados || {}) };
    if (base) f[k] = { tipo: 'excluido' };
    else delete f[k];
    state.settings.feriados = f;
    render();
    const fp = document.getElementById('feriadosPanel');
    if (fp) fp.innerHTML = feriadosPanel();
    toast(
      base
        ? base.name + ' (' + brData(k) + ') excluído: vira dia normal de trabalho. Dá para desfazer na lista.' + (base.closed ? (cctCia() ? ' Atenção: pela CCT de Cianorte e Região o atendimento ao público é vedado nesse feriado (cl. 29, §3º).' : cctIvai() ? ' Atenção: pela CCT de Ivaiporã e Região só dá para trabalhar em feriado com acordo coletivo.' : ' Atenção: pela CCT dos mercados o comércio fica fechado nesse feriado.') : '')
        : 'Data ' + brData(k) + ' apagada da lista.',
      !(base && base.closed),
    );
    return;
  }
  const del = ev.target.closest && ev.target.closest('[data-fer-del]');
  if (del) {
    if (feriadoPreso(del.dataset.ferDel)) return;
    const f = { ...(state.settings.feriados || {}) };
    delete f[del.dataset.ferDel];
    state.settings.feriados = f;
    render();
    const fp = document.getElementById('feriadosPanel');
    if (fp) fp.innerHTML = feriadosPanel();
    return;
  }
  if (ev.target.closest && ev.target.closest('#ferAdd')) {
    const v = document.getElementById('ferNovaData').value,
      nome = document.getElementById('ferNovoNome').value.trim(),
      eh = document.getElementById('ferNovoEhFeriado').checked;
    if (!v) return toast('Escolha a data.');
    if (!setFeriado(v, { nome: nome || (eh ? 'Feriado municipal' : 'Horário especial'), tipo: eh ? 'normal' : 'especial', ...(eh ? {} : { fecha: '18:00', naoFeriado: true }) })) return;
    toast('Data adicionada: ' + brData(v) + '. Escolha como a loja funciona nesse dia.', true);
  }
});
/* feriados antigos (campo de texto) passam para a lista nova */
function migraFeriadosTexto() {
  const S = state.settings;
  if (!S.extraText || S.feriadosMigrados) return;
  const f = { ...(S.feriados || {}) };
  String(S.extraText)
    .split(/\n|;/)
    .map((x) => x.trim())
    .filter(Boolean)
    .forEach((l) => {
      const m = l.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/);
      if (!m) return;
      let y = m[3] ? +m[3] : 0;
      if (y && y < 100) y += 2000;
      const k = (y ? y + '-' : '') + pad(+m[2]) + '-' + pad(+m[1]),
        d = new Date((y || new Date().getFullYear()) + '-' + pad(+m[2]) + '-' + pad(+m[1]) + 'T12:00:00');
      if (holidays(d.getFullYear())[iso(d)]) return; // já é feriado nacional/estadual: fica como está
      if (!f[k]) f[k] = { tipo: 'normal', nome: 'Feriado cadastrado' };
    });
  S.feriados = f;
  S.feriadosMigrados = true;
}
