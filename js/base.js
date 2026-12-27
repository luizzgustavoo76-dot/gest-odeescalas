/* base.js — constantes, datas, horários, estado salvo e normalização das semanas
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* Recepção e Fiscal: as colaboradoras do mesmo posto não podem folgar no mesmo dia */
const NO_SAME_OFF = ['recepcao', 'fiscal'];
const POST_NAMES = {
  pacote: 'Pacote',
  fiscal: 'Fiscal',
  recepcao: 'Recepção',
  caixa: 'Operadora Caixa',
  equipe: 'Equipe',
  acougue: 'Açougue',
  frios: 'Frios',
  repositorfrios: 'Repositor de Frios',
  trocaetiqueta: 'Troca de Etiqueta',
  cartaz: 'Cartaz',
  limpeza: 'Limpeza',
  deposito: 'Depósito',
  reposicao: 'Reposição',
  producao: 'Produção',
  atendimento: 'Atendimento',
};
/* postos de cada setor (o posto é fixo da colaboradora; o rodízio é de turnos) e postos que precisam ter alguém no domingo */
const SECTOR_POSTS = {
  'frente-caixa': ['caixa', 'pacote', 'fiscal', 'recepcao'],
  'horti-fruit': ['equipe'],
  'acougue-frios': ['acougue', 'frios', 'repositorfrios', 'limpeza'],
  'loja-deposito': ['deposito', 'reposicao', 'trocaetiqueta', 'cartaz', 'limpeza'],
  padaria: ['producao', 'atendimento', 'limpeza'],
};
const SUNDAY_POSTS = {
  'frente-caixa': ['fiscal', 'recepcao'],
  'horti-fruit': [],
  'acougue-frios': ['acougue', 'frios'],
  'loja-deposito': ['deposito', 'reposicao'],
  padaria: ['producao', 'atendimento'],
};
const SUNDAY_POST_MIN = {
  'frente-caixa': { caixa: 2, pacote: 0, fiscal: 1, recepcao: 1 },
  'acougue-frios': { acougue: 2, frios: 2, repositorfrios: 0, limpeza: 0 },
  'loja-deposito': { deposito: 1, reposicao: 1, trocaetiqueta: 0, cartaz: 0, limpeza: 0 },
  padaria: { producao: 1, atendimento: 2, limpeza: 0 },
  'horti-fruit': { equipe: 1 },
};
/* Regras que o gestor pode mudar na aba "Regras" (ficam em state.settings, valem para a conta toda):
   - rules[setor].posts: postos ativos do setor; rules[setor].custom: postos criados pelo gestor;
   - rules[setor].noSameOff: postos cujas pessoas não devem folgar no mesmo dia;
   - rules[setor].podeVazio: postos que podem ficar sem ninguém no dia (folga junta liberada);
   - avoidSaturday: as sugestões evitam folga no sábado (padrão: sim). */
const regras = (s = state.selectedSector) => (state.settings && state.settings.rules && state.settings.rules[s]) || {};
function todosPostos(s = state.selectedSector) {
  return [...(SECTOR_POSTS[s] || []), ...(regras(s).custom || []).map((c) => c.k)];
}
function postosDoSetor(s = state.selectedSector) {
  const r = regras(s),
    oc = r.ocultos || [],
    todos = todosPostos(s).filter((k) => !oc.includes(k)),
    ativos = Array.isArray(r.posts) ? todos.filter((k) => r.posts.includes(k)) : todos;
  return ativos.length ? ativos : todos;
}
function registraPostos() {
  const rs = (state.settings && state.settings.rules) || {};
  Object.keys(rs).forEach((s) => (rs[s].custom || []).forEach((c) => (POST_NAMES[c.k] = c.name)));
}
const noSameOff = () => {
  const r = regras().noSameOff;
  return (Array.isArray(r) ? r : NO_SAME_OFF).filter((k) => postKeys().includes(k));
};
/* postos que podem ficar sem ninguém no mesmo dia (aba Regras → "Pode ficar sem ninguém no dia"), ex.: Depósito, Vigia, Administrativo com folga fixa junta:
   não gera o alerta de posto vazio, e Gerar/Sugerir folgas não separam as folgas dessas pessoas */
/* build 260: "Mínimo no domingo", "Pode ficar sem ninguém" e "Evitar folga em" passam a ser de CADA SEMANA
   (semana.sundayPostMin e semana.regrasPosto = { podeVazio, avoidDays }). Semana sem a sua segue a regra do setor. */
const podeVazio = (k, w = week()) => {
  const r = w && w.regrasPosto && Array.isArray(w.regrasPosto.podeVazio) ? w.regrasPosto.podeVazio : regras().podeVazio;
  return Array.isArray(r) && r.includes(k) && postKeys().includes(k);
};
const evitaSabado = () => !(state.settings && state.settings.avoidSaturday === false);
/* dias em que cada posto deve evitar folga (aba Regras): rules[setor].avoidDays[posto] = ['sábado', ...];
   posto sem lista própria segue o padrão (sábado, se "Evitar folga no sábado" estiver marcado) */
const diasEvitar = (k, w = week()) => {
  const ws = w && w.regrasPosto && w.regrasPosto.avoidDays && w.regrasPosto.avoidDays[k];
  if (Array.isArray(ws)) return ws;
  const l = regras().avoidDays && regras().avoidDays[k];
  return Array.isArray(l) ? l : evitaSabado() ? ['sábado'] : [];
};
const evitaDia = (k, dia, w) => dia !== 'domingo' && diasEvitar(k, w).includes(dia);
/* build 240: preferências do Gerar (aba Regras → "Preferências do Gerar", por setor)
   - folgasSeparadas: ao sortear, evita folgas da pessoa uma do lado da outra (preferência, nunca erro)
   - autoCorrigir: no fim do Gerar e do ciclo novo, roda o "Corrigir todos" sozinho (padrão: sim)
   - domingosIguais: divide os domingos por igual, contando os ciclos guardados do setor */
const folgasSeparadas = (s = state.selectedSector) => regras(s).folgasSeparadas === true;
const autoCorrigir = (s = state.selectedSector) => regras(s).autoCorrigir !== false;
const domingosIguais = (s = state.selectedSector) => regras(s).domingosIguais === true;
/* quantas folgas ficariam coladas se a pessoa folgar no dia `dk` (segunda a sábado), com as outras folgas `offs` da semana:
   dia vizinho de folga, segunda com o domingo da semana de folga, sábado com o domingo da semana seguinte de folga */
function folgaColada(w, wi, e, dk, offs) {
  if (!folgasSeparadas() || !w || !e) return 0;
  const o = DAYS.findIndex((x) => x[0] === dk);
  if (o < 1) return 0;
  let n = 0;
  if (o > 1 && offs.includes(DAYS[o - 1][0])) n++;
  if (o < 6 && offs.includes(DAYS[o + 1][0])) n++;
  if (o === 1 && !e.sundayWork) n++;
  if (o === 6) {
    const ws = sector().weeks,
      nx = ws && ws[wi + 1],
      ne = nx && nx.employees[w.employees.indexOf(e)];
    if (ne && !ne.sundayWork) n++;
  }
  return n;
}
/* domingos trabalhados pela pessoa (pelo nome) nos ciclos guardados deste setor, antes do ciclo aberto */
function domingosAntes(nome) {
  if (!nome) return 0;
  return (sector().ciclos || [])
    .filter((c) => c && c.inicio < state.baseMonday)
    .reduce((t, c) => t + (c.semanas || []).filter((w) => w && (w.employees || []).some((e) => e.name === nome && e.sundayWork)).length, 0);
}
/* troca domingos de quem trabalhou mais (no ciclo + ciclos guardados) com quem trabalhou menos, só onde a troca é permitida
   (mesmo posto, sem domingo seguido, sem passar de 2 no mês, sem férias/atestado). Semanas até `base`, do ponto e travadas não mudam. */
function equilibraDomingos(base = 0) {
  if (!domingosIguais()) return 0;
  const weeks = sector().weeks,
    keep = state.selectedWeek,
    n = Math.min(...weeks.map((w) => w.employees.length));
  const works = (wi, i) => !!(weeks[wi] && weeks[wi].employees[i] && weeks[wi].employees[i].sundayWork && !ausente(weeks[wi].employees[i], 'domingo', wi)),
    hist = [...Array(n)].map((_, i) => domingosAntes(weeks[0].employees[i] && weeks[0].employees[i].name)),
    tot = (i) => hist[i] + weeks.filter((_, wi) => works(wi, i)).length;
  let trocas = 0;
  for (let guard = 0; guard < 200; guard++) {
    let best = null;
    weeks.forEach((w, wi) => {
      if (wi <= base || w.realizada || w.travada || closedDay('domingo', wi)) return;
      state.selectedWeek = wi;
      for (let p = 0; p < n; p++) {
        if (!works(wi, p) || (w.employees[p].folgaFixa && w.employees[p].folgaFixa.includes('domingo'))) continue;
        for (let q = 0; q < n; q++) {
          if (q === p || w.employees[q].sundayWork) continue;
          if (hasPosts() && w.employees[q].station !== w.employees[p].station) continue;
          const gap = tot(p) - tot(q);
          if (gap < 2 || (best && gap <= best.gap)) continue;
          if (w.employees[q].restricted !== w.employees[p].restricted && w.employees[q].restricted) continue;
          if (sundayEligible(q)) continue;
          best = { gap, wi, p, q };
        }
      }
    });
    if (!best) break;
    weeks[best.wi].employees[best.p].sundayWork = false;
    weeks[best.wi].employees[best.q].sundayWork = true;
    trocas++;
  }
  state.selectedWeek = keep;
  return trocas;
}
const postKeys = () => postosDoSetor(state.selectedSector),
  hasPosts = () => postKeys().length > 0;
/* mínimo por posto no domingo: o que o gestor definiu ou o padrão do setor (soma = mínimo anterior do setor) */
function sundayPostMin(k, w = week()) {
  const ws = w && w.sundayPostMin && w.sundayPostMin[k];
  if (Number.isFinite(ws)) return ws;
  const st = state.sectors && state.sectors[state.selectedSector],
    v = st && st.sundayPostMin && st.sundayPostMin[k];
  return Number.isFinite(v) ? v : (SUNDAY_POST_MIN[state.selectedSector] || {})[k] || 0;
}
const sundayPosts = (w) => postKeys().filter((k) => sundayPostMin(k, w) > 0);
const DEFAULTS = {
    earlyBefore: '09:00',
    weekClose: '19:30',
    sundayClose: '18:00',
    alternateSundays: true,
    extraText: '',
    v10: 1,
  },
  EXTRA_MAX = 90;
const SECTORS = {
  'frente-caixa': 'Frente de Caixa',
  'acougue-frios': 'Açougue e Frios',
  'loja-deposito': 'Loja e Depósito',
  padaria: 'Padaria',
  'horti-fruit': 'Horti Fruit',
};
const SUNDAY_MIN = { 'frente-caixa': 4, 'acougue-frios': 4, 'loja-deposito': 2, padaria: 3, 'horti-fruit': 1 };
function sundayMin(w) {
  return hasPosts() ? postKeys().reduce((t, k) => t + sundayPostMin(k, w), 0) : SUNDAY_MIN[state.selectedSector] || 0;
}
/* a semana começa no DOMINGO e termina no sábado (o número é o deslocamento a partir do domingo de referência) */
const DAYS = [
  ['domingo', 'Dom.', 0],
  ['segunda', 'Seg.', 1],
  ['terça', 'Ter.', 2],
  ['quarta', 'Qua.', 3],
  ['quinta', 'Qui.', 4],
  ['sexta', 'Sex.', 5],
  ['sábado', 'Sáb.', 6],
];
const WD = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado']; /* dias úteis em ordem (índices 0 a 5) */
const PRESETS = [
    ['07:00', '11:00'],
    ['09:30', '12:00'],
    ['10:10', '13:00'],
  ],
  COLORS = ['#d12d32', '#f0a919', '#245da8', '#7d4db0', '#14845a'];
const TRAFFIC = [
  ['Manhã', '08:00', '10:00', 3],
  ['Almoço', '12:00', '15:00', 4],
  ['Tarde', '15:00', '18:00', 6],
  ['Fechamento', '18:00', '19:30', 6],
];
const pad = (n) => String(n).padStart(2, '0'),
  MINS_CACHE = new Map() /* build 234: "HH:MM" → minutos, sem refazer a conta milhares de vezes por tela */,
  mins = (t) => {
    if (typeof t !== 'string' || t.indexOf(':') < 0) return 0; /* horário vazio (dado antigo) não derruba a tela */
    let v = MINS_CACHE.get(t);
    if (v === undefined) {
      const [h, m] = t.split(':').map(Number);
      v = h * 60 + m;
      if (MINS_CACHE.size < 5000) MINS_CACHE.set(t, v);
    }
    return v;
  };
const time = (n) => {
  n = ((n % 1440) + 1440) % 1440;
  return pad(Math.floor(n / 60)) + ':' + pad(n % 60);
};
const plus = (t, n) => time(mins(t) + n),
  iso = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
/* início da semana = o DOMINGO em ou antes da data (o nome "baseMonday" ficou só no que é gravado na nuvem) */
function monday(value) {
  const d = value instanceof Date ? new Date(value) : new Date(value + 'T12:00:00');
  d.setDate(d.getDate() - d.getDay());
  return iso(d);
}
const LAW_42 = new Date('2026-12-16T12:00:00'),
  LAW_40 = new Date('2027-12-16T12:00:00');
function weeklyLimit(idx = state ? state.selectedWeek : 0) {
  if (!state || !state.baseMonday) return 44;
  const d = date('domingo', idx);
  return d >= LAW_40 ? 40 : d >= LAW_42 ? 42 : 44;
}
function workDuration(model, idx = state ? state.selectedWeek : 0) {
  const l = weeklyLimit(idx);
  return Math.min(504, l * 12); /* 5x2 (único modelo desde o build 297): 42h semanais = 8h24 por dia (40h = 8h por dia) */
}
/* fechamento de segunda a sábado (a configuração só existe depois que o estado é carregado) */
/* build 212: fechamento POR SETOR (segunda a sábado e domingo). sector().fechamento = { sem, dom } só existe depois que o gerente muda
   o fechamento daquele setor em Regras; até lá o setor segue o horário geral da conta (state.settings.weekClose / sundayClose). */
function fechaSetor(s) {
  try {
    if (s === undefined) s = sector();
  } catch (e) {
    s = null;
  }
  const g = (typeof state !== 'undefined' && state && state.settings) || {},
    f = (s && s.fechamento) || {};
  return { sem: f.sem || g.weekClose || '19:30', dom: f.dom || g.sundayClose || '13:00' };
}
const fechaSem = (s) => fechaSetor(s).sem,
  fechaDom = (s) => fechaSetor(s).dom;
const closeMin = () => mins(fechaSem());
/* a jornada (carga + 2h de almoço) tem que caber até o fechamento: esta é a entrada mais tarde permitida */
const maxStart = (model, wi) => closeMin() - (workDuration(model, wi) + 120);
/* tolerância: a jornada pode terminar até 15 min depois do fechamento (atendimento de quem ainda está na loja) */
const TOL_FECH = 15;
const maxStartTol = (model, wi) => maxStart(model, wi) + TOL_FECH;
/* faixa permitida para o início do almoço: até 6h seguidas antes e depois, sempre cumprindo a carga */
function lunchWin(startM, model, wi) {
  const dur = workDuration(model, wi);
  return [startM + Math.max(60, dur - 360), startM + 360];
}
function shift(index, model = '5x2') {
  const [start0, lunch0] = PRESETS[index] || [plus('10:10', (index - 2) * 40), plus('13:00', (index - 2) * 40)],
    work = workDuration(model),
    start = time(Math.min(mins(start0), maxStart(model, 0))),
    [lo, hi] = lunchWin(mins(start), model, 0),
    lunchStart = time(Math.min(hi, Math.max(lo, mins(lunch0) + mins(start) - mins(start0))));
  return {
    name: index + 1 + 'º turno',
    start,
    lunchStart,
    lunchEnd: plus(lunchStart, 120),
    end: plus(start, work + 120),
    color: COLORS[index % COLORS.length],
  };
}
function worker(id, shifts = 3) {
  return {
    id,
    name: 'Colaboradora ' + id,
    shift: (id - 1) % shifts,
    pdv: ((id - 1) % 10) + 1,
    station: 'caixa',
    offDays: id % 2 ? ['sexta'] : ['segunda'],
    sundayWork: false,
    restricted: false,
  };
}
function distribute(total, count) {
  const base = Math.floor(total / count),
    extra = total % count;
  return Array.from({ length: count }, (_, i) => base + (i < extra ? 1 : 0));
}
function rotation(active = 12, shifts = 3) {
  return { enabled: false, counts: distribute(active, shifts), message: '' };
}
function newWeek() {
  const w = {
    model: '5x2',
    activeCount: 12,
    pdvCount: 10,
    shifts: [0, 1, 2].map((i) => shift(i)),
    employees: Array.from({ length: 12 }, (_, i) => worker(i + 1)),
    sortField: 'start',
    sortDirection: 'asc',
    rotation: rotation(),
  };
  autoLunch(w, 0, 0);
  return w;
}
/* Almoços em cascata, sempre com alguém trabalhando: com 2 turnos o 2º almoça quando o 1º volta;
   com 3 ou mais, cada almoço começa 1h depois do anterior. A partir do turno "from" (0 = todos depois do 1º). */
function autoLunch(w, wi, from = 0) {
  if (!autoAlmoco(w)) return;
  if (w.shifts.some((s) => s.posto)) {
    /* turnos por posto: a cascata dos almoços é dentro de cada posto */
    const de = w.shifts[from] && w.shifts[from].posto;
    [...new Set(w.shifts.map((s) => s.posto))].forEach((p) => {
      const g = w.shifts.filter((s) => s.posto === p),
        f = de === p ? g.indexOf(w.shifts[from]) : 0;
      cascataAlmoco(g, w, wi, Math.max(0, f));
    });
    return;
  }
  cascataAlmoco(w.shifts, w, wi, from);
}
function cascataAlmoco(lista, w, wi, from) {
  const n = lista.length;
  for (let j = Math.max(1, from + 1); j < n; j++) {
    const prev = lista[j - 1],
      s = lista[j],
      target = n === 2 ? mins(prev.lunchStart) + 120 : mins(prev.lunchStart) + 60,
      [lo, hi] = lunchWin(mins(s.start), w.model, wi);
    s.lunchStart = time(Math.min(hi, Math.max(lo, target)));
    s.lunchEnd = plus(s.lunchStart, 120);
  }
}
/* Leva a entrada para dentro do horário de fechamento e acerta o almoço dentro da faixa permitida.
   Devolve os nomes dos turnos cuja entrada mudou. */
function fitShifts(w, wi) {
  const mudou = [],
    mx = maxStart(w.model, wi);
  w.shifts.forEach((s) => {
    const old = mins(s.start);
    if (old > mx) {
      const d = mx - old;
      s.start = time(mx);
      s.lunchStart = plus(s.lunchStart, d);
      mudou.push(s.name);
    }
    const [lo, hi] = lunchWin(mins(s.start), w.model, wi);
    s.lunchStart = time(Math.min(hi, Math.max(lo, mins(s.lunchStart))));
    sync(s, w.model, wi, w);
  });
  return mudou;
}
/* fechamento mudou (aba Regras): os turnos que fechavam a loja acompanham o novo horário, em todos os setores.
   Segunda a sábado: quem saía no fechamento antigo passa a sair no novo (entrada, almoço e saída andam juntos);
   fechamento mais cedo também antecipa quem passaria do horário. Domingo: o horário do domingo anda junto.
   Semanas travadas (cadeado) ou já realizadas (ponto) não mudam. */
function acompanhaFechamento(campo, antes, depois, soSetor) {
  const a = mins(antes),
    b = mins(depois),
    d = b - a,
    nomes = [];
  let semanas = 0;
  Object.keys(state.sectors || {}).forEach((sk) => {
    const sec = state.sectors[sk];
    if (!sec || !Array.isArray(sec.weeks) || (soSetor && sk !== soSetor)) return;
    sec.weeks.forEach((w, k) => {
      if (!w || w.realizada || w.travada || !Array.isArray(w.shifts)) return;
      /* setores que não estão abertos ficam gravados compactos (sem almoço/saída): completa antes de mexer */
      w.shifts.forEach((s) => (!s.end || !s.lunchEnd) && s.start && s.lunchStart && sync(s, w.model, k, w));
      let mexeu = false;
      if (campo === 'weekClose') {
        w.shifts.forEach((s) => {
          const fim = mins(s.end);
          /* turno de fechamento: terminava no fechamento antigo (ou passaria do novo) */
          if (Math.abs(fim - a) <= TOL_FECH || fim > b + TOL_FECH) {
            const dd = Math.abs(fim - a) <= TOL_FECH ? d : b - fim;
            if (!dd) return;
            s.start = plus(s.start, dd);
            s.lunchStart = plus(s.lunchStart, dd);
            if (!autoSaida(w)) s.end = plus(s.end, dd);
            sync(s, w.model, k, w);
            mexeu = true;
            if (!nomes.includes(s.name)) nomes.push(s.name);
          }
        });
        if (mexeu) {
          fitShifts(w, k);
          if (gapOf(w)) autoLunch(w, k, 0);
        } else {
          const m = fitShifts(w, k);
          if (m.length) {
            mexeu = true;
            if (gapOf(w)) autoLunch(w, k, 0);
            m.forEach((nm) => !nomes.includes(nm) && nomes.push(nm));
          }
        }
      } else if (w.sunday && w.sunday.end) {
        const fim = mins(w.sunday.end);
        if (fim === a || fim > b) {
          const dd = fim === a ? d : b - fim;
          if (dd) {
            w.sunday.start = plus(w.sunday.start, dd);
            w.sunday.end = plus(w.sunday.end, dd);
            if (w.sunday.lunchStart) w.sunday.lunchStart = plus(w.sunday.lunchStart, dd);
            mexeu = true;
            if (!nomes.includes('Domingo')) nomes.push('Domingo');
          }
        }
      }
      if (mexeu) semanas++;
    });
  });
  return { turnos: nomes, semanas };
}
/* primeiro intervalo do dia em que nenhum turno (com gente escalada) está trabalhando; null = sem buraco */
function gapOf(w) {
  if (w.shifts.some((s) => s.posto)) {
    /* turnos por posto: cada posto (que não pode ficar vazio) precisa de alguém trabalhando */
    for (const p of [...new Set(w.shifts.map((s) => s.posto))]) {
      if (podeVazio(p, w)) continue;
      const g = gapDe(w.shifts.filter((s) => s.posto === p));
      if (g) return Object.assign(g, { posto: p });
    }
    return null;
  }
  return gapDe(w.shifts);
}
function gapDe(on) {
  if (on.length < 1) return null;
  const a = Math.min(...on.map((s) => mins(s.start))),
    b = Math.max(...on.map((s) => mins(s.start) + (mins(s.end) - mins(s.start) + 1440) % 1440));
  let ini = null;
  for (let t = a; t <= b; t++) {
    const cov = t < b && on.some((s) => {
      const st = mins(s.start),
        en = st + ((mins(s.end) - st + 1440) % 1440),
        ls = mins(s.lunchStart),
        le = mins(s.lunchEnd);
      return t >= st && t < en && !(t >= ls && t < le);
    });
    if (!cov && t < b && ini === null) ini = t;
    if ((cov || t === b) && ini !== null) {
      if (t - ini > 5) return [ini, t]; /* tolerância de 5 min na troca de almoços */
      ini = null;
    }
  }
  return null;
}
function newSector() {
  return { weeks: [0, 1, 2, 3].map(newWeek) };
}
/* ciclo padrão do grupo: começa no domingo 06/12/2026 e segue de 4 em 4 semanas; conta nova já nasce no ciclo certo */
const CICLO_PADRAO = '2026-12-06';
function cicloPadraoAtual(hoje = new Date()) {
  const base = new Date(CICLO_PADRAO + 'T12:00:00'),
    dias = Math.floor((new Date(monday(hoje) + 'T12:00:00') - base) / 864e5);
  if (dias <= 0) return CICLO_PADRAO;
  const d = new Date(base);
  d.setDate(d.getDate() + Math.floor(dias / 28) * 28);
  return iso(d);
}
function newState() {
  return {
    selectedSector: 'frente-caixa',
    selectedWeek: 0,
    baseMonday: cicloPadraoAtual(),
    sectors: Object.fromEntries(Object.keys(SECTORS).map((k) => [k, newSector()])),
  };
}
function load() {
  return newState();
} /* dados só da nuvem: nada é lido do aparelho (veja sync.js) */
var state;
const clone = (value) => JSON.parse(JSON.stringify(value));
/* build 346: durante UM desenho da tela a escala não muda, então a mesma conta (dia fechado, erros, CLT) é feita uma vez só.
   A memória nasce no render(), depois dos acertos iniciais, e é jogada fora no fim dele; fora do desenho tudo é calculado na hora. */
let memoTela = null;
function naTela(chave, conta) {
  if (!memoTela) return conta();
  if (!memoTela.has(chave)) memoTela.set(chave, conta());
  return memoTela.get(chave);
}
function sector() {
  if (!state.sectors[state.selectedSector]) state.sectors[state.selectedSector] = newSector();
  return state.sectors[state.selectedSector];
}
function week() {
  if (!sector().weeks) sector().weeks = [0, 1, 2, 3].map(newWeek);
  return sector().weeks[state.selectedWeek] || (sector().weeks[state.selectedWeek] = newWeek());
}
const ehCaixa = () => state.selectedSector === 'frente-caixa',
  /* números de PDV na escala: só na Frente de Caixa, e dá para desligar na aba Regras ("Não usar PDV") */
  hasPdv = () => ehCaixa() && !(state.settings && state.settings.semPdv),
  neededOff = () => 2;
function date(key, index = state.selectedWeek) {
  const day = DAYS.find((d) => d[0] === key),
    d = new Date(state.baseMonday + 'T12:00:00');
  d.setDate(d.getDate() + day[2] + index * 7);
  return d;
}
const FMT_CURTO = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' }) /* build 234: um formatador só (criar um a cada data deixava a tela lenta) */,
  short = (d) => FMT_CURTO.format(d),
  range = (i) => short(date('domingo', i)) + ' a ' + short(date('sábado', i));
function escape(v) {
  const e = document.createElement('div');
  e.textContent = v;
  return e.innerHTML;
}
function autoAlmoco(w) {
  return !w || w.autoAlmoco !== false;
}
function autoSaida(w) {
  return !w || w.autoSaida !== false;
}
function sync(s, model = week().model, idx = state.selectedWeek, w = week()) {
  s.lunchEnd = plus(s.lunchStart, 120);
  if (autoSaida(w) || !s.end) s.end = plus(s.start, workDuration(model, idx) + 120);
}
function stationOk(s, id) {
  const k = postKeys();
  if (!k.length) return 'pdv';
  if (k.includes(s)) return s;
  if (s === 'pdv' && k.includes('caixa')) return 'caixa';
  return ehCaixa() ? 'caixa' : k[(id - 1) % k.length];
}
/* número do PDV como a loja usa: algumas lojas começam no 21 (PDV 1 = 21, PDV 2 = 22…); por dentro continua 1, 2, 3 */
const pdvInicio = () => Math.max(1, Math.min(999, Math.floor(+((state && state.settings && state.settings.pdvInicio) || 1)) || 1));
const pdvN = (n) => (+n ? +n + pdvInicio() - 1 : n);
function normalizeWeek(w) {
  /* build 297: só existe o 5x2. Semana que estava em 6x1 vira 5x2 sem mexer nas folgas (os alertas mostram quem ficou com folga faltando) */
  w.model = '5x2';
  w.activeCount = Math.min(50, Math.max(1, +w.activeCount || 12));
  w.pdvCount = Math.min(30, Math.max(1, +w.pdvCount || 10));
  w.shifts = (w.shifts || []).map((s, i) => ({ ...shift(i, w.model), ...s }));
  const wi = Math.max(0, sector().weeks.indexOf(w));
  w.shifts.forEach((s) => sync(s, w.model, wi, w));
  w.sunday = normSunday(w.sunday, w.model, wi);
  w.rotation = w.rotation || rotation(w.activeCount, w.shifts.length);
  w.rotation.enabled = !!w.rotation.enabled;
  w.rotation.counts = Array.from({ length: w.shifts.length }, (_, i) => Math.max(0, +w.rotation.counts?.[i] || 0));
  w.rotation.message = w.rotation.message || '';
  w.employees = Array.from({ length: w.activeCount }, (_, i) => {
    const e = w.employees?.[i] || worker(i + 1, w.shifts.length),
      off = Array.isArray(e.offDays)
        ? e.offDays
        : e.off === 'domingo e segunda'
          ? ['domingo', 'segunda']
          : ['sábado', 'domingo'];
    return {
      ...e,
      id: i + 1,
      name: e.name || 'Colaboradora ' + (i + 1),
      offDays: [...new Set(off)].filter((x) => x !== 'domingo'),
      shift: Math.min(+e.shift || 0, w.shifts.length - 1),
      pdv: Math.min(Math.max(1, +e.pdv || 1), w.pdvCount),
      station: stationOk(e.station, e.id),
      sundayWork: off.includes('domingo') ? false : !!e.sundayWork,
      restricted: !!e.restricted,
      postRotation: !!e.postRotation,
    };
  });
  w.sortField = w.sortField || 'start';
  w.sortDirection = w.sortDirection || 'asc';
  return w;
}
/* nomes "Nº turno" seguem a ordem das entradas (nomes personalizados ficam como estão) */
function renameShifts(w) {
  const padrao = (n) => /^\d+º turno$/.test(n);
  if (!w.shifts.every((s) => padrao(s.name))) return;
  /* turnos por posto: numera dentro de cada posto */
  const cnt = {};
  w.shifts.forEach((s) => (s.name = (cnt[s.posto || ''] = (cnt[s.posto || ''] || 0) + 1) + 'º turno'));
}
function sortShifts(w = week()) {
  const ordP = (s) => (s.posto ? (postKeys().indexOf(s.posto) + 1 || 99) : 0),
    items = w.shifts.map((s, i) => ({ s, i })).sort((a, b) => ordP(a.s) - ordP(b.s) || mins(a.s.start) - mins(b.s.start)),
    map = new Map(items.map((x, i) => [x.i, i]));
  w.shifts = items.map((x) => x.s);
  w.employees = w.employees.map((e) => ({ ...e, shift: map.get(+e.shift) ?? 0 }));
  renameShifts(w);
}
function normalize() {
  registraPostos();
  state.settings = { ...DEFAULTS, ...state.settings };
  sector().weeks.forEach((x, k) => {
    normalizeWeek(x);
    sortShifts(x);
    if (porPosto(sector(), x)) postoDoTurnoOk(x);
    /* almoços coincidentes (dados antigos ou edição): refaz a cascata para sempre haver alguém trabalhando */
    /* build 220: se o gerente deixou os almoços coincidirem de propósito (alerta amarelo), não desfaz */
    if (gapOf(x) && !x.almocoLivre) autoLunch(x, k, 0);
    if (x.almocoLivre && !gapOf(x)) delete x.almocoLivre;
  });
  /* build 253: uma vez por setor, aplica a regra nova de PDV (revezar com PDV marcado do 1º turno antes de abrir PDV não marcado)
     nas semanas que não estão travadas; quem já está num PDV do próprio turno não muda */
  {
    const sec = sector();
    /* build 255: o plano de PDVs passou a ser de cada semana — o antigo (do setor) vira o plano de todas as semanas */
    if (sec.pdvPlan) {
      sec.weeks.forEach((w) => {
        if (!w.pdvPlan) w.pdvPlan = clone(sec.pdvPlan);
        if (w.travada && w.travada.foto) w.travada.foto.pdvPlan = clone(w.pdvPlan);
      });
      delete sec.pdvPlan;
    }
    if (hasPdv() && sec.weeks.some((w) => Object.keys(planoPdv(w)).length) && !sec.pdvRevez) {
      sec.weeks.forEach((w, wi) => !(w.travada || w.realizada) && assignPdvs(w, wi));
      sec.pdvRevez = 1;
    }
  }
  const r = roster();
  sector().weeks.forEach((w, wk) =>
    w.employees.forEach((e, i) => {
      e.name = r[i].name;
      /* build 337: semana travada fica com o posto, a restrição, a folga fixa e o turno fixo que já tinha:
         mudar a ficha noutra semana trocava o posto também na semana já impressa */
      if (w.travada && (!hasPosts() || POST_NAMES[e.station])) return;
      e.restricted = r[i].restricted;
      /* folga fixa: os dias marcados ficam travados em todas as semanas (o gerador só completa o que faltar) */
      if (Array.isArray(r[i].folgaFixa) && r[i].folgaFixa.length) {
        e.folgaFixa = r[i].folgaFixa.slice();
        if (e.folgaFixa.includes('domingo')) e.sundayWork = false;
        const travados = e.folgaFixa.filter((d) => d !== 'domingo' && !diaFeriado(d, wk)).slice(0, offLimit(e, w.model, wk));
        e.offDays = [...travados, ...e.offDays.filter((d) => !travados.includes(d) && !diaFeriado(d, wk))]
          .slice(0, offLimit(e, w.model, wk))
          .sort((a, b) => DAYS.findIndex((x) => x[0] === a) - DAYS.findIndex((x) => x[0] === b));
      } else delete e.folgaFixa;
      if (hasPosts()) e.station = stationOk(r[i].station, e.id);
      /* turno fixo: a posição do turno (1º, 2º...) fica travada em todas as semanas */
      if (Number.isInteger(r[i].fixo)) {
        e.fixo = Math.min(r[i].fixo, w.shifts.length - 1);
        e.shift = e.fixo;
      } else delete e.fixo;
    }),
  );
}
/* nome e restrição de cada colaboradora, por setor: alterados na ficha, valem nas 4 semanas */
function roster() {
  const all = (state.roster = state.roster || {}),
    s = state.selectedSector;
  if (!all[s]) all[s] = [];
  const arr = all[s],
    w0 = sector().weeks[0];
  for (let i = 0; i < 50; i++)
    if (!arr[i]) {
      const e = w0 && w0.employees && w0.employees[i];
      arr[i] = {
        name: (e && e.name) || 'Colaboradora ' + (i + 1),
        restricted: !!(e && e.restricted),
        station: e && e.station,
      };
    }
  for (let i = 0; i < 50; i++)
    if (!arr[i].station) {
      const e = w0 && w0.employees && w0.employees[i];
      arr[i].station = e && e.station;
    }
  return arr;
}
