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
  return model === '6x1' ? l * 10 : Math.min(504, l * 12); /* 5x2: 42h semanais = 8h24 por dia (40h = 8h por dia) */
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
state = load();
if (state.settings && !state.settings.v10) state.settings.sundayClose = '18:00';
state.settings = { ...DEFAULTS, ...state.settings };
const clone = (value) => JSON.parse(JSON.stringify(value));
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
  neededOff = () => (week().model === '6x1' ? 1 : 2);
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
  w.model = w.model === '6x1' ? '6x1' : '5x2';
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
/* ===== geração automática (opcional): só roda quando o botão é clicado; guarda cópia para desfazer ===== */
/* estudante/mãe: CCT protege contra escala após 18h; troca de turno com quem não tem restrição (preferindo quem não trabalha no domingo) */
function swapRestricted(w) {
  const ok = (e) => mins(w.shifts[e.shift].end) <= 1080,
    bad = w.employees.filter((e) => e.restricted && !ok(e));
  const pool = w.employees
    .filter((e) => !e.restricted && ok(e))
    .sort((a, b) => (a.sundayWork ? 1 : 0) - (b.sundayWork ? 1 : 0));
  let done = 0;
  bad.forEach((e) => {
    const f = pool.shift();
    if (!f) return;
    const t = e.shift;
    e.shift = f.shift;
    f.shift = t;
    done++;
  });
  return bad.length - done;
}
function swapSundayShifts(w) {
  const close = sc(),
    late = (e) => mins(w.shifts[e.shift].end) > close;
  const sun = w.employees.filter((e) => e.sundayWork && late(e)),
    pool = w.employees.filter((e) => !e.sundayWork && !e.restricted && !late(e));
  let done = 0;
  sun.forEach((e) => {
    const f = pool.shift();
    if (!f) return;
    const t = e.shift;
    e.shift = f.shift;
    f.shift = t;
    done++;
  });
  return sun.length - done;
}
/* PDV: ninguém divide o mesmo PDV com quem trabalha no mesmo dia e horário; mantém o número atual quando está livre */
function assignPdvs(w, wi, fresh) {
  const emps = w.employees.filter((e) => e.station === 'caixa' && !foraSemana(e, wi)),
    days = (e) => DAYS.filter((d) => worksOn(e, d[0], wi)).map((d) => d[0]);
  const iv = (e) => [mins(w.shifts[e.shift].start), mins(w.shifts[e.shift].end)];
  const clash = (a, b) => {
    const x = iv(a),
      y = iv(b);
    if (!(x[0] < y[1] && y[0] < x[1])) return false;
    const da = days(a);
    return days(b).some((d) => da.includes(d));
  };
  const act = activePdvs(w);
  const done = [];
  let short = 0;
  /* fresh: quem entra mais cedo (1º turno) pega os PDVs mais baixos, 1 a 4 primeiro */
  if (fresh) emps.sort((a, b) => mins(w.shifts[a.shift].start) - mins(w.shifts[b.shift].start) || a.id - b.id);
  /* build 246: os PDVs marcados para cada turno valem sempre (antes só no Gerar/Aplicar); PDV fora da lista só quando não há outro jeito */
  const plan = planoPdv(w),
    reserved = new Set(Object.values(plan).flat());
  /* build 253: sem "fresh", quem já está num PDV marcado do próprio turno fica primeiro (não perde o PDV para quem vem revezar) */
  if (!fresh) {
    const dentro = (e) => ((plan[e.shift] || []).includes(e.pdv) ? 0 : 1);
    emps.sort((a, b) => dentro(a) - dentro(b));
  }
  emps.forEach((e) => {
    const used = new Set(done.filter((o) => clash(e, o)).map((o) => o.pdv));
    /* PDVs escolhidos para este turno; sem escolha, usa os que não foram reservados a outro turno */
    const mine = (plan[e.shift] || []).filter((n) => act.includes(n)).sort((x, y) => x - y);
    let pick = !fresh && act.includes(e.pdv) && !used.has(e.pdv) && (!mine.length || mine.includes(e.pdv)) ? e.pdv : 0;
    if (!pick && mine.length) pick = mine.find((n) => !used.has(n)) || 0;
    /* revezamento: sem PDV livre entre os marcados, assume o PDV de quem é de outro turno e sai antes (troca de operadora) */
    const share = (list) => {
      const ok = list.filter((n) => {
          const h = done.filter((o) => o.pdv === n && clash(e, o));
          return (
            h.length >= 1 && h.every((o) => o.shift !== e.shift) && new Set(h.map((o) => o.shift)).size === h.length
          );
        }),
        cnt = (n) => done.filter((o) => o.pdv === n && clash(e, o)).length,
        endOf = (n) =>
          Math.max(...done.filter((o) => o.pdv === n && clash(e, o)).map((o) => mins(w.shifts[o.shift].end)));
      return ok.sort((x, y) => cnt(x) - cnt(y) || endOf(x) - endOf(y) || x - y)[0] || 0;
    };
    if (!pick && mine.length) pick = share(mine);
    /* build 251: sem lugar nos PDVs do próprio turno, reveza num PDV marcado de outro turno (começando pelo 1º turno)
       antes de abrir um PDV que não foi marcado para ninguém */
    if (!pick && mine.length) {
      const outros = Object.keys(plan)
        .map(Number)
        .filter((k) => k !== e.shift && w.shifts[k] && (!w.shifts[k].posto || w.shifts[k].posto === 'caixa'))
        .sort((a, b) => mins(w.shifts[a].start) - mins(w.shifts[b].start) || a - b)
        .flatMap((k) => plan[k])
        .filter((n, i, a) => act.includes(n) && a.indexOf(n) === i);
      pick = outros.find((n) => !used.has(n)) || share(outros);
    }
    if (!pick && fresh && !mine.length)
      for (const n of act)
        if (!used.has(n) && !reserved.has(n)) {
          pick = n;
          break;
        }
    if (!pick && fresh)
      for (const n of act)
        if (!used.has(n) && !reserved.has(n)) {
          pick = n;
          break;
        }
    if (!pick)
      for (const n of act)
        if (!used.has(n)) {
          pick = n;
          break;
        }
    if (!pick && fresh) pick = share(act);
    if (!pick) {
      pick = act[(e.id - 1) % act.length];
      short++;
    }
    e.pdv = pick;
    done.push(e);
  });
  return short;
}
/* posto com 2 ou mais pessoas e ninguém trabalhando num dia útil aberto (todas de folga/ausentes) */
function postoVazioNoDia(wi) {
  if (!hasPosts()) return [];
  const w = sector().weeks[wi],
    out = [];
  postKeys().forEach((k) => {
    const mem = w.employees.filter((e) => e.station === k && !foraSemana(e, wi));
    if (mem.length < 2 || podeVazio(k, w)) return;
    DAYS.forEach((d) => {
      if (d[0] === 'domingo' || closedDay(d[0], wi)) return;
      if (mem.some((e) => worksOn(e, d[0], wi))) return;
      const quem = mem.filter((e) => !ausente(e, d[0], wi));
      if (quem.length >= 2) out.push({ posto: k, dia: d[0], quem });
    });
  });
  return out;
}
/* muda a folga de uma das pessoas para outro dia em que o posto continua coberto, sem passar do limite de dias seguidos */
function corrigePostoVazio(wi, posto, dia) {
  const w = sector().weeks[wi],
    mem = w.employees.filter((e) => e.station === posto && !foraSemana(e, wi)),
    lim = maxSeguidos(wi);
  let melhor = null;
  mem.forEach((e) => {
    if (!e.offDays.includes(dia) || travada(e, dia)) return;
    DAYS.forEach((d) => {
      const k = d[0];
      if (k === 'domingo' || k === dia || e.offDays.includes(k) || closedDay(k, wi) || ausente(e, k, wi)) return;
      if (!mem.some((o) => o !== e && worksOn(o, k, wi))) return; // o outro dia não pode ficar vazio
      const nova = new Set([...e.offDays.filter((x) => x !== dia), k]),
        sq = seqComFolgas(e, wi, nova),
        custo = Math.max(0, sq - lim) * 1000 + w.employees.filter((o) => o.station === posto && o.offDays.includes(k)).length * 10 + folgaColada(w, wi, e, k, [...nova].filter((x) => x !== k)) * 15 + Math.abs(DAYS.findIndex((x) => x[0] === k) - DAYS.findIndex((x) => x[0] === dia));
      if (!melhor || custo < melhor.custo) melhor = { e, k, custo };
    });
  });
  if (!melhor) return false;
  melhor.e.offDays = [...melhor.e.offDays.filter((x) => x !== dia), melhor.k];
  return true;
}
/* descanso entre a saída de sábado (semana anterior) e a entrada de domingo (esta semana): mínimo 11h (art. 66 da CLT) */
function interjornadaDomingo(wi) {
  const weeks = sector().weeks,
    w = weeks[wi],
    ant = weeks[wi - 1];
  if (!w || !ant || closedDay('domingo', wi) || closedDay('sábado', wi - 1)) return [];
  const sd = w.sunday || normSunday(null, w.model, wi),
    entra = mins(sd.start),
    out = [];
  w.employees.forEach((e, i) => {
    const a = ant.employees[i];
    if (!e.sundayWork || ausente(e, 'domingo', wi) || !a || !worksOn(a, 'sábado', wi - 1) || !ant.shifts[a.shift]) return;
    const sai = mins(ant.shifts[a.shift].end),
      ent = turnosDomingo(w) ? sundayPlan(w, e).st : entra,
      descanso = 1440 - sai + ent;
    if (descanso < 660) out.push({ e, i, wi, sai, entra: ent, descanso });
  });
  return out;
}
/* troca o domingo com uma colega do mesmo posto que pode trabalhar (descanso ok, sem domingo seguido, sem afastamento) */
function corrigeInterjornada(wi, i) {
  const weeks = sector().weeks,
    w = weeks[wi],
    ant = weeks[wi - 1],
    e = w && w.employees[i],
    entra = w && mins((w.sunday || normSunday(null, w.model, wi)).start),
    trab = (k, q) => !!(weeks[k] && weeks[k].employees[q] && weeks[k].employees[q].sundayWork);
  if (w && ant && !Number.isInteger(i)) {
    /* veio sem a pessoa: corrige todas as pessoas desse domingo */
    const lista = interjornadaDomingo(wi);
    if (!lista.length) return true;
    lista.forEach((c) => corrigeInterjornada(wi, c.i));
    return !interjornadaDomingo(wi).length;
  }
  if (!w || !e || !ant) return false; /* pessoa ou semana anterior não existe mais (botão de um erro antigo) */
  /* com vários turnos no domingo: primeiro tenta só passar a pessoa para o turno de domingo que entra mais tarde
     (já acerta todas as pessoas desse domingo com o mesmo problema, num clique só) */
  if (turnosDomingo(w)) {
    interjornadaDomingo(wi).forEach((c) => ajustaTurnoDomDescanso(wi, c.i));
    if (!interjornadaDomingo(wi).some((c) => c.i === i)) return true;
  }
  const cand = w.employees
    .map((o, q) => ({ o, q }))
    .filter(({ o, q }) => {
      if (q === i || o.sundayWork || (hasPosts() && o.station !== e.station) || ausente(o, 'domingo', wi) || (o.folgaFixa && o.folgaFixa.includes('domingo'))) return false;
      if (trab(wi - 1, q) || trab(wi + 1, q)) return false;
      const a = ant.employees[q];
      return !(a && worksOn(a, 'sábado', wi - 1) && 1440 - mins(ant.shifts[a.shift].end) + (turnosDomingo(w) ? sundayPlan(w, o).st : entra) < 660);
    });
  if (!cand.length) return false;
  const { o, q } = cand[0];
  e.sundayWork = false;
  e.offDays = offForEmp(w, e, i);
  o.sundayWork = true;
  o.offDays = offForEmp(w, o, q);
  return true;
}
/* duas operadoras do MESMO turno no mesmo PDV em algum dia em que as duas trabalham (troca de operadora entre turnos diferentes é permitida) */
function pdvRepetidos(w, wi) {
  if (!hasPdv()) return [];
  const cx = w.employees.filter((e) => e.station === 'caixa' && e.pdv && !foraSemana(e, wi)),
    out = [];
  for (let a = 0; a < cx.length; a++)
    for (let b = a + 1; b < cx.length; b++) {
      const x = cx[a],
        y = cx[b];
      if (x.pdv !== y.pdv || x.shift !== y.shift) continue;
      const dias = DAYS.filter((d) => worksOn(x, d[0], wi) && worksOn(y, d[0], wi)).map((d) => d[0]);
      if (dias.length) out.push({ a: x, b: y, pdv: x.pdv, dias });
    }
  return out;
}
/* passa para um PDV livre só quem está em conflito (as outras não mudam). Fica no PDV quem já estava nele na semana anterior;
   quem chegou (volta de férias, troca de turno) muda. Prefere o PDV que a pessoa usa nas outras semanas, se estiver livre. */
function corrigePdvRepetido(w, wi) {
  const weeks = sector().weeks,
    act = activePdvs(w),
    iv = (e) => [mins(w.shifts[e.shift].start), mins(w.shifts[e.shift].end)],
    dias = (e) => DAYS.filter((d) => worksOn(e, d[0], wi)).map((d) => d[0]),
    cruza = (e, o) => {
      const x = iv(e),
        y = iv(o);
      return x[0] < y[1] && y[0] < x[1] && dias(o).some((d) => dias(e).includes(d));
    };
  let n = 0;
  for (let volta = 0; volta < 20; volta++) {
    const c = pdvRepetidos(w, wi)[0];
    if (!c) break;
    const i = (e) => w.employees.indexOf(e),
      ant = wi > 0 ? weeks[wi - 1] : null,
      tinha = (e) => !!(ant && ant.employees[i(e)] && ant.employees[i(e)].pdv === c.pdv && ant.employees[i(e)].shift === e.shift);
    const sai = tinha(c.a) && !tinha(c.b) ? c.b : tinha(c.b) && !tinha(c.a) ? c.a : retornaNaSemana(w, c.a, wi) ? c.a : c.b;
    const outros = w.employees.filter((o) => o !== sai && o.station === 'caixa' && o.pdv && !foraSemana(o, wi) && cruza(sai, o));
    const livre = (k) => !outros.some((o) => o.pdv === k),
      /* sem PDV totalmente livre: aceita dividir só com quem é de OUTRO turno (troca de operadora) */
      divide = (k) => !outros.some((o) => o.pdv === k && o.shift === sai.shift),
      preferidos = weeks.map((x) => x.employees[i(sai)]).filter((o) => o && o.shift === sai.shift && o.pdv && o.pdv !== c.pdv).map((o) => o.pdv);
    const ord = [...new Set([...preferidos, ...act])];
    const novo = ord.find((k) => act.includes(k) && livre(k)) || ord.find((k) => act.includes(k) && divide(k));
    if (!novo) break;
    sai.pdv = novo;
    n++;
  }
  return n;
}
async function generateAll() {
  if (!baseOk()) {
    needBase();
    return;
  }
  const g = state.gen || {},
    sel = state.selectedSector;
  if (
    !(await askConfirm(
      'Gerar a escala de ' +
        SECTORS[sel] +
        ' nas 4 semanas?\n\nSerá refeito: folgas' +
        (g.posts ? ', turnos dos postos' : '') +
        (hasPdv() && g.pdv ? ', números de PDV' : '') +
        '. A 1ª semana (e as semanas que vieram do ponto) não mudam: o rodízio e os domingos seguem a partir dela. ' +
        (autoCorrigir()
          ? 'Depois eu corrijo sozinho tudo o que der (CLT e CCT) e aviso só o que não tiver como arrumar.'
          : 'No fim eu só aviso o que ficou fora da regra (a correção automática está desligada na aba Regras): use Corrigir na caixinha de erros.') +
        ' Você pode desfazer depois.',
    ))
  )
    return;
  state.undo = { ...(state.undo || {}), [sel]: { at: new Date().toISOString(), weeks: clone(sector().weeks) } };
  state.selectedWeek = 0;
  const weeks = sector().weeks;
  weeks.forEach((w) => {
    normalizeWeek(w);
    sortShifts(w);
  });
  const r = fillSundays();
  /* domingos errados (repetidos, menos de 2 de folga) são acertados; semana realizada (ponto) não muda */
  corrigirDomingos(0);
  /* build 240: domingos divididos por igual (preferência da aba Regras) */
  const eqDom = equilibraDomingos(0);
  let late = 0,
    shortPdv = 0,
    restr = 0,
    postNotes = [];
  if (hasPosts() && g.posts) {
    const rp = applyPostPlan(true);
    if (rp && rp.notes.length) postNotes = rp.notes;
  }
  weeks.forEach((w) => {
    if (!(w.realizada || w.travada)) restr += swapRestricted(w);
  });
  weeks.forEach((w) => {
    if (!(w.realizada || w.travada)) balanceOffs(w, true);
  });
  corrigirSequencias(0);
  if (hasPdv()) {
    if (g.pdv)
      weeks.forEach((w, wi) => {
        shortPdv += assignPdvs(w, wi, true);
      });
  }
  state.selectedWeek = 0;
  /* corrige sozinho tudo o que der (domingos seguidos, 2 domingos de folga, folgas, dias seguidos) e guarda só o que não teve jeito
     build 240: com "Corrigir sozinho ao Gerar" desligado (aba Regras), só avisa */
  const auto = autoCorrigir();
  if (auto) corrigeTudo();
  /* domingo com vários turnos: distribui quem trabalha pelos turnos */
  sector().weeks.forEach((_, wi) => distribuiDomingo(wi));
  state.selectedWeek = 0;
  const sobra = errosQueSobraram();
  const list = compliance(),
    er = sobra.length,
    at = list.filter((x) => x.level === 'atenção').length;
  state.notice =
    'Escala gerada para ' +
    SECTORS[sel] +
    '. ' +
    sundayNote(r) +
    MOVE_NOTE +
    (shortPdv
      ? ' ' + shortPdv + ' colaboradora(s) ficaram sem PDV exclusivo: há mais pessoas simultâneas do que PDVs.'
      : '') +
    (postNotes.length ? ' Rodízio de turnos dos postos: ' + postNotes.join('; ') + '.' : '') +
    (restr ? ' ' + restr + ' colaboradora(s) com restrição após 18h não couberam em turno que termina até 18h.' : '') +
    (late ? ' ' + late + ' colaboradora(s) de domingo ficaram com turno que termina depois do fechamento.' : '') +
    (eqDom ? ' Domingos divididos por igual: ' + eqDom + ' troca' + (eqDom === 1 ? '' : 's') + '.' : '') +
    (er ? (auto ? ' Não consegui arrumar sozinho (' : ' Para corrigir (correção automática desligada; use Corrigir na caixinha de erros) (') + er + '): ' + sobra.join(' | ') + '.' : ' Conformidade: sem erros nas 4 semanas.') +
    (at ? ' ' + at + ' atenção(ões).' : '') +
    ' Use "Desfazer última alteração em lote" para voltar.';
  render();
  toast(
    (auto ? 'Escala gerada e corrigida. ' : 'Escala gerada (sem correção automática). ') +
      (er ? (auto ? 'Sobrou ' + er + ' que não tem como arrumar sozinho — veja o aviso.' : er + ' para corrigir na caixinha de erros.') : 'Sem erros nas 4 semanas.'),
    !er,
  );
}
async function undoGenerate() {
  const sel = state.selectedSector,
    u = state.undo && state.undo[sel];
  if (!u) return;
  {
    const tv = travadasQueMudariam(u.weeks);
    if (tv.length) return alertaTravada(tv, 'desfazer a alteração em lote');
  }
  if (
    !(await askConfirm('Desfazer a última alteração grande de ' + SECTORS[sel] + '? O setor volta ao que estava antes dela.'))
  )
    return;
  sector().weeks = u.weeks;
  if (u.roster) {
    state.roster = state.roster || {};
    state.roster[sel] = u.roster;
  }
  delete state.undo[sel];
  state.notice = '';
  render();
  toast('Alteração desfeita.', true);
}
function renderGen() {
  state.gen = { shifts: 'girar', pdv: true, posts: true, ...(state.gen || {}) };
  const g = state.gen,
    u = state.undo && state.undo[state.selectedSector];
  document.getElementById('genPanel').innerHTML =
    `<div class="gen-col"><div class="setting-block"><label>Geração automática (opcional)</label><p class="helper">Nada é gerado sozinho: a escala só muda quando você clicar em "Gerar". Antes, escolha na Semana 1 quem trabalha no domingo. O app monta as 4 semanas deste setor respeitando CLT, EC 141/2026 e CCT.</p></div>
  ${hasPosts() ? `<div class="gen-opts">${hasPdv() ? `<label class="check-row"><input type="checkbox" id="genPdv" ${g.pdv ? 'checked' : ''} /> Distribuir PDVs sem repetir no mesmo dia e horário</label>` : ''}<label class="check-row"><input type="checkbox" id="genPosts" ${g.posts ? 'checked' : ''} /> Aplicar o rodízio de turnos dos postos (vagas cedo/tarde da aba Rodízio)</label></div>` : ''}
  <button class="button full" id="genRun" type="button">Gerar escala do setor</button>
  <button class="button outline full" id="genUndo" type="button" ${u ? '' : 'disabled'}>Desfazer última alteração em lote${u ? ' (' + short(new Date(u.at)) + ' ' + pad(new Date(u.at).getHours()) + ':' + pad(new Date(u.at).getMinutes()) + ')' : ''}</button>
  <p class="helper">Substitui as folgas${g.posts ? ', os turnos dos postos' : ''}${hasPdv() ? ' e os números de PDV' : ''}. Mantém nomes e os domingos de semanas que você já preencheu.</p></div>
  <div class="gen-col"><div class="setting-block"><label>Movimento esperado por dia</label><p class="helper">Como o gerente: dias de mais movimento ficam com menos folgas e a equipe maior. O app distribui as folgas por turno pelo movimento, mantém ao menos metade de cada turno presente e nunca deixa um posto (Fiscal, Recepção, Pacote…) sem ninguém. Vale também para "Sugerir folgas".</p>
  <div class="mov-grid">${DAYS.map((d) => `<label>${d[1]}<select data-mov="${d[0]}">${MOV_LEVELS.map((l) => `<option value="${l[0]}" ${movement()[d[0]] === l[0] ? 'selected' : ''}>${l[1]}</option>`).join('')}</select></label>`).join('')}</div></div>
  </div><div class="gen-col">${ciclosPanel()}</div>`;
}
/* ===== continuidade: avançar para o próximo ciclo de 4 semanas (vale para todos os setores, que usam a mesma data) ===== */
const addDias = (isoStr, n) => {
  const d = new Date(isoStr + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return iso(d);
};
const brData = (isoStr) => short(new Date(isoStr + 'T12:00:00'));
/* período do ciclo para o nome de arquivo: 06-12-2026-a-02-01-2027 */
function periodoArquivo(ini, fim) {
  if (!ini) return 'sem-periodo';
  const br = (x) => x.split('-').reverse().join('-');
  return br(ini) + '-a-' + br(fim || addDias(ini, 27));
}
window.periodoArquivo = periodoArquivo;
const cicloTxt = (ini) => brData(ini) + ' a ' + brData(addDias(ini, 27));
function ciclosPanel() {
  const cs = sector().ciclos || [];
  return `<div class="setting-block ciclos-block"><label>Ciclo de 4 semanas</label><p class="helper">Ciclo atual: <b>${cicloTxt(state.baseMonday)}</b>. Ao chegar na Semana 4, avance para o próximo ciclo: equipe, turnos, postos e rodízio continuam, os domingos seguem a sequência (quem trabalhou no último domingo folga no primeiro do novo ciclo) e o ciclo atual fica guardado. Vale para todos os setores.</p>
  <button class="button secondary full" id="cicloAvancar" type="button">Avançar para o próximo ciclo (${cicloTxt(addDias(state.baseMonday, 28))})</button>
  ${cs.length ? `<p class="helper"><b>Ciclos anteriores</b> (${SECTORS[state.selectedSector]})</p><ul class="ciclos-lista">${cs.map((c) => `<li><span>${cicloTxt(c.inicio)}</span><button type="button" class="button outline" data-ciclo="${c.inicio}">Voltar a este ciclo</button></li>`).join('')}</ul>` : '<p class="helper">Nenhum ciclo anterior guardado ainda.</p>'}</div>`;
}
function avancaDomingos(velhas, novas, reais = velhas) {
  /* continua a sequência: quem trabalhou no último domingo do ciclo anterior não trabalha no primeiro do novo; mantém a quantidade de cada semana */
  const works = (w, i) => !!(w && w.employees[i] && w.employees[i].sundayWork),
    feitos = {},
    curtas = [];
  const hist = novas[0].employees.map((e) => (domingosIguais() ? domingosAntes(e.name) : 0));
  const count = (i) => reais.reduce((t, w) => t + (works(w, i) ? 1 : 0), 0) + (feitos[i] || 0) + (hist[i] || 0);
  novas.forEach((w, wi) => {
    const k = velhas[wi].employees.filter((e) => e.sundayWork).length,
      ant = wi === 0 ? reais[reais.length - 1] : novas[wi - 1];
    w.employees.forEach((e) => (e.sundayWork = false));
    const cand = w.employees
        .map((e, i) => i)
        .filter((i) => !works(ant, i) && !semDomingo(w.employees[i]) && !semDomingo((roster()[i] || {})))
        .sort((a, b) => count(a) - count(b) || a - b),
      pick = [],
      take = (i) => {
        if (i !== undefined && !pick.includes(i) && pick.length < k) pick.push(i);
      };
    if (hasPosts())
      sundayPosts(w).forEach((p) => {
        for (let n = 0; n < sundayPostMin(p, w); n++) take(cand.find((i) => w.employees[i].station === p && !pick.includes(i)));
      });
    cand.forEach(take);
    pick.forEach((i) => {
      w.employees[i].sundayWork = true;
      feitos[i] = (feitos[i] || 0) + 1;
    });
    if (pick.length < k) curtas.push(wi + 1);
  });
  return curtas;
}
/* semanas do ciclo atual que já passaram e não têm ponto (AFD) importado; só avisa quem já usa o ponto em algum setor */
function semPontoPassado() {
  const hoje = iso(new Date()),
    usa = Object.values(state.sectors).some((x) => x && x.realizado && Object.keys(x.realizado).length),
    lista = [];
  if (!usa) return lista;
  const orig = state.selectedSector;
  Object.keys(state.sectors).forEach((k) => {
    if (!state.sectors[k] || !state.sectors[k].weeks) return;
    state.selectedSector = k;
    for (let wi = 0; wi < 4; wi++) if (iso(date('sábado', wi)) < hoje && !semanaReal(wi)) lista.push(SECTORS[k] + ' (semana ' + (wi + 1) + ')');
  });
  state.selectedSector = orig;
  return lista;
}
async function pedeAvancarCiclo() {
  /* o próximo ciclo já foi feito (está guardado): abre ele como está, não gera de novo */
  const prox = addDias(state.baseMonday, 28);
  if ((sector().ciclos || []).some((c) => c.inicio === prox)) return voltaCiclo(prox);
  const sem = semPontoPassado();
  const txt =
    'Avançar para o ciclo ' + cicloTxt(addDias(state.baseMonday, 28)) + '? O ciclo atual (' + cicloTxt(state.baseMonday) + ') fica guardado em todos os setores e os domingos seguem a sequência.' +
    (sem.length ? '\n\nAtenção: estas semanas já passaram e não têm ponto (AFD) importado: ' + sem.slice(0, 6).join(', ') + (sem.length > 6 ? '…' : '') + '. Sem o ponto, o rodízio de domingo usa o plano e não o que realmente aconteceu. Cancele para importar o AFD antes (Importar planilha…).' : '');
  if (await askConfirm(txt)) avancaCiclo();
}
/* setas do ciclo: ◀ volta (ciclo guardado ou data anterior); ▶ vai a um ciclo guardado ou avança para o próximo */
async function cicloVai(dir) {
  const alvo = addDias(state.baseMonday, 28 * dir),
    guardado = (sector().ciclos || []).find((c) => c.inicio === alvo);
  /* ciclo já feito (guardado): abre como está, sem gerar de novo — o que já foi feito, inclusive semanas travadas, não muda */
  if (guardado) return voltaCiclo(alvo);
  if (dir > 0 && !(sector().planos && sector().planos[alvo])) return pedeAvancarCiclo();
  /* voltar para um ciclo que não existe: antes só trocava a data e o ciclo da tela passava a se chamar do ciclo anterior
     (ao avançar de novo ele era guardado com a data errada e o ciclo era refeito, perdendo o cadeado). Agora não deixa. */
  const temPlano = Object.values(state.sectors).some((x) => x && ((x.planos && x.planos[alvo]) || (x.realizado && Object.keys(x.realizado).length)));
  if (dir < 0 && !temPlano) {
    toast('Não existe ciclo anterior a ' + cicloTxt(state.baseMonday) + ' guardado.' + (podeAlterarData() ? ' Para mudar a data de início do ciclo, use "Alterar a data".' : ' Se a data de início precisar mudar, fale com o administrador.'));
    return;
  }
  if (window.afdRealizado) window.afdRealizado.troca(alvo);
  else state.baseMonday = alvo;
  state.selectedWeek = 0;
  render();
}
function avancaCiclo() {
  /* a última semana como aconteceu (ponto aplicado), para o rodízio de turnos continuar dela */
  const ultimaReal = {};
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk];
    if (sec && sec.weeks && sec.weeks.length) ultimaReal[sk] = JSON.parse(JSON.stringify(sec.weeks[sec.weeks.length - 1]));
  });
  if (window.afdRealizado) window.afdRealizado.restauraTodos();
  const velho = state.baseMonday,
    sel = state.selectedSector,
    avisos = [];
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk];
    if (!sec || !sec.weeks) return;
    state.selectedSector = sk;
    sec.weeks.forEach(normalizeWeek);
    const velhas = JSON.parse(JSON.stringify(sec.weeks));
    sec.ciclos = [{ inicio: velho, guardado: new Date().toISOString(), semanas: velhas }, ...(sec.ciclos || [])].slice(0, 6);
    /* o ciclo novo nasce da ÚLTIMA semana do ciclo anterior: as 4 semanas partem dela (turnos, folgas, PDV) */
    const ult = velhas[velhas.length - 1],
      novas = velhas.map(() => JSON.parse(JSON.stringify(ult)));
    novas.forEach((w) => {
      delete w.realizada;
      delete w.planoAntes;
      delete w.realizadaLiberada;
      delete w.travada; /* o cadeado fica na semana do ciclo antigo (guardado); o ciclo novo nasce destravado */
    });
    /* domingos realmente trabalhados (ponto/AFD) valem mais que o plano para continuar o revezamento */
    const reais = JSON.parse(JSON.stringify(velhas));
    reais.forEach((rw, rwi) => {
      const S = addDias(velho, 7 * rwi),
        rr = sec.realizado && sec.realizado[S];
      if (!rr) return;
      rw.employees.forEach((e) => {
        const p = rr.pessoas[e.name];
        if (p && p[S] !== undefined) e.sundayWork = p[S].length > 0;
      });
    });
    const curtas = avancaDomingos(velhas, novas, reais);
    sec.weeks = novas;
    if (curtas.length) avisos.push(SECTORS[sk] + ' (semanas ' + curtas.join(', ') + ')');
  });
  state.selectedSector = sel;
  state.baseMonday = addDias(velho, 28);
  if (window.afdRealizado) window.afdRealizado.aplicaTodos();
  /* turnos girando da última semana, folgas conforme o domingo, feriados, dias seguidos na virada, 2 domingos de folga (CCT);
     depois corrige sozinho o que der e guarda só o que não teve jeito */
  const sobras = [];
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk];
    if (!sec || !sec.weeks) return;
    state.selectedSector = sk;
    const weeks = sec.weeks,
      ancora = ultimaReal[sk];
    const comPostos = hasPosts() && (state.gen || {}).posts !== false && postKeys().some((k) => postShiftsCustom(k) || postCfg()[k].cedo + postCfg()[k].tarde > 0);
    if (comPostos) applyPostPlan(true, { semana: ancora });
    else {
      const per = RODIZIO[sec.rodizio] || 1;
      weeks.forEach((w, wi) => {
        if (w.realizada || w.travada) return;
        const passo = Math.floor((wi + 4) / per) - Math.floor(3 / per),
          S = w.shifts.length;
        w.employees.forEach((e, i) => {
          const a = ancora && ancora.employees[i];
          if (a && e.fixo === undefined && w.shifts.some((x) => x.posto)) {
            /* build 226: turnos por posto — gira só entre os turnos do posto da pessoa */
            const g = w.shifts.map((x, q) => q).filter((q) => w.shifts[q].posto === e.station),
              ga = ancora.shifts.map((x, q) => q).filter((q) => ancora.shifts[q].posto === e.station),
              r = Math.max(0, ga.indexOf(a.shift));
            if (g.length > 1) e.shift = g[(r + passo) % g.length];
          } else if (a && e.fixo === undefined && S > 1) e.shift = (a.shift + passo) % S;
        });
      });
    }
    equilibraDomingos(0); /* build 240: domingos por igual (a 1ª semana segue o último domingo do ciclo anterior) */
    weeks.forEach((w, wi) => {
      if (w.realizada || w.travada) return;
      state.selectedWeek = wi;
      w.employees.forEach((e, i) => {
        const a = ancora && ancora.employees[i];
        if (a && !!a.sundayWork !== !!e.sundayWork) e.offDays = offForEmp(w, e, i);
      });
      acertaFolgasSemana(w, wi);
    });
    state.selectedWeek = 0;
    corrigirDomingos(0);
    corrigirSequencias(0);
    if (hasPdv() && (state.gen || {}).pdv !== false) weeks.forEach((w, wi) => !(w.realizada || w.travada) && assignPdvs(w, wi, true));
    if (autoCorrigir()) corrigeTudo();
    errosQueSobraram().forEach((t) => sobras.push(SECTORS[sk] + ' — ' + t));
  });
  state.selectedSector = sel;
  state.selectedWeek = 0;
  state.notice =
    'Novo ciclo: ' +
    cicloTxt(state.baseMonday) +
    ', montado a partir da última semana do ciclo anterior (turnos girando dela, domingos continuando do último domingo trabalhado, folgas conferidas). O ciclo anterior ficou guardado.' +
    (sobras.length ? ' Não consegui arrumar sozinho: ' + sobras.join(' | ') + '.' : ' Sem erros.');
  render();
  const msg = ['Novo ciclo ' + cicloTxt(state.baseMonday) + ' criado a partir da última semana do anterior.'];
  if (avisos.length) msg.push('Faltam colaboradoras sem domingo na semana vizinha em: ' + avisos.join('; ') + '.');
  msg.push(sobras.length ? 'Sobrou ' + sobras.length + ' que não tem como arrumar sozinho (veja o aviso).' : 'Sem erros.');
  toast(msg.join(' '), !avisos.length && !sobras.length);
}
/* acerta as folgas de uma semana com o mínimo de mudança: tira a folga de feriado com a loja fechada e completa/ajusta a quantidade
   escolhendo o dia em que menos gente do mesmo posto/turno já folga */
function acertaFolgasSemana(w, wi) {
  normalizeWeek(w);
  const dias = DAYS.filter((d) => d[0] !== 'domingo').map((d) => d[0]),
    ord = (k) => DAYS.findIndex((d) => d[0] === k);
  w.employees.forEach((e) => {
    if (ausSemana(e, wi)) return;
    const need = offLimit(e, w.model, wi);
    let ok = e.offDays.filter((d) => d !== 'domingo' && !closedDay(d, wi));
    while (ok.length > need) ok.pop();
    while (ok.length < need) {
      const cand = dias.filter((d) => !ok.includes(d) && !closedDay(d, wi) && !ausente(e, d, wi));
      if (!cand.length) break;
      const custo = (d) =>
        w.employees.filter((o) => o !== e && o.station === e.station && o.shift === e.shift && o.offDays.includes(d)).length * 10 +
        w.employees.filter((o) => o !== e && o.station === e.station && o.offDays.includes(d)).length * 3 +
        (evitaDia(e.station, d, w) ? 5 : 0) +
        folgaColada(w, wi, e, d, ok) * 8;
      cand.sort((x, y) => custo(x) - custo(y) || ord(x) - ord(y));
      ok.push(cand[0]);
    }
    e.offDays = ok.sort((x, y) => ord(x) - ord(y));
  });
}
/* dias trabalhados seguidos no fim do ciclo anterior (guardado), para a regra dos 6 dias valer na virada do ciclo */
function diasAntesDoCiclo(i) {
  const sec = sector(),
    ant = (sec.ciclos || []).find((c) => c.inicio === addDias(state.baseMonday, -28)),
    w = ant && ant.semanas && ant.semanas[ant.semanas.length - 1],
    e = w && w.employees[i],
    r = roster()[i];
  if (!e) return 0;
  let n = 0;
  for (let k = 6; k >= 0; k--) {
    const dk = DAYS[k][0],
      d = date(dk, -1),
      h = holiday(d),
      aus = r && (r.aus || []).some((x) => x.de <= iso(d) && iso(d) <= x.ate),
      trab = !(h && h.closed) && !aus && (dk === 'domingo' ? !!e.sundayWork : !e.offDays.includes(dk));
    if (!trab) break;
    n++;
  }
  return n;
}
function voltaCiclo(ini) {
  if (window.afdRealizado) window.afdRealizado.restauraTodos();
  const atual = state.baseMonday;
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk],
      lista = (sec && sec.ciclos) || [],
      i = lista.findIndex((c) => c.inicio === ini);
    if (i < 0) return;
    const alvo = lista[i];
    lista.splice(i, 1);
    lista.unshift({ inicio: atual, guardado: new Date().toISOString(), semanas: JSON.parse(JSON.stringify(sec.weeks)) });
    sec.weeks = alvo.semanas;
    sec.ciclos = lista.slice(0, 6);
  });
  state.baseMonday = ini;
  if (window.afdRealizado) window.afdRealizado.aplicaTodos();
  state.selectedWeek = 0;
  state.notice = 'Ciclo ' + cicloTxt(ini) + ' aberto. O ciclo que estava na tela ficou guardado.';
  render();
  toast('Ciclo ' + cicloTxt(ini) + ' aberto.', true);
}
document.addEventListener('click', async (e) => {
  const av = e.target.closest && e.target.closest('#cicloAvancar'),
    vo = e.target.closest && e.target.closest('[data-ciclo]');
  if (av) await pedeAvancarCiclo();
  else if (e.target.closest && e.target.closest('#cicloPrev')) await cicloVai(-1);
  else if (e.target.closest && e.target.closest('#cicloNext')) await cicloVai(1);
  else if (vo) {
    if (await askConfirm('Voltar ao ciclo ' + cicloTxt(vo.dataset.ciclo) + '? O ciclo que está na tela fica guardado.')) voltaCiclo(vo.dataset.ciclo);
  }
});
/* backup em arquivo */
function exportBackup(nome) {
  state.lastBackup = new Date().toISOString();
  save();
  const data = {
      app: 'bom-dia-escalas',
      version: 9,
      exportedAt: state.lastBackup,
      state: (({ undo, ...r }) => r)(state),
    },
    blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
    a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  const quem = String(nome || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  a.download = 'backup-bom-dia' + (quem ? '_' + quem : '') + '_' + periodoArquivo(state.baseMonday) + '_salvo-' + iso(new Date()).split('-').reverse().join('-') + '.json';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  render();
  toast('Backup salvo na pasta Downloads deste aparelho (' + a.download + '). Ele tem todas as escalas desta conta. Guarde uma cópia em local seguro (pen drive ou nuvem). Para restaurar, fale com o administrador.', true);
}
function importBackup(file) {
  const rd = new FileReader();
  rd.onload = async () => {
    const old = state;
    try {
      const data = JSON.parse(rd.result),
        st = data && data.state ? data.state : data;
      if (!st || typeof st !== 'object' || !st.sectors || typeof st.sectors !== 'object') throw new Error('estrutura');
      if (!(await askConfirm('Importar este backup vai SUBSTITUIR todos os dados atuais deste navegador. Continuar?')))
        return;
      const base = newState();
      state = { ...base, ...st, sectors: { ...base.sectors, ...st.sectors } };
      state.settings = { ...DEFAULTS, ...state.settings };
      if (!SECTORS[state.selectedSector]) state.selectedSector = 'frente-caixa';
      state.selectedWeek = Math.min(3, Math.max(0, +state.selectedWeek || 0));
      state.baseMonday = monday(state.baseMonday || new Date());
      state.notice = '';
      state.roster = state.roster || {};
      const migrou = migraSemanaDomingo();
      render();
      toast(migrou ? 'Backup antigo importado: a semana agora vai de domingo a sábado, então os domingos e folgas foram limpos.' : 'Backup importado com sucesso.', true);
    } catch (err) {
      state = old;
      try {
        render();
      } catch (_) {}
      toast('Arquivo inválido: não é um backup do Bom Dia.');
    }
  };
  rd.readAsText(file);
}
function renderBackupStatus() {
  const el = document.getElementById('statusText'),
    box = el.parentElement,
    t = state.lastBackup ? new Date(state.lastBackup) : null,
    days = t ? Math.floor((Date.now() - t) / 864e5) : null;
  el.textContent = t
    ? 'Dados salvos neste dispositivo · último backup em ' +
      short(t) +
      ' ' +
      pad(t.getHours()) +
      ':' +
      pad(t.getMinutes())
    : 'Dados salvos só neste dispositivo · faça um backup';
  box.classList.toggle('warn', days === null || days >= 7);
}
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
    model === '6x1' ? (domContaFolga(e, wi) ? 0 : 1) : Math.max(0, 2 - (domContaFolga(e, wi) ? 1 : 0)),
  sc = () => sundayPlan(week()).en;
/* dia de folga travado pela caixinha "Folga fixa" (vale para os primeiros dias marcados, até o limite da semana) */
function travada(e, dia, model = week().model) {
  return !!(e.folgaFixa && e.folgaFixa.filter((d) => !diaFeriado(d, state.selectedWeek)).slice(0, offLimit(e, model)).includes(dia));
}
function offText(e) {
  const t = offTextBase(e);
  return e.folgaFixa && e.folgaFixa.length && !/^(Férias|Atestado|Afastamento|Definir)/i.test(t) ? t + ' 🔒' : t;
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
  const bad = week().employees.filter((e) => !ausSemana(e) && (week().model === '6x1' ? effOff(e).length < 1 : effOff(e).length !== 2)),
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
/* usuário com setor definido: o seletor de setor some e o app fica nesse setor */
window.travaSetor = (k) => {
  window.SETOR_TRAVADO = k || null; /* conta presa a um setor: o feriado não mexe nos outros setores */
  const p = document.querySelector('.sector-picker');
  if (p) p.hidden = !!k;
  if (k && SECTORS[k]) {
    state.selectedSector = k;
    render();
  }
};
/* semana "realizada" = existe ponto (AFD) guardado para essa data. O que é copiado de outra semana (Copiar, Gerar) não herda a marca. */
function semanaReal(wi = state.selectedWeek) {
  const sec = sector(),
    r = sec.realizado && sec.realizado[iso(date('domingo', wi))];
  return !!(r && r.cobertos && r.cobertos.length);
}
/* ===== cadeado da semana: semana travada não muda (nem Gerar, Completar, Corrigir, rodízio, ponto, nem edição à mão) ===== */
function fotoSemana(w) {
  return {
    model: w.model,
    shifts: clone(w.shifts),
    sunday: clone(w.sunday),
    pdvCount: w.pdvCount,
    emp: w.employees.map((e) => ({ shift: e.shift, sundayWork: !!e.sundayWork, offDays: [...e.offDays], pdv: e.pdv, station: e.station })),
  };
}
let avisoTravaEm = 0;
/* volta cada semana travada exatamente como estava; avisa se alguma rotina tentou mudar */
function restauraTravadas() {
  const sec = sector();
  if (!sec || !sec.weeks) return;
  let mexeu = [];
  sec.weeks.forEach((w, wi) => {
    const t = w.travada;
    if (!t || !t.foto) return;
    /* build 250: cadeado fechado antes de ligar/desligar "turnos por posto": acerta o formato da foto (mesmos horários de cada pessoa) */
    const pp = porPosto(sec, w),
      fotoPosto = (t.foto.shifts || []).some((s) => s.posto);
    if (pp !== fotoPosto) {
      const tmp = { ...w, shifts: clone(t.foto.shifts), employees: w.employees.map((e, i) => ({ ...e, ...(t.foto.emp[i] || {}) })) };
      converteSemanaPosto(tmp, pp);
      Object.assign(w, { shiftsGeral: tmp.shiftsGeral, shiftsPostoSalvo: tmp.shiftsPostoSalvo });
      t.foto = { ...t.foto, shifts: clone(tmp.shifts), emp: t.foto.emp.map((x, i) => ({ ...x, shift: tmp.employees[i] ? tmp.employees[i].shift : x.shift })) };
      tmp.employees.forEach((e, i) => {
        if (w.employees[i]) Object.assign(w.employees[i], { shiftGeral: e.shiftGeral, shiftPostoSalvo: e.shiftPostoSalvo });
      });
    }
    const f = t.foto,
      antes = JSON.stringify(fotoSemana(w));
    w.model = f.model;
    w.shifts = clone(f.shifts);
    w.sunday = clone(f.sunday);
    w.pdvCount = f.pdvCount;
    f.emp.forEach((x, i) => {
      const e = w.employees[i];
      if (!e) return;
      e.shift = x.shift;
      e.sundayWork = x.sundayWork;
      e.offDays = [...x.offDays];
      e.pdv = x.pdv;
      if (x.station && roster()[i] && roster()[i].station === x.station) e.station = x.station;
    });
    if (JSON.stringify(fotoSemana(w)) !== antes) mexeu.push(wi + 1);
  });
  /* build 247: só avisa quando a semana travada é a que está aberta na tela. Se você está mexendo em outra semana
     (ex.: turno da Semana 2) e uma rotina automática tentou mexer na travada, ela volta como estava em silêncio. */
  if (mexeu.includes(state.selectedWeek + 1) && Date.now() - avisoTravaEm > 1500) {
    avisoTravaEm = Date.now();
    setTimeout(() => toast('Semana ' + (state.selectedWeek + 1) + ' está travada 🔒: nada foi alterado nela. Para mudar, clique no cadeado da semana e destrave.'), 50);
  }
}
async function alternaTrava(wi = state.selectedWeek, semPerguntar = false) {
  const w = sector().weeks[wi];
  if (!w) return;
  if (w.travada) {
    /* destravar pede confirmação: um toque sem querer no cadeado não pode liberar a semana */
    if (!semPerguntar && (await askEscolha('A semana ' + (wi + 1) + ' está travada 🔒. Destravar? Depois disso ela volta a poder ser mudada (à mão, pelo Gerar, Corrigir, rodízio e ponto).', [['manter', 'Manter travada'], ['destravar', 'Destravar']])) !== 'destravar') return;
    if (!w.travada) return;
    delete w.travada;
    render();
    toast('Semana ' + (wi + 1) + ' destravada: o Gerar, o Corrigir e você voltam a poder mudar essa semana.', true);
  } else {
    w.travada = { em: new Date().toISOString(), foto: fotoSemana(w) };
    render();
    toast('Semana ' + (wi + 1) + ' travada 🔒: nada muda nela (Gerar, Completar, Corrigir, rodízio, ponto, nem edição à mão). As outras semanas respeitam o que está nela.', true);
  }
}
document.addEventListener('click', (ev) => {
  if (ev.target.closest && ev.target.closest('#lockWeekBtn')) alternaTrava();
});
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
  const w = week(),
    name = SECTORS[state.selectedSector];
  document.getElementById('sectorSelect').value = state.selectedSector;
  atualizaDesfazer();
  document.getElementById('weekStart').value = monday(state.baseMonday);
  {
    /* "Alterar a data" só para o administrador (ele usa "Ver como" para mudar na conta de um gerente) */
    const av = document.querySelector('.ciclo-avancado');
    if (av) {
      av.hidden = !podeAlterarData();
      if (av.hidden) av.open = false;
    }
  }
  {
    const nt = document.getElementById('cicloNavTxt');
    if (nt) nt.innerHTML = '<b>Ciclo ' + cicloTxt(state.baseMonday) + '</b><small>4 semanas · domingo a sábado</small>';
  }
  document.getElementById('sectorLabel').textContent = 'PAINEL GERENCIAL · ' + name.toUpperCase();
  document.getElementById('mainTitle').textContent = 'Escala semanal · ' + name;
  document.getElementById('settingsTitle').textContent = 'Semana ' + (state.selectedWeek + 1);
  document.getElementById('weekTitle').textContent = range() + ' · Semana ' + (state.selectedWeek + 1) + (semanaReal() ? ' · 🔒 realizada (conforme o ponto)' : '') + (w.travada ? ' · 🔒 travada' : '');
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
      lb.textContent = w.travada ? '🔒 Semana travada · destravar' : '🔓 Travar esta semana';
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
    bd.hidden = !ks.length;
    bd.innerHTML = ks.map((k) => '<span><b>' + w.employees.filter((e) => e.station === k && !saiuDaSemana(e)).length + '</b> ' + POST_NAMES[k] + '</span>').join('');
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
    x.classList.toggle('active', x.dataset.model === w.model);
    const sm = x.querySelector('small');
    if (sm) sm.textContent = hm(workDuration(x.dataset.model)) + ' trabalhadas · ' + hm(workDuration(x.dataset.model) * (x.dataset.model === '6x1' ? 6 : 5)) + '/sem';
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
  const tr = !!(week() && week().travada);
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
/* ===== build 242: escala do dia — 7 botões com os dias da semana; cada um abre quem trabalha naquele dia, por nome ===== */
function pessoasDoDia(wi, key) {
  const w = sector().weeks[wi],
    out = { trab: [], folga: [], aus: [], fechado: null, ferAberto: null };
  if (!w) return out;
  normalizeWeek(w);
  const d = date(key, wi),
    h = holiday(d);
  if (h && h.closed) out.fechado = h.name || 'Feriado';
  else if (feriadoAberto(d)) out.ferAberto = (h && h.name) || 'Feriado';
  w.employees.forEach((e, i) => {
    if (!e || !e.name) return;
    {
      const a = ausente(e, key, wi);
      if (a && (a.tipo === 'saiu' || a.tipo === 'entra')) return;
      if (a) return out.aus.push({ e, i });
    }
    if (out.fechado || out.ferAberto) return;
    if (!worksOn(e, key, wi)) return out.folga.push({ e, i, fixa: (e.folgaFixa || []).includes(key) });
    if (key === 'domingo') {
      const pl = sundayPlan(w, e);
      out.trab.push({ e, i, grupo: pl.nome || 'Domingo', ini: pl.st, alm: pl.brk, fim: pl.en, posto: hasPosts() ? (e.station === 'caixa' && hasPdv() && wi === state.selectedWeek ? sundayStationText(e) : POST_NAMES[e.station] || '') : '' });
    } else {
      const s = w.shifts[e.shift];
      if (!s) return;
      out.trab.push({ e, i, ord: e.shift, grupo: s.name, cor: s.color, ini: mins(s.start), alm: [mins(s.lunchStart), mins(s.lunchEnd)], fim: mins(s.end), posto: hasPosts() ? stationText(e) : '' });
    }
  });
  out.trab.sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0) || a.ini - b.ini || a.fim - b.fim || a.e.name.localeCompare(b.e.name));
  if (key !== 'domingo' && hasPdv() && out.trab.length) pdvDoDia(w, out, key);
  return out;
}
/* build 251: PDV de cada operadora NO DIA. Quem está num PDV fora dos marcados para o turno, ou dividindo o PDV com alguém
   no mesmo horário, passa para um PDV marcado que está livre naquele dia (a dona está de folga/férias) — primeiro os do
   próprio turno, depois os do 1º turno em diante. Os outros dias e a escala da semana não mudam. */
function pdvDoDia(w, out, key) {
  const plan = planoPdv(w),
    act = activePdvs(w),
    cx = out.trab.filter((x) => x.e.station === 'caixa'),
    mao = (w.pdvDia && w.pdvDia[key]) || {};
  /* PDV trocado à mão só neste dia (janela "Escala do dia"): vale primeiro e não muda a escala da semana */
  cx.forEach((x) => {
    x.auto = +x.e.pdv;
    x.manual = mao[x.e.id] != null && act.includes(+mao[x.e.id]);
    x.pdv = x.manual ? +mao[x.e.id] : +x.e.pdv;
  });
  const junto = (a, b) => a.ini < b.fim && b.ini < a.fim,
    ocupado = (n, x) => cx.some((o) => o !== x && o.pdv === n && junto(o, x)),
    turnos = Object.keys(plan)
      .map(Number)
      .filter((k) => w.shifts[k] && (!w.shifts[k].posto || w.shifts[k].posto === 'caixa'))
      .sort((a, b) => mins(w.shifts[a].start) - mins(w.shifts[b].start) || a - b),
    folgados = [...out.folga, ...out.aus].map((y) => y.e).filter((e) => e.station === 'caixa');
  /* quem está fora dos PDVs do próprio turno muda primeiro (a dona do PDV fica nele).
     build 263: PDV marcado para OUTRO turno também conta como "fora" (ex.: 2º turno no PDV 1 do 1º turno), e no empate
     quem entra mais tarde é quem muda — antes a operadora do 1º turno, dona do PDV, era tirada dele e ia para um PDV extra (11). */
  const doOutro = (x) => {
      const m = plan[x.e.shift] || [];
      return !m.includes(x.pdv) && Object.keys(plan).some((k) => +k !== x.e.shift && (plan[k] || []).includes(x.pdv));
    },
    fora = (x) => {
      const m = plan[x.e.shift] || [];
      return (m.length && !m.includes(x.pdv)) || doOutro(x) ? 0 : 1;
    };
  cx.slice()
    .sort((a, b) => fora(a) - fora(b) || b.ini - a.ini)
    .forEach((x) => {
      const mine = plan[x.e.shift] || [];
      if (x.manual) return;
      if (!((mine.length && !mine.includes(x.pdv)) || ocupado(x.pdv, x))) return;
      const cand = [...mine, ...turnos.filter((k) => k !== x.e.shift).flatMap((k) => plan[k])].filter((n, i, a) => act.includes(n) && a.indexOf(n) === i);
      /* build 263: sem PDV marcado livre, abre um PDV livre (de preferência não marcado para ninguém) em vez de deixar duas no mesmo PDV ao mesmo tempo */
      const marcadosTodos = new Set(Object.values(plan).flat().map(Number)),
        n = cand.find((m) => !ocupado(m, x)) || (ocupado(x.pdv, x) ? act.find((m) => !ocupado(m, x) && !marcadosTodos.has(m)) || act.find((m) => !ocupado(m, x)) : 0);
      if (!n || n === x.pdv) return;
      const dona = folgados.find((e) => +e.pdv === n);
      x.troca = { de: x.pdv, dona: dona ? dona.name : '' };
      x.pdv = n;
    });
  cx.forEach((x) => {
    x.posto = 'Operadora Caixa · PDV ' + pdvN(x.pdv);
    if (x.troca) x.nota = 'hoje no PDV ' + pdvN(x.pdv) + (x.troca.dona ? ', no lugar de ' + x.troca.dona.split(' ')[0] : '') + ' (na semana: PDV ' + pdvN(x.troca.de) + ')';
    if (x.manual) {
      const junto2 = cx.find((o) => o !== x && o.pdv === x.pdv && junto(o, x));
      x.nota = 'trocado à mão só neste dia (na semana: PDV ' + pdvN(x.e.pdv) + ')' + (junto2 ? ' · ⚠ mesmo PDV de ' + junto2.e.name.split(' ')[0] + ' no mesmo horário' : '');
    }
  });
}
function renderDiasSemana() {
  const el = document.getElementById('diasSemana');
  if (!el) return;
  const wi = state.selectedWeek;
  if (!sector().weeks[wi]) return void (el.innerHTML = '');
  el.innerHTML =
    '<span class="ds-rot">Escala do dia:</span>' +
    DAYS.map((d) => {
      const p = pessoasDoDia(wi, d[0]),
        dt = date(d[0], wi),
        info = p.fechado ? 'fechado' : p.ferAberto ? 'feriado' : p.trab.length + ' 👤';
      return `<button type="button" class="ds-dia${p.fechado ? ' fechado' : ''}${d[0] === 'domingo' ? ' dom' : ''}" data-dia="${d[0]}" title="Ver quem trabalha ${d[0]}, ${short(dt).slice(0, 5)}"><b>${d[1].replace('.', '')}<span> ${String(dt.getDate()).padStart(2, '0')}</span></b><small>${info}</small></button>`;
    }).join('');
}
function abreDia(key) {
  const wi = state.selectedWeek,
    p = pessoasDoDia(wi, key),
    dt = date(key, wi),
    idx = DAYS.findIndex((d) => d[0] === key),
    nomeDia = key.charAt(0).toUpperCase() + key.slice(1),
    hm = (m) => (m == null ? '—' : time(m)),
    trav = !!(sector().weeks[wi] && sector().weeks[wi].travada),
    pdvOpcoesDia = (x) => {
      const auto = x.manual ? x.auto : x.pdv;
      return `<option value="">Automático (PDV ${pdvN(auto)})</option>` + activePdvs(sector().weeks[wi]).map((n) => `<option value="${n}" ${x.manual && x.pdv === n ? 'selected' : ''}>PDV ${pdvN(n)}</option>`).join('');
    },
    nome = (x) => `<button type="button" class="ds-nome" data-emp="${escape(String(x.e.id))}">${escape(x.e.name)}</button>`;
  let corpo = '';
  if (p.fechado) corpo = `<p class="ds-aviso">Loja fechada: ${escape(p.fechado)}. Ninguém trabalha e o dia não conta como folga.</p>`;
  else if (p.ferAberto) corpo = `<p class="ds-aviso">${escape(p.ferAberto)} com horário especial: quem trabalha está na escala do feriado (botão "Escalar feriado").</p>`;
  else if (!p.trab.length) corpo = '<p class="ds-aviso">Ninguém escalado neste dia.</p>';
  else {
    const grupos = [];
    p.trab.forEach((x) => {
      let g = grupos.find((y) => y.nome === x.grupo);
      if (!g) grupos.push((g = { nome: x.grupo, cor: x.cor, l: [] }));
      g.l.push(x);
    });
    corpo = grupos
      .map(
        (g) =>
          `<h4 class="ds-grupo">${g.cor ? `<i class="shift-pill" style="background:${g.cor}"></i>` : ''}${escape(g.nome)} <small>${g.l.length} pessoa${g.l.length === 1 ? '' : 's'}</small></h4><table class="ds-tab"><thead><tr><th>Nome</th>${hasPosts() ? '<th>Posto</th>' : ''}<th>Entra</th><th>Almoço</th><th>Sai</th></tr></thead><tbody>${g.l
            .map((x) => `<tr><td>${nome(x)}</td>${hasPosts() ? `<td>${x.pdv != null && !trav ? `Operadora Caixa · <select class="ds-pdv" data-ds-pdv="${escape(String(x.e.id))}" aria-label="PDV de ${escape(x.e.name)} neste dia">${pdvOpcoesDia(x)}</select>` : escape(x.posto || '—')}${x.nota ? `<small class="ds-nota${x.manual ? ' mao' : ''}">${x.manual ? '✎' : '↺'} ${escape(x.nota)}</small>` : ''}</td>` : ''}<td>${hm(x.ini)}</td><td>${x.alm ? hm(x.alm[0]) + '–' + hm(x.alm[1]) : '—'}</td><td>${hm(x.fim)}</td></tr>`)
            .join('')}</tbody></table>`,
      )
      .join('');
  }
  const lista = (rot, l, cls) =>
    l.length ? `<p class="ds-outros ${cls}"><b>${rot} (${l.length}):</b> ${l.map((x) => escape(x.e.name) + (x.fixa ? ' 🔒' : '')).join(', ')}</p>` : '';
  const resumo = p.fechado ? '' : `${p.trab.length} trabalhando · ${p.folga.length} de folga${p.aus.length ? ' · ' + p.aus.length + ' de férias/atestado' : ''}`;
  let ov = document.getElementById('diaModal');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'diaModal';
    ov.className = 'ask-overlay';
    document.body.appendChild(ov);
  }
  ov.dataset.dia = key;
  ov.innerHTML = `<div class="ask-box ds-box" role="dialog" aria-modal="true" aria-label="Escala do dia"><div class="ds-topo"><button type="button" class="ds-nav" data-ds-nav="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Dia anterior">‹</button><div><h3>${nomeDia}, ${short(dt)}</h3><p class="ds-resumo">${escape(SECTORS[state.selectedSector] || '')} · Semana ${wi + 1}${resumo ? ' · ' + resumo : ''}</p></div><button type="button" class="ds-nav" data-ds-nav="1" ${idx === 6 ? 'disabled' : ''} aria-label="Próximo dia">›</button></div>${corpo}${lista('De folga', p.folga, 'folga')}${lista('Férias / atestado', p.aus, 'aus')}<div class="ask-actions"><button type="button" class="button outline" data-ds-print>🖨 Imprimir o dia</button><button type="button" class="button" data-ds-fecha>Fechar</button></div></div>`;
}
/* build 258: folha de um dia (usada no "Imprimir" da janela do dia e nas "folhas por dia" do Baixar para imprimir) */
const FOLHA_DIA_CSS = `
@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:12.5px/1.35 Arial,Helvetica,sans-serif;color:#111;margin:0}
.top{display:flex;align-items:center;gap:14px;border-bottom:3px solid #c8102e;padding-bottom:8px;margin-bottom:6px}.top img{height:46px}
.top h1{margin:0;font-size:20px;color:#173766}.top p{margin:2px 0 0;color:#555}
h3{display:flex;align-items:center;gap:6px;margin:14px 0 4px;font-size:14px;color:#173766}h3 i{width:10px;height:10px;border-radius:50%;display:inline-block}h3 small{font-weight:400;color:#666}
table{width:100%;border-collapse:collapse;page-break-inside:avoid}th{text-align:left;font-size:10px;text-transform:uppercase;color:#173766;font-weight:bold;border-bottom:2px solid #173766;padding:4px 6px}
td{border-bottom:1px solid #666;padding:6px;vertical-align:top;font-weight:bold}td small{color:#333;font-weight:bold}.vis{width:22%}
.outros{margin:12px 0 0}.aviso{padding:10px;background:#f3f4f6}.rod{margin-top:18px;font-size:10px;color:#777}
`;
/* build 262: cada folha cabe numa página só — encolhe (zoom) o que passar da altura da folha. Vai junto no HTML impresso. */
const ENCAIXA_JS = `<script>(function(){var px=function(mm){return mm*96/25.4};
function fit(){var l=document.querySelectorAll('.fit');for(var i=0;i<l.length;i++){var el=l[i],W=px(+el.getAttribute('data-w')),H=px(+el.getAttribute('data-h'))*0.97,z=1;
el.style.zoom=1;el.style.width=W+'px';for(var k=0;k<3;k++){var h=el.scrollHeight*z;if(h<=H&&z===1)break;z=Math.max(0.35,Math.min(1,z*H/h));el.style.zoom=z;el.style.width=(W/z)+'px';}
el.style.overflow='hidden';el.style.maxHeight=(H/z)+'px';}}
window.__encaixa=fit;fit();window.addEventListener('load',fit);window.addEventListener('beforeprint',fit);})();<\/script>`;
function folhaDiaHtml(key, logo) {
  const wi = state.selectedWeek,
    p = pessoasDoDia(wi, key),
    dt = date(key, wi),
    esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
    hm = (m) => (m == null ? '—' : time(m)),
    nomeDia = key.charAt(0).toUpperCase() + key.slice(1),
    posts = hasPosts();
  let corpo = '';
  if (p.fechado) corpo = `<p class="aviso">Loja fechada: ${esc(p.fechado)}.</p>`;
  else if (p.ferAberto) corpo = `<p class="aviso">${esc(p.ferAberto)} com horário especial: veja a escala do feriado.</p>`;
  else {
    const grupos = [];
    p.trab.forEach((x) => {
      let g = grupos.find((y) => y.nome === x.grupo);
      if (!g) grupos.push((g = { nome: x.grupo, cor: x.cor, l: [] }));
      g.l.push(x);
    });
    corpo = grupos
      .map(
        (g) =>
          `<h3><i style="background:${g.cor || '#173766'}"></i>${esc(g.nome)} <small>${g.l.length} pessoa${g.l.length === 1 ? '' : 's'}</small></h3><table><thead><tr><th>Nome</th>${posts ? '<th>Posto</th>' : ''}<th>Entra</th><th>Almoço</th><th>Sai</th><th class="vis">Visto</th></tr></thead><tbody>${g.l
            .map((x) => `<tr><td><b>${esc(x.e.name)}</b></td>${posts ? `<td>${esc(x.posto || '—')}${x.nota ? `<br><small>↺ ${esc(x.nota)}</small>` : ''}</td>` : ''}<td>${hm(x.ini)}</td><td>${x.alm ? hm(x.alm[0]) + '–' + hm(x.alm[1]) : '—'}</td><td>${hm(x.fim)}</td><td class="vis"></td></tr>`)
            .join('')}</tbody></table>`,
      )
      .join('');
  }
  const lista = (rot, l) => (l.length ? `<p class="outros"><b>${rot} (${l.length}):</b> ${l.map((x) => esc(x.e.name)).join(', ')}</p>` : '');
  return `<div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${comCidade('Escala do dia · ' + nomeDia + ', ' + short(dt))}</h1><p>${esc(SECTORS[state.selectedSector] || '')} · ${p.trab.length} trabalhando · ${p.folga.length} de folga${p.aus.length ? ' · ' + p.aus.length + ' de férias/atestado' : ''}</p></div></div>${corpo}${lista('De folga', p.folga)}${lista('Férias / atestado', p.aus)}<p class="rod">Impresso em ${new Date().toLocaleString('pt-BR')}</p>`;
}
async function logoWebData() {
  try {
    const b = await (await fetch('logo-web.png')).blob();
    return await new Promise((ok) => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.onerror = () => ok('');
      f.readAsDataURL(b);
    });
  } catch (_) {
    return '';
  }
}
/* build 251: imprimir o dia (mesmo conteúdo da janela, numa folha A4) */
async function imprimeDia(key) {
  const dt = date(key, state.selectedWeek),
    logo = await logoWebData(),
    html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Escala do dia ${short(dt)}</title><style>${FOLHA_DIA_CSS}</style></head><body><div class="fit" data-w="186" data-h="273">${folhaDiaHtml(key, logo)}</div>${ENCAIXA_JS}</body></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(html);
  d.close();
  setTimeout(() => {
    try {
      f.contentWindow.focus();
      f.contentWindow.print();
    } catch (_) {}
    setTimeout(() => f.remove(), 60000);
  }, 350);
}
function fechaDia() {
  const ov = document.getElementById('diaModal');
  if (ov) ov.remove();
}
document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!t.closest) return;
  const b = t.closest('#diasSemana .ds-dia');
  if (b) return abreDia(b.dataset.dia);
  const ov = t.closest('#diaModal');
  if (!ov) return;
  if (t === ov || t.closest('[data-ds-fecha]')) return fechaDia();
  if (t.closest('[data-ds-print]')) return imprimeDia(ov.dataset.dia);
  const nv = t.closest('[data-ds-nav]');
  if (nv) {
    const i = DAYS.findIndex((d) => d[0] === ov.dataset.dia) + +nv.dataset.dsNav;
    if (DAYS[i]) abreDia(DAYS[i][0]);
    return;
  }
  const nm = t.closest('.ds-nome');
  if (nm) {
    fechaDia();
    const lk = [...document.querySelectorAll('#scheduleTable .employee-link')].find((x) => x.dataset.jump === nm.dataset.emp);
    if (lk) lk.click();
  }
});
document.addEventListener('change', (ev) => {
  const sel = ev.target.closest && ev.target.closest('#diaModal [data-ds-pdv]');
  if (!sel) return;
  const ov = document.getElementById('diaModal'),
    key = ov.dataset.dia,
    w = week();
  if (w.travada) return abreDia(key);
  snapDesfazer();
  w.pdvDia = w.pdvDia || {};
  const dia = (w.pdvDia[key] = w.pdvDia[key] || {});
  if (sel.value === '') delete dia[sel.dataset.dsPdv];
  else dia[sel.dataset.dsPdv] = +sel.value;
  if (!Object.keys(dia).length) delete w.pdvDia[key];
  if (!Object.keys(w.pdvDia).length) delete w.pdvDia;
  render();
  abreDia(key);
  toast(sel.value === '' ? 'PDV voltou para o automático neste dia.' : 'PDV trocado só neste dia; a escala da semana continua igual.', true);
});
document.addEventListener('keydown', (ev) => {
  const ov = document.getElementById('diaModal');
  if (!ov) return;
  if (ev.key === 'Escape') fechaDia();
  else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
    const i = DAYS.findIndex((d) => d[0] === ov.dataset.dia) + (ev.key === 'ArrowLeft' ? -1 : 1);
    if (DAYS[i]) abreDia(DAYS[i][0]);
  }
});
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
      bar.classList.toggle('on', !!(t && t.offsetParent && t.getBoundingClientRect().bottom < 0));
    };
    addEventListener('scroll', confere, { passive: true });
    addEventListener('resize', confere);
    bar.confere = confere;
  }
  bar.innerHTML =
    `<span class="ws-setor">${escape(SECTORS[state.selectedSector] || '')}</span><div class="ws-tabs">` +
    [0, 1, 2, 3]
      .map((i) => `<button class="ws-tab ${i === state.selectedWeek ? 'active' : ''}" data-week="${i}" type="button"><b>Semana ${i + 1}${semanaReal(i) || (sector().weeks[i] && sector().weeks[i].travada) ? ' 🔒' : ''}</b><small>${range(i)}</small></button>`)
      .join('') +
    '</div>';
  /* build 234: confere depois de desenhar (medir a tela no meio do render forçava o navegador a recalcular tudo) */
  if (bar.confere) requestAnimationFrame(bar.confere);
}
/* ===== build 225: TURNOS POR POSTO (opcional, por setor) =====
   Desligado: tudo como sempre (turnos gerais do setor).
   Ligado: cada semana guarda em w.shifts a lista de TODOS os turnos de todos os postos, cada um com s.posto; a pessoa só usa os turnos do posto dela.
   Os turnos gerais ficam guardados (w.shiftsGeral + e.shiftGeral) e voltam ao desligar; os por posto também ficam guardados
   (w.shiftsPostoSalvo + e.shiftPostoSalvo) e voltam ao ligar de novo. O domingo não muda. */
/* build 251: "turnos por posto" vale da semana aberta para frente. Semanas para trás e travadas guardam o formato que tinham
   (w.ppFixo = true/false) e nunca são convertidas. Sem w, usa a semana aberta. */
function porPosto(s, w) {
  try {
    if (s === undefined) {
      s = sector();
      if (w === undefined) w = week();
    }
  } catch (e) {
    return false;
  }
  if (!s || !hasPosts()) return false;
  if (w && typeof w.ppFixo === 'boolean') return w.ppFixo;
  return !!s.turnoPorPosto;
}
function grupoPosto(w, p) {
  return w.shifts.map((s, i) => ({ s, i })).filter((x) => x.s.posto === p);
}
function postoDoTurnoOk(w) {
  /* rede de segurança: todo posto em uso tem turno; quem estiver num turno de outro posto volta para um do seu posto */
  const ps = postKeys();
  /* build 250: semana ainda com turnos gerais (ex.: travada antes de ligar "turnos por posto") — converte inteira.
     Antes os turnos gerais eram copiados para cada posto E também viravam turnos do 1º posto, duplicando os do Caixa. */
  if (!w.shifts.some((s) => s.posto)) {
    converteSemanaPosto(w, true, ps);
    if (w.travada && w.travada.foto) w.travada.foto = fotoSemana(w);
  }
  ps.forEach((p) => {
    if (!w.shifts.some((s) => s.posto === p)) {
      const base = (w.shiftsGeral && w.shiftsGeral.length ? w.shiftsGeral : w.shifts.filter((s) => !s.posto)).map(clone);
      (base.length ? base : [clone(w.shifts[0])]).forEach((s) => w.shifts.push({ ...s, posto: p }));
    }
  });
  w.shifts.forEach((s) => !s.posto && (s.posto = ps[0]));
  sortShifts(w);
  w.employees.forEach((e) => {
    const cur = w.shifts[e.shift];
    if (cur && cur.posto === e.station) return;
    const g = grupoPosto(w, e.station);
    if (!g.length) return;
    const rank = cur ? grupoPosto(w, cur.posto).findIndex((x) => x.i === e.shift) : 0;
    e.shift = g[Math.max(0, Math.min(rank, g.length - 1))].i;
  });
}
/* liga/desliga os turnos por posto numa semana (guarda os gerais e os por posto para voltar depois) */
function converteSemanaPosto(w, on, ps = postKeys()) {
  if (on) {
    if (w.shifts.some((s) => s.posto)) return false;
    w.shiftsGeral = clone(w.shifts);
    w.employees.forEach((e) => (e.shiftGeral = e.shift));
    const salvo = w.shiftsPostoSalvo || {},
      lista = [],
      inicio = {};
    ps.forEach((p) => {
      inicio[p] = lista.length;
      (salvo[p] && salvo[p].length ? salvo[p] : w.shiftsGeral).forEach((s) => lista.push({ ...clone(s), posto: p }));
    });
    w.shifts = lista;
    w.employees.forEach((e) => {
      const p = ps.includes(e.station) ? e.station : ps[0],
        n = (salvo[p] && salvo[p].length ? salvo[p] : w.shiftsGeral).length,
        loc = Number.isInteger(e.shiftPostoSalvo) && salvo[p] ? e.shiftPostoSalvo : e.shiftGeral;
      e.shift = inicio[p] + Math.max(0, Math.min(+loc || 0, n - 1));
    });
    sortShifts(w);
    return true;
  }
  if (!w.shifts.some((s) => s.posto)) return false;
  const salvo = {};
  w.shifts.forEach((s) => {
    const { posto, ...resto } = s;
    (salvo[posto] = salvo[posto] || []).push(clone(resto));
  });
  w.employees.forEach((e) => {
    const cur = w.shifts[e.shift];
    if (cur) e.shiftPostoSalvo = w.shifts.filter((s) => s.posto === cur.posto).indexOf(cur);
  });
  w.shiftsPostoSalvo = salvo;
  w.shifts = w.shiftsGeral && w.shiftsGeral.length ? clone(w.shiftsGeral) : Object.values(salvo)[0] || w.shifts;
  w.employees.forEach((e) => (e.shift = Math.max(0, Math.min(Number.isInteger(e.shiftGeral) ? e.shiftGeral : 0, w.shifts.length - 1))));
  return true;
}
function setPorPosto(on) {
  snapDesfazer();
  const sec = sector(),
    ps = postKeys();
  sec.weeks.forEach((w, k) => {
    /* build 251: para trás nunca se mexe — semanas antes da aberta e semanas travadas ficam como estão */
    if (k < state.selectedWeek || w.travada) {
      if (typeof w.ppFixo !== 'boolean') w.ppFixo = w.shifts.some((s) => s.posto);
      if (w.ppFixo === on) delete w.ppFixo;
      return;
    }
    delete w.ppFixo;
    converteSemanaPosto(w, on, ps);
  });
  if (on) sec.turnoPorPosto = true;
  else delete sec.turnoPorPosto;
}
function turnosPorPostoPanel() {
  const w = week();
  return (
    '<div class="pp-list">' +
    postKeys()
      .map((p) => {
        const g = grupoPosto(w, p),
          nP = w.employees.filter((e) => e.station === p && !foraSemana(e, state.selectedWeek)).length;
        return `<div class="shift-card ppt-card"><h3>${escape(POST_NAMES[p] || p)} <small>${nP} pessoa${nP === 1 ? '' : 's'}</small></h3><div class="ppt-turnos">${g
          .map(({ s, i }) => {
            const q = w.employees.filter((e) => e.shift === i && !saiuDaSemana(e)).length;
            return `<div class="ppt-linha"><span><i class="shift-pill" style="background:${s.color}"></i><b>${escape(s.name)}</b> ${s.start}–${s.end} <em>· almoço ${s.lunchStart}</em></span><small>${q} pessoa${q === 1 ? '' : 's'}</small></div>`;
          })
          .join('')}</div><button type="button" class="pp-edit-btn" data-pp-edit="${p}"><span aria-hidden="true">✎</span> Editar turnos</button></div>`;
      })
      .join('') +
    '</div>'
  );
}
let ppAberto = null;
function ppModalHtml(p) {
  const w = week(),
    g = grupoPosto(w, p),
    wi = state.selectedWeek;
  const cards = g
    .map(
      ({ s, i }) =>
        `<div class="shift-card fer-card"><div class="fer-card-top"><span class="fer-tnome fer-tnome-fixo"><i class="shift-pill" style="background:${s.color}"></i>${escape(s.name)}</span>${g.length > 1 ? `<button type="button" class="fer-card-del" data-pp-del="${i}" aria-label="Remover ${escape(s.name)}" title="Remover turno">×</button>` : ''}</div><div class="time-grid"><label>Entrada<input data-shift="${i}" data-field="start" type="time" value="${s.start}" max="${time(maxStartTol(w.model, wi))}" /></label><label>${autoSaida(w) ? 'Saída calculada' : 'Saída'}<input type="time" value="${s.end}" ${autoSaida(w) ? 'disabled' : `data-shift="${i}" data-field="end" max="${plus(fechaSem(), TOL_FECH)}"`} /></label><label>Saída para almoço<input data-shift="${i}" data-field="lunchStart" type="time" value="${s.lunchStart}" /></label><label>Retorno (+2h)<input type="time" value="${s.lunchEnd}" disabled /></label></div></div>`,
    )
    .join('');
  return `<div class="ask-box fer-box pp-box" role="dialog" aria-modal="true"><h3>Turnos de ${escape(POST_NAMES[p] || p)} · Semana ${wi + 1}</h3><p class="helper">Valem só para quem está no posto ${escape(POST_NAMES[p] || p)}. As mudanças são gravadas na hora, nesta semana; use "Replicar" para levar às próximas.</p><div class="fer-cards pp-cards">${cards}<button type="button" class="fer-card-add" data-pp-add="${p}">+ Adicionar turno</button></div><div class="ask-actions">${wi < sector().weeks.length - 1 ? `<button type="button" class="button outline" data-pp-rep="${p}">↪ Nesta e nas próximas</button>` : ''}<button type="button" class="button" data-pp-close="1">Fechar</button></div></div>`;
}
function abrePpModal(p) {
  ppAberto = p;
  let ov = document.getElementById('ppModal');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'ppModal';
    ov.className = 'ask-overlay';
    document.body.appendChild(ov);
  }
  ov.innerHTML = ppModalHtml(p);
}
function fechaPpModal() {
  ppAberto = null;
  const ov = document.getElementById('ppModal');
  if (ov) ov.remove();
}
function ppAddTurno(p) {
  snapDesfazer();
  const w = week(),
    wi = state.selectedWeek,
    g = grupoPosto(w, p),
    ult = g.length ? g[g.length - 1].s : w.shifts[0],
    mx = maxStart(w.model, wi),
    st = Math.min(mx, mins(ult.start) + 60),
    s = { ...clone(ult), posto: p, name: g.length + 1 + 'º turno', start: time(st), color: COLORS[g.length % COLORS.length] };
  const [lo, hi] = lunchWin(st, w.model, wi);
  s.lunchStart = time(Math.min(hi, Math.max(lo, mins(ult.lunchStart) + 60)));
  s.lunchEnd = plus(s.lunchStart, 120);
  sync(s, w.model, wi, w);
  w.shifts.push(s);
  sortShifts(w);
  render();
}
function ppDelTurno(idx) {
  snapDesfazer();
  const w = week(),
    s = w.shifts[idx];
  if (!s) return;
  const g = grupoPosto(w, s.posto);
  if (g.length < 2) return toast('O posto precisa de pelo menos 1 turno.');
  const outro = g.find((x) => x.i !== idx).i;
  w.employees.forEach((e) => {
    if (e.shift === idx) e.shift = outro;
  });
  w.shifts.splice(idx, 1);
  w.employees.forEach((e) => {
    if (e.shift > idx) e.shift--;
  });
  sortShifts(w);
  render();
  toast('Turno removido de ' + (POST_NAMES[s.posto] || s.posto) + '. Quem estava nele foi para o ' + (w.shifts[outro > idx ? outro - 1 : outro] || {}).name + '.', true);
}
function ppReplica(p) {
  snapDesfazer();
  const ws = sector().weeks,
    wi = state.selectedWeek,
    fonte = grupoPosto(ws[wi], p).map((x) => clone(x.s));
  let n = 0;
  ws.forEach((w, k) => {
    if (k <= wi || w.travada || w.realizada || !w.shifts.some((s) => s.posto)) return;
    const antigo = w.shifts.slice(),
      rank = w.employees.map((e) => (antigo[e.shift] && antigo[e.shift].posto === p ? antigo.filter((s) => s.posto === p).indexOf(antigo[e.shift]) : null)),
      ref = w.employees.map((e) => antigo[e.shift]);
    w.shifts = antigo.filter((s) => s.posto !== p).concat(fonte.map(clone));
    w.employees.forEach((e, q) => {
      if (rank[q] === null) e.shift = w.shifts.indexOf(ref[q]);
      else e.shift = w.shifts.indexOf(w.shifts.filter((s) => s.posto === p)[Math.min(rank[q], fonte.length - 1)]);
    });
    sortShifts(w);
    n++;
  });
  render();
  toast(n ? 'Turnos de ' + (POST_NAMES[p] || p) + ' replicados em ' + n + ' semana(s). Semanas travadas 🔒 e do ponto não mudam.' : 'Nenhuma semana seguinte para replicar.', true);
}
function renderShifts() {
  document.getElementById('shiftsEditor').innerHTML =
    loadInfo() +
    '<div class="shifts-top">' +
    `<div class="auto-flags"><label class="check-row"><input type="checkbox" data-autoflag="autoAlmoco" ${autoAlmoco(week()) ? 'checked' : ''} /> Calcular horário de almoço automático <small>(os almoços dos turnos se encaixam em cascata, sempre com alguém na loja; tolerância de 5 min)</small></label><label class="check-row"><input type="checkbox" data-autoflag="autoSaida" ${autoSaida(week()) ? 'checked' : ''} /> Calcular saída automática <small>(entrada + jornada + 2h de almoço)</small></label>${hasPosts() ? `<label class="check-row pp-toggle"><input type="checkbox" data-porposto="1" ${porPosto() ? 'checked' : ''} /> <b>Turnos por posto</b> <small>(cada posto com os seus horários e almoços; os turnos gerais ficam guardados e voltam ao desmarcar)</small></label>` : ''}</div>` +
    sundayCard() +
    '</div>' +
    (porPosto()
      ? turnosPorPostoPanel()
      : '<div class="shifts-list">' +
    week()
      .shifts.map(
        (s, i) =>
          `<div class="shift-card"><h3>${escape(s.name)}</h3><div class="time-grid"><label>Entrada<input data-shift="${i}" data-field="start" type="time" value="${s.start}" max="${time(maxStartTol(week().model, state.selectedWeek))}" /></label><label>${autoSaida(week()) ? 'Saída calculada' : 'Saída'}<input type="time" value="${s.end}" ${autoSaida(week()) ? 'disabled' : `data-shift="${i}" data-field="end" max="${plus(fechaSem(), TOL_FECH)}"`} /></label><label>Saída para almoço<input data-shift="${i}" data-field="lunchStart" type="time" value="${s.lunchStart}" /></label>${autoAlmoco(week()) ? `<label>Retorno automático (+2h)<input type="time" value="${s.lunchEnd}" disabled /></label>` : ''}</div><p class="helper">Limite com hora extra (máx. 1h30): até ${plus(s.end, EXTRA_MAX)}.</p></div>`,
      )
      .join('') +
    '</div>');
}
function renderRotation() {
  document.getElementById('rotationPanel').innerHTML = periodoPanel() + postsPanel();
  const ap = document.getElementById('pdvActivePanel');
  if (ap) ap.innerHTML = pdvActivePanel();
  const pp = document.getElementById('pdvPlanPanel');
  if (pp) pp.innerHTML = (ehCaixa() ? usaPdvToggle() : '') + pdvPlanPanel();
  const sp = document.getElementById('pdvSundayPanel');
  if (sp) sp.innerHTML = pdvSundayPanel();
  const mp = document.getElementById('sundayMinPanel');
  if (mp) mp.innerHTML = sundayMinPanel();
  const dv = document.getElementById('domVariosPanel');
  if (dv) dv.innerHTML = domVariosPanel();
  /* build 260: os mesmos botões de levar para outras semanas + aviso de semana diferente */
  const re = document.getElementById('repEquipe');
  if (re) re.innerHTML = repPar('cfgEquipe', 'Quantidade, modelo e PDVs disponíveis');
  const rt = document.getElementById('repTurnos');
  if (rt) rt.innerHTML = repPar('shifts', 'Turnos e domingo');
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
    ['hours', 'Limite c/ extras (máx. 1h30)'],
  ];
  return `<thead><tr>${fields.map(([f, n]) => (`<th><button class="sort-button" data-sort="${f}" type="button">${n} <span>${mark(f)}</span></button></th>`)).join('')}</tr></thead>`;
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
    nomeBtn = `<button class="employee-link${aus1 ? ' aus-nome' : ''}" data-jump="${e.id}" type="button"${aus1 ? ' title="Em férias / atestado nesta semana"' : ''}>${escape(e.name)}</button>`;
  /* férias/atestado a semana inteira: sem turno, posto, PDV nem horários */
  if (fora)
    return `<tr class="aus-row fora"><td class="c-name">${nomeBtn}${cadTurno(e)}</td><td data-label="Turno">—</td>${hasPosts() ? `<td data-label="Posto" data-print="${ae(POST_NAMES[e.station] || '—')}">${escape(POST_NAMES[e.station] || '—')}</td>` : ''}<td data-label="Entrada">—</td><td data-label="Almoço">—</td><td data-label="Saída">—</td><td data-label="Folgas" class="c-off" data-ei="${i}" data-print="${ae(offText(e))}"><div class="off-chips">${chips}</div><small class="off-count">${ausNota(e).replace(/^ · /, '')}</small></td><td data-label="Limite c/ extras">—</td></tr>`;
  return `<tr${aus1 ? ' class="aus-row"' : ''}><td class="c-name">${nomeBtn}${cadTurno(e)}</td><td data-label="Turno"><i class="shift-pill" style="background:${s.color}"></i>${shiftSel}</td>${hasPosts() ? `<td data-label="Posto" data-print="${ae(stationText(e) + swapNote(e))}">${stSel}${pdvSel}${swapNote(e)}</td>` : ''}<td data-label="Entrada">${s.start}</td><td data-label="Almoço">${s.lunchStart}–${s.lunchEnd}</td><td data-label="Saída">${s.end}</td><td data-label="Folgas" class="c-off" data-ei="${i}" data-print="${ae(offText(e))}"><div class="off-chips">${chips}</div><small class="off-count">${e.offDays.filter((d) => !diaFeriado(d)).length}/${offLimit(e)} folga${offLimit(e) === 1 ? '' : 's'}${ausNota(e)}</small><label class="fixa-tbl" title="Trava os dias de folga marcados em todas as semanas"><input type="checkbox" data-employee="${i}" data-field="folgaFixa" ${e.folgaFixa ? 'checked' : ''} /> Folga fixa</label></td><td data-label="Limite c/ extras">${plus(s.end, EXTRA_MAX)}</td></tr>`;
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
        return `<tr data-ei="${week().employees.indexOf(e)}"><td>${escape(e.name)}</td><td>${seletorTurnoDom(e)}</td>${hasPosts() ? `<td>${sundayStationText(e)}</td>` : ''}<td>${time(pl.st)}</td><td>${lunch}</td><td>${end}</td><td class="sun-rem"><button type="button" class="remove-btn" data-sun-rem="${week().employees.indexOf(e)}" title="Tirar ${escape(e.name)} deste domingo">Remover</button></td></tr>`;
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
        saiuDaSemana(e) ? '' : `<article class="operator-card" id="operator-${e.id}"><h3>Colaboradora ${e.id} <button type="button" class="remove-btn" data-remove="${i}">Excluir</button></h3><div class="operator-fields"><label>Nome<input data-employee="${i}" data-field="name" value="${escape(e.name)}" /></label><label>Turno<select data-employee="${i}" data-field="shift" ${e.fixo !== undefined ? 'disabled' : ''}>${optionsDe(e)}</select></label><label class="check-row fixo-row"><input type="checkbox" data-employee="${i}" data-field="fixo" ${e.fixo !== undefined ? 'checked' : ''} /> Turno fixo <small>${e.fixo !== undefined ? '(travado nas 4 semanas)' : '(sempre neste turno)'}</small></label>${hasPosts() ? `<label>Posto<select data-employee="${i}" data-field="station">${stations}</select></label>` : ''}${hasPdv() && e.station === 'caixa' ? `<label class="pdv-pick">PDV da semana<select data-employee="${i}" data-field="pdv">${pdv}</select></label>` : ''}<fieldset class="off-days"><legend>Dias de folga <small>(${week().model === '6x1' ? 'até ' : 'marcar '}${offLimit(e)}${e.sundayWork ? '' : ' + domingo'})</small></legend><div class="days-list">${e.sundayWork ? '' : `<label><input type="checkbox" checked disabled />domingo <small>${short(date('domingo')).slice(0, 5)}</small> (folga)</label>`}${DAYS.filter(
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
    return `<small class="cov-pdv" title="PDVs abertos nesta faixa">PDV ${ns.map(marca).join(' · ')}</small>`;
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
  const rows = bands.map(([label, start, end]) => ({
      label,
      start,
      end,
      det: DAYS.map((d) =>
        closedDay(d[0]) || (d[0] === 'domingo' && mins(start) >= sc())
          ? null
          : coverDetalhe(d, start, d[0] === 'domingo' && mins(end) > sc() ? fechaDom() : end, emps),
      ),
    })),
    _c = rows.forEach((r) => (r.counts = r.det.map((x) => (x ? x.n : null)))),
    all = rows.flatMap((r) => r.counts.filter(Number.isFinite)),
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
  const pdvTag = pdvsDaFaixaFn(emps);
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
            return `<td class="${cls(n)}">${n === null ? '—' : n}${nota}${pv}${modoAjuste && n !== null && d[0] !== 'domingo' ? ctlBtns(`data-oa="faixa" data-day="${d[0]}" data-ini="${r.start}" data-fim="${r.end}" data-post="${boardPosto}"`) : ''}</td>`;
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
  box.innerHTML = TRAFFIC.map(([label, start, end, min]) => {
    const days = DAYS.filter((d) => d[0] !== 'domingo' && !closedDay(d[0]) && cover(d, start, end) < min);
    return `<article class="alert-card ${days.length ? 'critical' : 'ok'}"><strong>${label} · ${start}–${end}</strong><span>${days.length ? 'Atenção: ' + days.map((d) => d[1]).join(', ') + '.' : 'Cobertura atende o mínimo de ' + min + '.'}</span><small>Mínimo planejado: ${min} operadoras.</small></article>`;
  }).join('');
}
function renderWarning() {
  const list = issues(),
    el = document.getElementById('scheduleWarning');
  el.hidden = !list.length;
  el.innerHTML = list.map((t, i) => '<div class="warn-line">• ' + escape(t) + fixBtn(list.fix && list.fix[i], t) + '</div>').join('');
}
/* guarda o estado do setor antes de uma ação grande: o botão Desfazer (topo da página) volta a ele */
function snapDesfazer() {
  const sel = state.selectedSector;
  state.undo = { ...(state.undo || {}), [sel]: { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) } };
}
function atualizaDesfazer() {
  const b = document.getElementById('undoTopBtn'),
    u = state.undo && state.undo[state.selectedSector];
  if (!b) return;
  b.disabled = !u;
  b.title = u ? 'Volta a última alteração grande deste setor (' + pad(new Date(u.at).getHours()) + ':' + pad(new Date(u.at).getMinutes()) + ')' : 'Nada para desfazer';
}
/* ===== botão "Corrigir": conserto automático dos erros que o app sabe resolver sozinho ===== */
const FIXES = {};
let fixSeq = 0;
function fixBtn(f, text) {
  if (!f) return '';
  const id = 'f' + ++fixSeq;
  FIXES[id] = { ...f, text };
  const dica = { pdvPlano: 'Refaz os PDVs da semana seguindo os PDVs marcados para cada turno', postoVazio: 'Muda a folga de uma delas para outro dia, sem deixar o posto vazio e sem passar do limite de dias seguidos', interjornada: 'Passa a pessoa para o turno do domingo que dá 11h de descanso; sem esse turno, troca o domingo com uma colega do mesmo posto (descanso de 11h, sem domingo seguido)', pdv: 'Passa para um PDV livre quem chegou por último (as outras operadoras não mudam)', restritas: 'Move quem tem restrição para o turno mais cedo', domingoHora: 'Ajusta o horário do domingo para o limite', folgas: 'Recalcula as folgas desta semana', almoco: 'Refaz os horários de almoço em cascata', fechamento: 'Antecipa a entrada para a jornada terminar no fechamento', domingo: 'Escala no domingo quem pode, até cada posto chegar ao mínimo', sequencia: 'Leva uma folga para dentro do limite de dias seguidos (Regras)', domingosCct: 'Troca o domingo com quem tem folga sobrando (mesmo posto primeiro), garantindo 2 domingos de folga para todos' }[String(f.k).split(':')[0]] || '';
  return ` <button type="button" class="fix-btn" data-fix="${id}" title="${escape(dica)}">Corrigir</button>`;
}
/* art. 67: no máximo 6 dias seguidos de trabalho. Para quem passa disso (inclusive na virada de uma semana para a outra),
   move uma folga da mesma semana para um dia dentro dos 6 primeiros da sequência (ex.: segunda ou terça depois do domingo trabalhado). */
function corrigirSequencia(i, minWeek = 0) {
  const weeks = sector().weeks,
    keep = state.selectedWeek,
    ord = (k) => DAYS.findIndex((d) => d[0] === k);
  const seq = () => {
    const s = [];
    weeks.forEach((w, wi) => DAYS.forEach((d) => s.push(!!(w.employees[i] && worksOn(w.employees[i], d[0], wi)))));
    return s;
  };
  let mexeu = 0;
  /* build 264: o limite é o do modelo da semana (5x2: 5 ou 6 da aba Regras; 6x1: 7) */
  const pre = diasAntesDoCiclo(i),
    limDi = (di) => maxSeguidos(Math.max(0, Math.min(weeks.length - 1, Math.floor(di / 7))));
  for (let guard = 0; guard < 12; guard++) {
    const s = seq();
    let run = pre,
      ini = -pre,
      lim = 0;
    for (let di = 0; di < s.length; di++) {
      if (s[di]) {
        if (!run) ini = di;
        run++;
        if (run > limiteSequencia(ini, di, weeks.length)) {
          lim = limiteSequencia(ini, di, weeks.length);
          break;
        }
      } else run = 0;
    }
    if (!lim) break;
    let feito = false;
    for (let t = ini + lim; t > ini && t >= 0 && !feito; t--) {
      const wi = Math.floor(t / 7),
        w = weeks[wi],
        e = w && w.employees[i],
        dk = DAYS[t % 7][0];
      if (!e || wi < minWeek || dk === 'domingo' || diaFeriado(dk, wi) || ausente(e, dk, wi) || w.realizada || w.travada) continue;
      state.selectedWeek = wi;
      const mov = e.offDays.filter((k) => ord(k) > t % 7 && !travada(e, k)).sort((x, y) => ord(y) - ord(x))[0];
      if (!mov) continue;
      e.offDays = e.offDays.filter((k) => k !== mov).concat(dk).sort((x, y) => ord(x) - ord(y));
      feito = true;
      mexeu++;
    }
    if (!feito) {
      /* sem folga mais adiante para puxar: tenta mudar de dia qualquer folga (não fixa) de uma semana da sequência,
         escolhendo a troca que mais diminui os dias seguidos além do limite */
      const excesso = () => {
        const s = seq();
        let r = pre,
          tot = 0;
        s.forEach((v, di) => {
          if (v) r++;
          else {
            tot += Math.max(0, r - limDi(di - 1));
            r = 0;
          }
        });
        return tot + Math.max(0, r - limDi(s.length - 1));
      };
      const ex0 = excesso();
      let melhor = null;
      const wis = [...new Set([Math.max(0, Math.floor(ini / 7)), Math.min(weeks.length - 1, Math.floor((ini + run) / 7))])];
      wis.forEach((wi) => {
        const w = weeks[wi],
          e = w && w.employees[i];
        if (!e || wi < minWeek || w.realizada || w.travada) return;
        state.selectedWeek = wi;
        e.offDays
          .filter((k) => !travada(e, k))
          .forEach((o) =>
            DAYS.forEach((d) => {
              const dk = d[0];
              if (dk === 'domingo' || e.offDays.includes(dk) || diaFeriado(dk, wi) || ausente(e, dk, wi)) return;
              const antes = e.offDays;
              e.offDays = antes.filter((k) => k !== o).concat(dk);
              const ex = excesso();
              e.offDays = antes;
              const dist = Math.abs(ord(dk) - ord(o));
              if (ex < ex0 && (!melhor || ex < melhor.ex || (ex === melhor.ex && dist < melhor.dist))) melhor = { ex, wi, o, dk, dist };
            }),
          );
      });
      if (!melhor) break;
      const e = weeks[melhor.wi].employees[i];
      e.offDays = e.offDays.filter((k) => k !== melhor.o).concat(melhor.dk).sort((x, y) => ord(x) - ord(y));
      mexeu++;
    }
  }
  state.selectedWeek = keep;
  return mexeu;
}
function corrigirSequencias(minWeek = 0) {
  const n = Math.min(...sector().weeks.map((w) => w.employees.length));
  let t = 0;
  for (let i = 0; i < n; i++) t += corrigirSequencia(i, minWeek);
  return t;
}
function aplicaCorrecao(id) {
  const f = FIXES[id];
  if (!f) return;
  const sel = state.selectedSector,
    w = sector().weeks[f.wi];
  if (!w) return;
  state.undo = {
    ...(state.undo || {}),
    [sel]: { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) },
  };
  normalizeWeek(w);
  if (String(f.k).startsWith('sequencia:')) {
    const n = corrigirSequencia(+f.k.split(':')[1]);
    render();
    const resta = compliance().some((x) => x.text === f.text);
    if (!n || resta) toast('Não consegui corrigir sozinho: ' + f.text + ' Mude uma folga à mão para um dia logo depois do domingo trabalhado (ou use Desfazer).');
    else toast('Corrigido: a folga foi para um dia dentro do limite de dias seguidos. Se não gostou, use Desfazer.', true);
    return;
  }
  if (f.k === 'domingosCct') {
    const c = corrigirDomingos(0);
    /* trocar domingo muda as folgas da semana: confere de novo os dias seguidos */
    corrigirSequencias(0);
    render();
    if (c.restam.length) toast('Corrigi o que deu' + (c.trocas ? ' (' + c.trocas + ' troca' + (c.trocas === 1 ? '' : 's') + ')' : '') + ', mas não consegui garantir 2 domingos de folga para ' + c.restam.join(', ') + ': o mínimo de domingo está alto para a equipe, ou as trocas batem em folga fixa, férias ou posto. Ajuste à mão (ou use Desfazer).');
    else toast('Corrigido: ' + c.trocas + ' domingo' + (c.trocas === 1 ? '' : 's') + ' revezado' + (c.trocas === 1 ? '' : 's') + ' e folgas recalculadas. Se não gostou, use Desfazer.', true);
    return;
  }
  if (f.k === 'pdvPlano') {
    /* build 253: só mexe em quem está fora dos PDVs do turno (as outras continuam no PDV delas) */
    if (hasPdv()) assignPdvs(w, f.wi);
    render();
    return;
  }
  if (f.k === 'folgas') {
    const keep = state.selectedWeek;
    state.selectedWeek = f.wi;
    balanceOffs(w, false);
    state.selectedWeek = keep;
  }
  else if (f.k === 'almoco') autoLunch(w, f.wi, 0);
  else if (f.k === 'postoVazio' || f.k === 'interjornada') {
    const keep = state.selectedWeek;
    state.selectedWeek = f.wi;
    const ok = f.k === 'postoVazio' ? corrigePostoVazio(f.wi, f.posto, f.dia) : corrigeInterjornada(f.wi, f.i);
    state.selectedWeek = keep;
    if (!ok) toast(f.k === 'postoVazio' ? 'Não achei outro dia de folga sem deixar o posto vazio ou passar do limite de dias seguidos: ajuste à mão.' : 'Não achei colega do mesmo posto que possa trocar esse domingo: ajuste o horário de sábado ou do domingo.');
  } else if (f.k === 'pdv') {
    const keep = state.selectedWeek;
    state.selectedWeek = f.wi;
    corrigePdvRepetido(w, f.wi);
    state.selectedWeek = keep;
  }
  else if (f.k === 'domingo') {
    /* escala no domingo quem pode (ninguém repete domingo) até cada posto chegar ao mínimo */
    const keep = state.selectedWeek;
    state.selectedWeek = f.wi;
    sundayPosts().forEach((p) => {
      let c = w.employees.filter((e) => e.station === p && e.sundayWork).length;
      const mn = sundayPostMin(p);
      w.employees.forEach((e, i) => {
        if (c < mn && e.station === p && !e.sundayWork && !sundayEligible(i)) {
          e.sundayWork = true;
          c++;
        }
      });
    });
    balanceOffs(w, true);
    state.selectedWeek = keep;
  }
  else if (f.k === 'restritas') {
    /* estudante/mãe com restrição vai para o turno mais cedo (a CCT protege contra escala após 18h) */
    w.employees.forEach((e) => {
      if (e.restricted && e.fixo === undefined && mins(w.shifts[e.shift].start) + workDuration(w.model, f.wi) + 120 > 1080) e.shift = 0;
    });
  } else if (f.k === 'domingoHora') {
    const pl = sundayPlan(w),
      fim = mins(fechaDom());
    if (pl.len > 0 && pl.en > fim && (!pl.brk || pl.work <= 600)) w.sunday.end = time(fim);
    else w.sunday = normSunday(null, w.model, f.wi);
  } else if (f.k === 'fechamento') {
    fitShifts(w, f.wi);
    if (gapOf(w)) autoLunch(w, f.wi, 0);
  }
  render();
  const resta = compliance().some((x) => x.text === f.text) || issues().includes(f.text);
  if (resta)
    toast('Não consegui corrigir esse sozinho: ' + f.text + ' Ajuste à mão (ou use Desfazer para voltar).');
  else toast('Corrigido (Semana ' + (f.wi + 1) + '). Se não gostou, use Desfazer.', true);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-fix]');
  if (b) confirmaAntes('Corrigir este erro?\n\nA correção pode mexer nas folgas ou no domingo de outras pessoas da semana.', () => aplicaCorrecao(b.dataset.fix));
});

/* ===== Caixinha de erros ao lado de "Baixar para imprimir": vermelha com a quantidade de erros, verde quando está tudo certo ===== */
function errosPorSemana() {
  const keep = state.selectedWeek,
    out = [];
  try {
    for (let wi = 0; wi < 4; wi++) {
      state.selectedWeek = wi;
      const l = issues();
      out.push(l.map((t, i) => ({ t, fix: l.fix && l.fix[i] })));
    }
  } finally {
    state.selectedWeek = keep;
  }
  return out;
}
/* o mesmo erro (ex.: "só tem 1 domingo de folga nas 4 semanas") aparece em várias semanas: no painel e no total conta uma vez só */
function errosUnicos(ps) {
  const visto = new Set();
  return ps.map((l) => l.filter((x) => (visto.has(x.t) ? false : (visto.add(x.t), true))));
}
let errPainelAberto = false;
function renderErrChip() {
  const bar = document.querySelector('.top-actions'),
    pb = document.getElementById('printFileButton');
  if (!bar || !pb) return;
  let chip = document.getElementById('errChip');
  if (!chip) {
    chip = document.createElement('button');
    chip.type = 'button';
    chip.id = 'errChip';
    chip.className = 'err-chip';
    pb.parentNode.insertBefore(chip, pb);
  }
  const ps0 = errosPorSemana(),
    wi = state.selectedWeek,
    aqui = ps0[wi].length,
    doAqui = new Set(ps0[wi].map((x) => x.t)),
    ps = errosUnicos(ps0),
    outras = new Set(ps0.flatMap((l, k) => (k === wi ? [] : l.map((x) => x.t))).filter((t) => !doAqui.has(t))).size;
  chip.classList.toggle('ok', !aqui);
  chip.classList.toggle('bad', !!aqui);
  chip.innerHTML = aqui
    ? `<span class="ec-dot">!</span><b>${aqui} erro${aqui === 1 ? '' : 's'}</b><small>Semana ${wi + 1}${outras ? ' · +' + outras + ' nas outras' : ''}</small>`
    : `<span class="ec-dot">✓</span><b>Escala sem erros</b><small>Semana ${wi + 1}${outras ? ' · ' + outras + ' erro' + (outras === 1 ? '' : 's') + ' nas outras' : ''}</small>`;
  chip.title = aqui ? 'Clique para ver os erros e corrigir (enquanto houver erro, a semana não imprime)' : 'Tudo certo nesta semana' + (outras ? ' (clique para ver as outras semanas)' : '');
  let pn = document.getElementById('errPanel');
  if (!pn) {
    pn = document.createElement('div');
    pn.id = 'errPanel';
    pn.setAttribute('role', 'dialog');
    pn.setAttribute('aria-label', 'Erros da escala');
    document.body.appendChild(pn);
  }
  pn.hidden = !errPainelAberto;
  if (!errPainelAberto) return;
  const total = ps.reduce((t, l) => t + l.length, 0),
    corrigiveis = ps.reduce((t, l) => t + l.filter((x) => x.fix).length, 0);
  pn.innerHTML =
    `<div class="ep-head"><b>${total ? total + ' erro' + (total === 1 ? '' : 's') + ' nas 4 semanas' : 'Escala sem erros nas 4 semanas'}</b><button type="button" class="ep-x" data-errfecha aria-label="Fechar">×</button></div>` +
    (total
      ? ps
          .map((l, k) =>
            l.length
              ? `<div class="ep-sem${k === wi ? ' atual' : ''}"><div class="ep-semt">Semana ${k + 1} <small>${range(k)}</small>${k === wi ? '' : ` <button type="button" class="ep-ir" data-errsem="${k}">abrir</button>`}</div>` +
                l.map((x) => `<div class="ep-item">${escape(x.t)}${fixBtn(x.fix && { ...x.fix, wi: k }, x.t) /* leva junto quem/qual posto (i, posto, dia) */}</div>`).join('') +
                '</div>'
              : '',
          )
          .join('')
      : '<p class="ep-ok">Tudo certo: pode imprimir.</p>') +
    (corrigiveis ? `<div class="ep-foot"><button type="button" class="button" data-errtodos>Corrigir todos</button><small>Dá para voltar com Desfazer.</small></div>` : '');
}
/* corrige tudo o que tem botão Corrigir, nas 4 semanas, em rodadas (uma correção pode resolver ou criar outra) */
function corrigirTodos() {
  const sel = state.selectedSector,
    antes = issuesTotal();
  const snap = { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) };
  corrigeTudo();
  state.undo = { ...(state.undo || {}), [sel]: snap };
  render();
  atualizaDesfazer();
  const depois = issuesTotal();
  if (!depois) toast('Pronto: todos os erros foram corrigidos (' + antes + '). Se não gostou, use Desfazer.', true);
  else toast('Corrigi ' + Math.max(0, antes - depois) + ' de ' + antes + '. Sobraram ' + depois + ' que precisam de ajuste à mão (veja a lista).');
}
/* aplica, em rodadas, todas as correções automáticas (sem toast nem desfazer); usado pelo Corrigir todos, pelo Gerar e pela importação do ponto */
function corrigeTudo() {
  /* cada correção guarda um "desfazer" próprio: aqui vale o de antes (o do Gerar, da importação ou do Corrigir todos) */
  const sel = state.selectedSector,
    undoAntes = state.undo && state.undo[sel];
  toastMudo = true;
  try {
    for (let rodada = 0; rodada < 5; rodada++) {
      const ps = errosPorSemana(),
        feitos = new Set(),
        prio = (k) => (k === 'domingo' ? 0 : k === 'domingosCct' ? 1 : k === 'folgas' ? 2 : String(k).startsWith('sequencia:') ? 9 : 5);
      let algum = false;
      ps
        .flatMap((l, k) => l.map((x) => ({ ...x, k })))
        /* semana que veio do ponto não é mexida: o que aconteceu, aconteceu */
        /* semana travada (cadeado) não recebe nenhuma correção */
        .filter((x) => x.fix && !sector().weeks[x.k].travada && !(sector().weeks[x.k].realizada && (x.fix.k === 'folgas' || x.fix.k === 'domingo' || x.fix.k === 'restritas' || x.fix.k === 'postoVazio' || x.fix.k === 'interjornada')))
        .sort((x, y) => prio(x.fix.k) - prio(y.fix.k) || x.k - y.k)
        .forEach((x) => {
          const k = x.k;
          {
          if (!x.fix) return;
          const chave = x.fix.k + '@' + (String(x.fix.k).startsWith('sequencia:') || x.fix.k === 'domingosCct' ? '' : k);
          if (feitos.has(chave)) return;
          feitos.add(chave);
          const id = 'todos' + rodada + '_' + k + '_' + feitos.size;
          FIXES[id] = { ...x.fix, k: x.fix.k, wi: k, text: x.t }; /* leva junto quem/qual posto (i, posto, dia): sem isso a troca de domingo do descanso e o posto vazio não eram corrigidos aqui */
          aplicaCorrecao(id);
          algum = true;
          }
        });
      if (!algum) break;
    }
  } finally {
    toastMudo = false;
    state.undo = { ...(state.undo || {}) };
    if (undoAntes) state.undo[sel] = undoAntes;
    else delete state.undo[sel];
  }
}
/* os erros que sobraram depois das correções automáticas, sem repetir (ex.: posto com 1 pessoa só não tem como folgar 2 domingos) */
function errosQueSobraram() {
  const ws = sector().weeks;
  return [...new Set(errosUnicos(errosPorSemana()).flatMap((l, k) => l.map((x) => 'Semana ' + (k + 1) + (ws[k] && ws[k].realizada ? ' (já aconteceu, veio do ponto)' : '') + ': ' + x.t.replace(/^Semana \d+: /, ''))))];
}
function issuesTotal() {
  return errosUnicos(errosPorSemana()).reduce((t, l) => t + l.length, 0);
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('#errChip,[data-errfecha],[data-errtodos],[data-errsem],#errPanel');
  if (!t) {
    if (errPainelAberto) {
      errPainelAberto = false;
      renderErrChip();
    }
    return;
  }
  if (t.id === 'errChip') {
    errPainelAberto = !errPainelAberto;
    renderErrChip();
  } else if (t.dataset.errfecha !== undefined) {
    errPainelAberto = false;
    renderErrChip();
  } else if (t.dataset.errtodos !== undefined) confirmaAntes('Corrigir todos os erros?\n\nAs correções podem mexer nas folgas, domingos e turnos de várias pessoas.', corrigirTodos);
  else if (t.dataset.errsem !== undefined) {
    state.selectedWeek = +t.dataset.errsem;
    render();
  }
});
function setActive(n) {
  if (week().travada) {
    alertaTravada([state.selectedWeek + 1], 'mudar a quantidade de colaboradoras');
    return render();
  }
  if (cadTravado()) {
    avisaCadTravado();
    return render();
  }
  week().activeCount = Math.min(50, Math.max(1, +n || 1));
  render();
}
function setPdv(n) {
  week().pdvCount = Math.min(30, Math.max(1, +n || 1));
  render();
}
function setModel(m) {
  snapDesfazer();
  const w = week(),
    wi = state.selectedWeek,
    antes = w.model,
    durAntes = workDuration(antes, wi),
    /* turnos que terminam justo no fechamento continuam terminando nele no outro modelo (a entrada sobe ou desce) */
    ancorado = w.shifts.map((s) => Math.abs(mins(s.start) + durAntes + 120 - closeMin()) <= 1);
  w.model = m;
  w.employees.forEach((e) => (e.offDays = e.offDays.slice(0, offLimit(e))));
  const mudou = [];
  if (antes !== m)
    w.shifts.forEach((s, k) => {
      if (!ancorado[k]) return;
      const novo = closeMin() - (workDuration(m, wi) + 120),
        d = novo - mins(s.start);
      if (d) {
        s.start = time(novo);
        s.lunchStart = plus(s.lunchStart, d);
        mudou.push(s.name);
      }
    });
  w.shifts.forEach((s) => sync(s, m, wi, w));
  /* o que ainda passar do fechamento é antecipado (continua editável) */
  fitShifts(w, wi).forEach((nm) => !mudou.includes(nm) && mudou.push(nm));
  sortShifts(w);
  autoLunch(w, wi, 0);
  render();
  if (antes !== m && mudou.length)
    toast(
      'Entrada ajustada em ' + mudou.join(', ') + ' para a jornada do ' + m + ' (' + hm(workDuration(m, wi)) + ' + 2h de almoço) terminar no fechamento, ' + fechaSem() + '. Você pode alterar.',
      true,
    );
}
function setShiftCount(n) {
  snapDesfazer();
  const w = week(),
    count = +n,
    items = w.shifts.slice(0, count);
  const antes = items.length;
  while (items.length < count) items.push(shift(items.length, w.model));
  /* turnos novos: os que já existem NÃO mudam. O 1º novo fecha a loja (entrada mais tarde permitida, se ninguém entra
     nesse horário); os outros vão no meio do maior intervalo entre as entradas que já existem. Saída sempre = entrada + jornada + 2h. */
  if (count > antes) {
    const wi = state.selectedWeek,
      mx = maxStart(w.model, wi),
      work = workDuration(w.model, wi),
      pts = items.slice(0, antes).map((x) => mins(x.start));
    for (let k = antes; k < count; k++) {
      let st;
      if (!pts.length) st = mins(items[k].start);
      else if (!pts.some((p) => Math.abs(p - mx) <= 5) && Math.max(...pts) < mx) st = mx;
      else {
        const ord = [...new Set(pts)].sort((a, b) => a - b);
        if (ord[ord.length - 1] < mx) ord.push(mx);
        let best = -1,
          gi = 0;
        for (let g = 0; g + 1 < ord.length; g++) if (ord[g + 1] - ord[g] > best) (best = ord[g + 1] - ord[g]), (gi = g);
        st = best > 10 ? Math.round((ord[gi] + best / 2) / 5) * 5 : Math.min(mx, ord[ord.length - 1]);
      }
      st = Math.min(mx, st);
      pts.push(st);
      const it = items[k],
        [lo, hi] = lunchWin(st, w.model, wi);
      it.start = time(st);
      it.lunchStart = time(Math.min(hi, Math.max(lo, Math.round((st + 240) / 30) * 30)));
      it.lunchEnd = plus(it.lunchStart, 120);
      it.end = time(st + work + 120);
    }
  }
  w.shifts = items;
  w.rotation.counts = distribute(w.activeCount, count);
  /* almoços em cascata: com 2 turnos o 2º almoça quando o 1º volta; com 3 ou mais, 1h de diferença */
  fitShifts(w, state.selectedWeek);
  sortShifts(w);
  autoLunch(w, state.selectedWeek, 0);
  render();
}
function setSort(f) {
  soltaOrdem();
  if (week().sortField === f) week().sortDirection = week().sortDirection === 'asc' ? 'desc' : 'asc';
  else {
    week().sortField = f;
    week().sortDirection = 'asc';
  }
  render();
}
function fittedCounts(counts, total, slots) {
  const sourceTotal = counts.reduce((a, b) => a + b, 0) || slots,
    raw = Array.from({ length: slots }, (_, i) => ((counts[i] || 0) * total) / sourceTotal),
    base = raw.map(Math.floor),
    remainders = raw.map((v, i) => ({ i, v: v - Math.floor(v) })).sort((a, b) => b.v - a.v),
    remaining = total - base.reduce((a, b) => a + b, 0);
  remainders.slice(0, remaining).forEach((x) => base[x.i]++);
  return base;
}
function shiftForSlot(counts, slot) {
  let sum = 0;
  for (let i = 0; i < counts.length; i++) {
    sum += counts[i];
    if (slot < sum) return i;
  }
  return counts.length - 1;
}
/* período do rodízio de turnos: a cada semana, a cada 2 semanas (quinzenal) ou a cada ciclo de 4 semanas (mensal) */
/* nenhum: sem rodízio — cada pessoa fica sempre no mesmo turno (inclusive ao avançar o ciclo) */
const RODIZIO = { semanal: 1, quinzenal: 2, mensal: 4, nenhum: Infinity };
const rodizioPeriodo = () => (RODIZIO[sector().rodizio] ? sector().rodizio : 'semanal');
const passoRod = (wi) => Math.floor(wi / RODIZIO[rodizioPeriodo()]);
function periodoPanel() {
  const p = rodizioPeriodo();
  return `<div class="setting-block rodizio-periodo"><label for="rodizioPeriodo">Modelo do rodízio de turnos</label><select id="rodizioPeriodo">${[['semanal', 'Semanal: troca de turno toda semana'], ['quinzenal', 'Quinzenal: troca a cada 2 semanas'], ['mensal', 'Mensal: troca a cada ciclo de 4 semanas'], ['nenhum', 'Sem rodízio: cada pessoa fica sempre no mesmo turno']].map(([v, n]) => `<option value="${v}" ${p === v ? 'selected' : ''}>${n}</option>`).join('')}</select><p class="helper">Vale para este setor. ${p === 'semanal' ? 'Cada semana a equipe passa para outro turno.' : p === 'quinzenal' ? 'As semanas 1-2 têm os mesmos turnos e as semanas 3-4 trocam. Ao avançar o ciclo, os turnos giram de novo.' : p === 'mensal' ? 'As 4 semanas têm os mesmos turnos; a troca acontece ao avançar para o próximo ciclo.' : 'Ninguém troca de turno: cada pessoa fica no turno da Semana 1 em todas as semanas e nos próximos ciclos. Para mudar alguém, troque o turno na tabela.'} Depois de mudar, clique em "Gerar" (aba Gerar) para refazer as 4 semanas.</p></div>`;
}
function applyRotation() {
  /* turnos por posto: o rodízio geral misturaria os postos; quem gira é o "Rodízio de turnos dos postos" */
  if (porPosto()) return toast('Com "Turnos por posto" ligado, o rodízio é feito por posto: use "Aplicar rodízio nas 4 semanas" no quadro "Rodízio de turnos dos postos".', 'aviso');
  const source = week(),
    sum = source.rotation.counts.reduce((a, b) => a + b, 0);
  if (sum !== source.activeCount) {
    source.rotation.message = `A soma dos turnos deve ser ${source.activeCount}; ajuste antes de aplicar.`;
    render();
    return;
  }
  source.rotation.message = 'Rodízio aplicado nas quatro semanas deste setor.';
  sector().weeks.forEach((target, targetIndex) => {
    normalizeWeek(target);
    const counts = fittedCounts(source.rotation.counts, target.activeCount, target.shifts.length),
      offset =
        ((((passoRod(targetIndex) - passoRod(state.selectedWeek)) * counts[0]) % target.activeCount) + target.activeCount) %
        target.activeCount;
    target.rotation = {
      enabled: true,
      counts,
      message: targetIndex === state.selectedWeek ? source.rotation.message : '',
    };
    /* quem está de férias/atestado a semana inteira fica fora do rodízio de turnos dessa semana */
    const pres = target.employees.filter((e) => !foraSemana(e, targetIndex) && e.fixo === undefined),
      fx = target.shifts.map((_, k) => target.employees.filter((e) => e.fixo === k && !foraSemana(e, targetIndex)).length);
    if (pres.length === target.employees.length)
      target.employees.forEach(
        (e, index) => (e.shift = shiftForSlot(counts, (index - offset + target.activeCount) % target.activeCount)),
      );
    else if (pres.length) {
      const n = pres.length,
        cP = fittedCounts(
          source.rotation.counts.map((c, k) => Math.max(0, c - (fx[k] || 0))),
          n,
          target.shifts.length,
        ),
        off = ((((passoRod(targetIndex) - passoRod(state.selectedWeek)) * cP[0]) % n) + n) % n;
      pres.forEach((e, index) => (e.shift = shiftForSlot(cP, (index - off + n) % n)));
    }
    sortShifts(target);
  });
  render();
}
/* build 260: os mesmos dois botões em toda configuração que é de cada semana */
/* ===== build 260: aviso quando a semana aberta está diferente das outras (turnos, domingo, equipe, regras dos postos) ===== */
function assinaturaSemana(w) {
  const pk = postKeys(),
    sh = (w.shifts || []).map((x) => [x.name, x.start, x.end, x.lunchStart, x.lunchEnd, x.posto || ''].join('|')).join(';'),
    dv = betaDomTurnos(sector(), w),
    dom = dv ? 'v:' + (turnosDomingo(w) || []).map((t) => [t.nome, t.ini, t.fim].join('|')).join(';') : 'u:' + [(w.sunday || {}).start, (w.sunday || {}).end, (w.sunday || {}).mode].join('|');
  return {
    equipe: [w.activeCount, w.model, hasPdv() ? w.pdvCount : ''].join('|'),
    turnos: sh,
    domingo: dom,
    postos: pk.map((k) => [k, sundayPostMin(k, w), podeVazio(k, w) ? 1 : 0, diasEvitar(k, w).join(',')].join('|')).join(';'),
    rodizio: pk.map((k) => k + ':' + JSON.stringify(postShiftsCustom(k, w) || 'auto')).join(';'),
  };
}
const DIF_NOMES = { equipe: 'quantidade, modelo ou PDVs', turnos: 'turnos', domingo: 'domingo', postos: 'regras dos postos', rodizio: 'rodízio dos postos' },
  DIF_KIND = { equipe: 'cfgEquipe', turnos: 'shifts', domingo: 'shifts', postos: 'postos', rodizio: 'rodizioPostos' };
function diferencasSemana(wi = state.selectedWeek) {
  const ws = sector().weeks,
    a = assinaturaSemana(ws[wi]),
    out = [];
  ws.forEach((w, k) => {
    if (k === wi || w.travada || w.realizada) return;
    const b = assinaturaSemana(w),
      campos = Object.keys(a).filter((c) => a[c] !== b[c]);
    if (campos.length) out.push({ k, campos });
  });
  return out;
}
function renderDifSemana() {
  const el = document.getElementById('difSemana');
  if (!el) return;
  const d = diferencasSemana(),
    wi = state.selectedWeek;
  let ign = {};
  try {
    ign = JSON.parse(localStorage.getItem('bd_dif_ign') || '{}');
  } catch (_) {}
  const chave = state.selectedSector + ':' + wi + ':' + d.map((x) => x.k + '-' + x.campos.join('.')).join('_');
  if (!d.length || ign[chave]) {
    el.hidden = true;
    el.innerHTML = '';
    return;
  }
  el.hidden = false;
  el.innerHTML = `<p><b>A Semana ${wi + 1} está diferente</b> de: ${d.map((x) => `Semana ${x.k + 1} (${x.campos.map((c) => DIF_NOMES[c]).join(', ')})`).join(' · ')}.</p><p class="helper">Pode ser de propósito (ex.: semana de Natal). Se não for, iguale as outras a esta.</p><div class="dif-acoes"><button type="button" class="button secondary" data-dif-igualar>Igualar as outras semanas a esta</button><button type="button" class="button outline" data-dif-ok data-chave="${escape(chave)}">Está certo assim</button></div>`;
}
document.addEventListener('click', async (ev) => {
  const t = ev.target.closest && ev.target.closest('[data-dif-igualar],[data-dif-ok]');
  if (!t) return;
  if (t.dataset.difOk !== undefined) {
    let ign = {};
    try {
      ign = JSON.parse(localStorage.getItem('bd_dif_ign') || '{}');
      ign[t.dataset.chave] = 1;
      localStorage.setItem('bd_dif_ign', JSON.stringify(ign));
    } catch (_) {}
    renderDifSemana();
    return;
  }
  const d = diferencasSemana(),
    kinds = [...new Set(d.flatMap((x) => x.campos.map((c) => DIF_KIND[c])))];
  if (!kinds.length) return;
  const nomes = [...new Set(d.flatMap((x) => x.campos.map((c) => DIF_NOMES[c])))].join(', ');
  if (!(await askConfirm('Copiar da Semana ' + (state.selectedWeek + 1) + ' para as outras semanas: ' + nomes + '?\n\nFolgas, domingos de cada pessoa e semanas com cadeado não mudam. Dá para desfazer.', 'Igualar')))
    return toast('Nada foi alterado.', true);
  for (const k of kinds) await replicate(k, 'todas');
  if (kinds.includes('rodizioPostos')) {
    applyPostPlan(true);
    render();
  }
  toast('Outras semanas igualadas à Semana ' + (state.selectedWeek + 1) + ': ' + nomes + '.', true);
});
function repPar(kind, oque) {
  const ult = state.selectedWeek >= sector().weeks.length - 1;
  return `<div class="rep-par" role="group" aria-label="Levar ${escape(oque)} para outras semanas"><span class="rep-rot">${escape(oque)}:</span><button type="button" class="button outline" data-replicate="${kind}" data-alvo="todas" title="Copia da Semana ${state.selectedWeek + 1} para as outras semanas (semanas com cadeado não mudam)">⇉ Em todas as semanas</button><button type="button" class="button outline" data-replicate="${kind}" data-alvo="prox" ${ult ? 'disabled' : ''} title="Copia da Semana ${state.selectedWeek + 1} só para as semanas depois dela">↪ Nesta e nas próximas</button></div>`;
}
/* build 260: alvo = 'todas' (as outras 3 semanas) ou 'prox' (só as semanas depois desta) */
async function replicate(kind, alvo = 'todas') {
  const origem = state.selectedWeek,
    soSeguintes = kind === 'all' || alvo === 'prox'; /* preenchimento completo: só as semanas depois desta */
  if (soSeguintes) {
    const dest = sector().weeks.map((_, i) => i).filter((i) => i > origem);
    if (!dest.length) return toast('Esta é a última semana do ciclo: não há semanas depois dela para receber a cópia.', true);
  }
  if (kind === 'all') {
    const dest = sector().weeks.map((_, i) => i).filter((i) => i > origem);
    const nm = dest.map((i) => i + 1).join(', ');
    if (!(await askConfirm('Copiar o preenchimento completo da Semana ' + (origem + 1) + ' para a(s) semana(s) ' + nm + '?\n\nO que está nelas será substituído. As semanas anteriores não mudam. Dá para voltar com o botão Desfazer.')))
      return toast('Nada foi alterado.', true);
  }
  snapDesfazer();
  const source = clone(week());
  sector().weeks.forEach((target, index) => {
    if (index === state.selectedWeek) return;
    if (soSeguintes && index < origem) return;
    if (target.travada) return; /* semana travada (cadeado) não recebe cópia */
    normalizeWeek(target);
    if (kind === 'all') {
      sector().weeks[index] = clone(source);
      /* a cópia é escala planejada: não leva a marca de "veio do ponto" nem o plano antigo da semana de origem
         (senão, ao reaplicar o ponto, as semanas copiadas voltavam para o plano antigo e ficavam travadas) */
      delete sector().weeks[index].realizada;
      delete sector().weeks[index].travada;
      delete sector().weeks[index].planoAntes;
      delete sector().weeks[index].realizadaLiberada;
      delete sector().weeks[index].pdvDia; /* PDV trocado à mão num dia é só daquela semana */
      normalizeWeek(sector().weeks[index]);
      sortShifts(sector().weeks[index]);
      fixSundays(sector().weeks[index], source, index);
      return;
    }
    if (kind === 'team') {
      target.activeCount = source.activeCount;
      target.model = source.model;
      target.employees = clone(source.employees);
      target.shifts.forEach((s) => sync(s, target.model, undefined, target));
      fixSundays(target, source, index);
    }
    if (kind === 'shifts') {
      target.shifts = clone(source.shifts);
      target.sunday = clone(source.sunday);
      /* build 259: leva junto "Domingo com vários turnos" e os turnos do domingo (quem fica em cada turno continua de cada domingo) */
      const dv = betaDomTurnos(sector(), source);
      target.domVarios = dv;
      if (dv && Array.isArray(source.domTurnos) && source.domTurnos.length) {
        target.domTurnos = clone(source.domTurnos);
        if (source.domModo) target.domModo = source.domModo;
        else delete target.domModo;
        delete target.domTurnoSel;
      }
    }
    if (kind === 'rotation') {
      target.rotation = clone(source.rotation);
    }
    if (kind === 'pdvs' && hasPdv()) target.pdvCount = source.pdvCount;
    /* build 260: regras dos postos da semana (mínimo no domingo, pode ficar sem ninguém, evitar folga em) */
    if (kind === 'postos') {
      if (source.sundayPostMin) target.sundayPostMin = clone(source.sundayPostMin);
      else delete target.sundayPostMin;
      if (source.regrasPosto) target.regrasPosto = clone(source.regrasPosto);
      else delete target.regrasPosto;
    }
    /* build 265: números do rodízio dos postos (o rodízio é refeito depois da cópia) */
    if (kind === 'rodizioPostos') {
      if (source.postShifts) target.postShifts = clone(source.postShifts);
      else delete target.postShifts;
    }
    /* build 260: quantidade de colaboradoras, modelo de escala e PDVs disponíveis (sem copiar folgas nem pessoas) */
    if (kind === 'cfgEquipe') {
      if (target.model !== source.model) {
        const keep = state.selectedWeek;
        state.selectedWeek = index;
        setModel(source.model);
        state.selectedWeek = keep;
      }
      target.activeCount = source.activeCount;
      if (source.pdvCount) target.pdvCount = source.pdvCount;
    }
    normalizeWeek(target);
    sortShifts(target);
  });
  if (hasPdv()) sector().weeks.forEach((ww, k) => corrigePdvRepetido(ww, k));
  ajustaTurnosDomDescanso(origem + 1);
  render();
}
/* Folgas equilibradas: escolhe os dias de folga de cada colaboradora para que cada turno (cedo, meio, tarde) fique com
   a quantidade de pessoas o mais parecida possível em todos os dias, sem sábado sempre que der, sem repetir o dia de folga
   de Recepção/Fiscal e sem passar de 6 dias seguidos de trabalho entre uma semana e outra (art. 67 da CLT). */
/* movimento esperado de atendimento por dia da semana (editável na aba Gerar): quanto maior o movimento, menos folgas naquele dia */
const MOVE_NOTE =
  ' As folgas seguem o movimento esperado de cada dia (aba Gerar): mais folgas nos dias fracos e menos nos de pico, sempre com ao menos metade de cada turno e alguém em cada posto.';
const MOV_LEVELS = [
  ['baixo', 'Baixo', 4],
  ['medio', 'Médio', 3],
  ['alto', 'Alto', 2],
  ['muito', 'Muito alto', 1],
];
const MOV_DEFAULT = {
  segunda: 'baixo',
  terça: 'baixo',
  quarta: 'medio',
  quinta: 'medio',
  sexta: 'alto',
  sábado: 'muito',
  domingo: 'alto',
};
function movement() {
  const s = sector(),
    m = s.movement || {},
    out = {};
  Object.keys(MOV_DEFAULT).forEach((k) => {
    out[k] = MOV_LEVELS.some((l) => l[0] === m[k]) ? m[k] : MOV_DEFAULT[k];
  });
  return out;
}
const movLabel = (k) => MOV_LEVELS.find((l) => l[0] === movement()[k])[1],
  movWeight = (k) => MOV_LEVELS.find((l) => l[0] === movement()[k])[2];
function balanceOffs(w, chain) {
  const weeks = sector().weeks,
    wi = weeks.indexOf(w),
    prev = wi > 0 ? weeks[wi - 1] : null,
    next = !chain && wi >= 0 && wi < weeks.length - 1 ? weeks[wi + 1] : null;
  const dayKeys = DAYS.filter((d) => d[0] !== 'domingo').map((d) => d[0]),
    idx = (k) => dayKeys.indexOf(k);
  const emps = w.employees,
    six = w.model === '6x1';
  const cnt = {},
    tot = dayKeys.map(() => 0),
    used = {};
  const get = (s, d) => cnt[s + '-' + d] || 0,
    put = (s, d) => {
      cnt[s + '-' + d] = get(s, d) + 1;
      tot[d]++;
    };
  const need = (e) => offLimit(e, six ? '6x1' : '5x2', wi);
  const wts = dayKeys.map((k, d) => (closedDay(k, wi) ? 0 : movWeight(k))),
    wsum = wts.reduce((a, b) => a + b, 0) || 1;
  const totNeed = emps.reduce((t, e) => t + need(e), 0),
    shiftNeed = {},
    shiftMem = {},
    postMem = {};
  emps.forEach((e) => {
    shiftNeed[e.shift] = (shiftNeed[e.shift] || 0) + need(e);
    shiftMem[e.shift] = (shiftMem[e.shift] || 0) + 1;
    if (hasPosts()) postMem[e.station] = (postMem[e.station] || 0) + 1;
  });
  const tgt = (s, d) => ((shiftNeed[s] || 0) * wts[d]) / wsum,
    tgtTot = (d) => (totNeed * wts[d]) / wsum,
    postCnt = {};
  const lastOff = (x) => Math.max(-1, ...x.offDays.map(idx));
  const lims = emps.map((e, i) => {
    /* com a semana começando no domingo não há mais amarra entre semanas: cada semana tem a sua folga (o app avisa se passar de 6 dias seguidos) */
    return { ub: 5, lb: 0 };
  });
  /* feriado: ninguém recebe folga nele (não contaria); loja fechada também não entra na cobertura */
  const closedIdx = dayKeys.map((k) => diaFeriado(k, wi));
  /* férias/atestado: nesses dias a pessoa já está fora; não recebe folga neles e conta como ausente na cobertura */
  const ausD = emps.map((e) => dayKeys.map((k) => wi >= 0 && !!ausente(e, k, wi)));
  const allowed = (i) => dayKeys.map((k, d) => d).filter((d) => !closedIdx[d] && !ausD[i][d]);
  const order = emps
    .map((e, i) => i)
    .sort((a, b) => {
      const ga = noSameOff().includes(emps[a].station) ? 0 : 1,
        gb = noSameOff().includes(emps[b].station) ? 0 : 1;
      if (ga !== gb) return ga - gb;
      const ta = (lims[a].ub < 5 ? 0 : 1) + (lims[a].lb > 0 ? 0 : 1),
        tb = (lims[b].ub < 5 ? 0 : 1) + (lims[b].lb > 0 ? 0 : 1);
      return ta - tb || emps[a].shift - emps[b].shift || a - b;
    });
  /* descanso a cada 6 dias: depois de uma semana com domingo de folga, quem trabalha o domingo seguinte deve folgar cedo na semana (senão passa de 6 dias seguidos);
     e na semana do domingo de folga (5x2) a folga fica mais para o fim da semana */
  const seqCost = (e, d) => {
    let c = 0;
    const pe = prev && prev.employees[emps.indexOf(e)];
    if (e.sundayWork && pe && !pe.sundayWork) {
      const p2 = Math.max(0, ...pe.offDays.map((k) => idx(k) + 1));
      c += Math.max(0, d + 1 - p2 - 1) * 600;
    } else if (!e.sundayWork && !six) c += (5 - d) * 120;
    return c;
  };
  const dayCost = (e, d, picked) => {
    const cs = get(e.shift, d) + picked.filter((x) => x === d).length;
    let c = (2 * (cs - tgt(e.shift, d)) + 1) * 100 + (2 * (tot[d] - tgtTot(d)) + 1) * 30; // segue o movimento esperado do dia
    if (!picked.length) c += seqCost(e, d);
    if (evitaDia(e.station, dayKeys[d], w)) c += 400; // evita os dias marcados para o posto (regra configurável; padrão: sábado)
    c += folgaColada(w, wi, e, dayKeys[d], picked.map((x) => dayKeys[x])) * 350; // folgas não seguidas (preferência da aba Regras)
    const M = shiftMem[e.shift] || 0;
    if (M >= 2 && M - (cs + 1) < Math.ceil(M / 2)) c += 8000; // pelo menos metade do turno presente
    if (noSameOff().includes(e.station) && used['nso-' + d]) c += 5000; // Fiscal/Recepção (todos os postos marcados formam um grupo): mesmo dia só se não houver saída
    if (hasPosts() && !podeVazio(e.station, w) && (postMem[e.station] || 0) >= 2 && (postCnt[e.station + '-' + d] || 0) + 1 >= postMem[e.station])
      c += 8000; // nunca deixar o posto sem ninguém
    return c + picked.filter((x) => x === d).length * 9999;
  };
  emps.forEach((e, i) =>
    ausD[i].forEach((a, d) => {
      if (a && !closedIdx[d]) {
        put(e.shift, d);
        postCnt[e.station + '-' + d] = (postCnt[e.station + '-' + d] || 0) + 1;
      }
    }),
  );
  order.forEach((i) => {
    const e = emps[i],
      n = Math.min(need(e), allowed(i).length),
      { ub, lb } = lims[i];
    let cand = allowed(i);
    if (!e.sundayWork) cand = cand.filter((d) => d <= ub);
    if (!cand.length) cand = allowed(i).filter((d) => d <= Math.max(ub, 0));
    if (!cand.length) cand = [0];
    let best = null;
    const tryPick = (picks) => {
      if (e.sundayWork && Math.max(...picks) < lb) return;
      // custo acumulado considerando as escolhas já feitas nesta combinação
      const t = {};
      let c = 0;
      picks.forEach((d, k) => {
        c += dayCost(e, d, picks.slice(0, k)) + (t[d] || 0) * 0;
        t[d] = 1;
      });
      // custo de desequilíbrio: soma dos quadrados das contagens depois de aplicar

      if (best === null || c < best.c) best = { c, picks };
    };
    if (n === 0) {
      e.offDays = [];
      return;
    }
    /* folga fixa: os dias travados entram primeiro; o gerador só escolhe o que faltar */
    const lock = (e.folgaFixa || []).map(idx).filter((d) => d >= 0 && allowed(i).includes(d)).slice(0, n);
    if (lock.length >= n) best = { c: 0, picks: lock.slice(0, n) };
    else if (lock.length) cand.filter((d) => !lock.includes(d)).forEach((d) => tryPick([...lock, d]));
    else if (n === 1) cand.forEach((d) => tryPick([d]));
    else for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) tryPick([cand[a], cand[b]]);
    if (!best) {
      const f = (e.sundayWork && lb > 0 ? cand.filter((d) => d >= lb) : cand)[0] ?? cand[0];
      best = { picks: n === 1 ? [f] : [cand[0], cand[1] ?? cand[0]] };
    }
    best.picks.sort((a, b) => a - b);
    e.offDays = best.picks.map((d) => dayKeys[d]);
    best.picks.forEach((d) => {
      put(e.shift, d);
      postCnt[e.station + '-' + d] = (postCnt[e.station + '-' + d] || 0) + 1;
      if (noSameOff().includes(e.station)) used['nso-' + d] = 1;
    });
  });
}
function suggestOffFor(w) {
  balanceOffs(w, false);
}
function offForEmp(w, e, i) {
  const g = noSameOff().includes(e.station) ? w.employees.filter((x) => noSameOff().includes(x.station)) : null;
  return g ? offFor(e, g.indexOf(e), w.model, true) : offFor(e, i, w.model);
}
function offFor(e, i, model, grp) {
  const g = i % 3;
  if (model === '6x1') {
    /* 6x1 com a semana começando no domingo: 1 folga por semana. Semana COM domingo trabalhado = 1 folga em dia útil (qua/qui/sex);
       semana SEM domingo = só o domingo (que já é a folga). Sem folga extra. */
    return e.sundayWork ? [WD[2 + g]] : [];
  }
  if (grp) {
    const G = [
        [0, 3],
        [1, 4],
        [2, 5],
      ][i % 3],
      gp = [WD[G[0]], WD[G[1]]];
    return e.sundayWork ? gp : [gp[0]];
  }
  const P = [
      [0, 2],
      [1, 3],
      [2, 4],
      [0, 3],
      [1, 4],
    ],
    pr = P[i % 5],
    pair = [WD[pr[0]], WD[pr[1]]];
  return e.sundayWork ? pair : [pair[Math.floor(i / 5) % 2]];
}
/* ao copiar uma semana, as semanas a distância ímpar recebem o domingo de quem NÃO trabalhou na origem (mesma quantidade) */
function fixSundays(target, source, idx) {
  if (Math.abs(idx - state.selectedWeek) % 2 === 0) return;
  const k = source.employees.filter((e) => e.sundayWork).length,
    non = source.employees.map((e, i) => i).filter((i) => !source.employees[i].sundayWork),
    pick = new Set(non.slice(0, k));
  target.employees.forEach((e, i) => {
    const was = e.sundayWork;
    e.sundayWork = pick.has(i);
    if (was !== e.sundayWork) e.offDays = offForEmp(target, e, i);
  });
}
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
  return `<label>Preferências do Gerar</label>
  <label class="check-row"><input type="checkbox" id="prefFolgasSep" ${fs ? 'checked' : ''} /> <b>Folgas não seguidas</b></label><p class="helper">Ao sortear (Gerar, Sugerir folgas, Corrigir), o app tenta não colocar as folgas da pessoa uma do lado da outra (ex.: segunda e terça, ou sábado e o domingo seguinte). Folga fixa, cobertura dos postos e quem não folga junto vêm antes; se não houver outro jeito, ele junta, sem dar erro. Você pode juntar à mão quando quiser.</p>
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
    `<div class="shift-card sunday-card"${turnosDomingo() ? ' hidden' : ''}><h3>Domingo</h3><div class="time-grid"><label style="grid-column:1/-1">Tipo de domingo<select data-sunday="mode"><option value="meio" ${full ? '' : 'selected'}>Até o meio-dia (direto, sem intervalo)</option><option value="dia" ${full ? 'selected' : ''}>Dia todo (com almoço)</option></select></label>` +
    (full
      ? `<label>Entrada<input data-sunday="start" type="time" value="${sd.start}" /></label><label>Saída<input data-sunday="end" type="time" value="${sd.end}" /></label><label>Saída para almoço<input data-sunday="lunchStart" type="time" value="${sd.lunchStart}" /></label><label>Retorno automático (+2h)<input type="time" value="${sd.lunchEnd}" disabled /></label>`
      : `<label>Entrada<input data-sunday="start" type="time" value="${sd.start}" /></label><label>Saída<input data-sunday="end" type="time" value="${sd.end}" /></label>`) +
    `</div><p class="helper">${full ? 'Sugestão inicial pela carga do modelo (${hm(workDuration(w.model,state.selectedWeek))} + 2h de almoço), mas você pode alterar a saída livremente.' : 'Trabalho direto até ' + sd.end + ', sem intervalo. Se passar de 6h seguidas, use "Dia todo".'}</p>${betaDomTurnos() ? `<button type="button" class="button outline dom-usa-turnos" data-dom-turnos="1">Dividir este domingo em turnos</button>` : ''}</div>`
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
    n = Math.min(...weeks.map((w) => w.employees.length));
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
        if (q === p || works(wi, q) || (eq.folgaFixa && eq.folgaFixa.includes('domingo')) || sundayEligible(q)) continue;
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
        if (q === p || w.employees[q].station !== sp || works(wi, q) || !works(wi + 1, q)) continue;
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
    const grupos = hasPosts() ? [...new Set([...sem].map((i) => weeks[base].employees[i].station))] : [null];
    grupos.forEach((sp) => {
      const antes = conta(),
        guarda = weeks.map((w) => w.employees.map((e) => e.sundayWork)),
        doGrupo = (i) => sp === null || weeks[base].employees[i].station === sp,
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
  const restam = [...sem].map((i) => weeks[0].employees[i].name);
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
const SIX_NOTE =
  ' No 6x1, a semana (domingo a sábado) tem 1 folga: quem trabalha no domingo folga 1 dia útil e quem não trabalha tem o domingo como folga. Confira em Conformidade se alguém passa de 6 dias seguidos na emenda entre semanas.';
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
    nums = depois.map((i) => i + 1),
    nomes = nums.length > 1 ? nums.slice(0, -1).join(', ') + ' e ' + nums[nums.length - 1] : String(nums[0] || '');
  if (!depois.length) return toast('Esta é a última semana do ciclo: não há semanas depois dela para completar.', true);
  /* pergunta antes de substituir semanas que já têm conteúdo (e avisa o que NÃO muda) */
  const temConteudo = depois.some((i) => weeks[i].employees.some((e) => e.sundayWork));
  if (!window.TESTE_AUTO_OK || (temConteudo && sector().sigCompletar !== sigOutras(b))) {
    const ok = await askConfirm(
      (nums.length > 1 ? 'As semanas ' : 'A semana ') + nomes + (nums.length > 1 ? ' têm' : ' tem') + ' alterações feitas depois do último preenchimento automático.\n\n' +
        'Completar vai substituir ' + (nums.length > 1 ? 'as semanas ' : 'a semana ') + nomes + ' pelo cálculo a partir da Semana ' + (b + 1) + '.' +
        (b === 1 ? ' A Semana 1 não será alterada.' : b > 1 ? ' As semanas 1 a ' + b + ' não serão alteradas.' : '') +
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
/* ===== rodízio de TURNOS (cedo/tarde) por posto: Pacote, Fiscal e Recepção. O posto da colaboradora não muda. ===== */

function postCfg() {
  /* vagas cedo/tarde por posto: sem ajuste manual, metade cedo e metade tarde das colaboradoras que estão no posto na semana aberta */
  const s = sector();
  s.posts = s.posts || {};
  const out = {};
  postKeys().forEach((k) => {
    const c = s.posts[k],
      n = week().employees.filter((e) => e.station === k && !saiuDaSemana(e)).length;
    out[k] =
      c && c.custom
        ? {
            cedo: Math.min(20, Math.max(0, Math.floor(+c.cedo) || 0)),
            tarde: Math.min(20, Math.max(0, Math.floor(+c.tarde) || 0)),
          }
        : { cedo: Math.ceil(n / 2), tarde: Math.floor(n / 2) };
  });
  return out;
}
function setPostCfg(k, per, v) {
  const s = sector(),
    cur = postCfg()[k];
  s.posts = s.posts || {};
  s.posts[k] = { ...cur, [per]: Math.max(0, Math.floor(+v) || 0), custom: true };
}
const postSlots = (k) => {
  const c = postCfg()[k],
    a = [];
  for (let i = 0; i < c.cedo; i++) a.push('cedo');
  for (let i = 0; i < c.tarde; i++) a.push('tarde');
  return a;
};
/* Rodízio por turno: s.postShifts[posto] = [quantas pessoas do posto em cada turno]. Sem isso, vale o cedo/tarde automático. */
/* build 265: as vagas de cada posto em cada turno passam a ser de CADA SEMANA (semana.postShifts); semana sem as suas segue as do setor */
function postShiftsCustom(k, w = week()) {
  const ws = w && w.postShifts && w.postShifts[k];
  if (Array.isArray(ws)) return ws.some((n) => n > 0) ? ws : null;
  const a = (sector().postShifts || {})[k];
  return Array.isArray(a) && a.some((n) => n > 0) ? a : null;
}
function autoShiftCounts(k, w) {
  /* o cedo/tarde automático distribuído pelos turnos (1º, 2º…) em sequência */
  const c = postCfg()[k],
    ix = periodIdx(w, k),
    out = w.shifts.map(() => 0);
  [
    ['cedo', c.cedo],
    ['tarde', c.tarde],
  ].forEach(([p, n]) => {
    for (let i = 0; i < n && ix[p].length; i++) out[ix[p][i % ix[p].length]]++;
  });
  return out;
}
function shiftCounts(k, w) {
  /* posto sem ninguém na semana: tudo zerado, mesmo que haja valores guardados */
  if (!w.employees.some((e) => e.station === k)) return w.shifts.map(() => 0);
  const cu = postShiftsCustom(k, w);
  if (cu && w.shifts.some((s) => s.posto)) {
    /* turnos por posto: as vagas guardadas (1º, 2º…) valem para os turnos do próprio posto */
    const g = w.shifts.map((s, i) => i).filter((i) => w.shifts[i].posto === k);
    return w.shifts.map((_, i) => (g.includes(i) ? Math.max(0, Math.floor(+cu[g.indexOf(i)]) || 0) : 0));
  }
  return w.shifts.map((_, i) => (cu ? Math.max(0, Math.floor(+cu[i]) || 0) : autoShiftCounts(k, w)[i]));
}
function setPostShift(k, i, v) {
  const w = week();
  const cur = postShiftsCustom(k, w) ? shiftCounts(k, w) : autoShiftCounts(k, w);
  cur[i] = Math.min(30, Math.max(0, Math.floor(+v) || 0));
  /* build 265: grava só na semana aberta; turnos por posto: guarda as vagas na ordem dos turnos do próprio posto (1º, 2º…) */
  w.postShifts = w.postShifts || {};
  w.postShifts[k] = w.shifts.some((x) => x.posto) ? w.shifts.map((x, q) => q).filter((q) => w.shifts[q].posto === k).map((q) => cur[q]) : cur;
}
/* reparte as vagas escolhidas entre as M pessoas do posto (maior resto), mantendo a proporção entre os turnos */
function scaleCounts(counts, M) {
  const S = counts.reduce((a, b) => a + b, 0);
  if (!S || S === M) return counts.slice();
  const raw = counts.map((n) => (n * M) / S),
    out = raw.map(Math.floor);
  let left = M - out.reduce((a, b) => a + b, 0);
  raw
    .map((r, i) => [r - Math.floor(r), i])
    .sort((a, b) => b[0] - a[0] || a[1] - b[1])
    .forEach(([, i]) => {
      if (left > 0 && counts[i] > 0) {
        out[i]++;
        left--;
      }
    });
  return out;
}
function periodIdx(w, k) {
  /* build 226: com turnos por posto, o cedo/tarde de um posto olha só os turnos dele */
  const early = mins(state.settings.earlyBefore || '09:00'),
    all = w.shifts.map((s, i) => i).filter((i) => !k || !w.shifts.some((x) => x.posto) || w.shifts[i].posto === k);
  return {
    cedo: all.filter((i) => mins(w.shifts[i].start) < early),
    tarde: all.filter((i) => mins(w.shifts[i].start) >= early),
  };
}
/* Para cada posto, as colaboradoras daquele posto (ordem do número) ocupam as vagas cedo/tarde e na semana seguinte avançam uma vaga:
   todas alternam entre cedo e tarde. Cada posto tem a sua própria contagem; o posto de ninguém muda. */
/* volta de férias/atestado: a semana em que a pessoa volta ao trabalho */
function retornaNaSemana(w, e, wi) {
  if (foraSemana(e, wi)) return false;
  const rs = state.roster && state.roster[state.selectedSector],
    i = w.employees.indexOf(e),
    aus = i >= 0 && rs && rs[i] && rs[i].aus;
  if (!aus || !aus.length) return false;
  /* a semana da volta é a que contém o 1º dia depois do fim da ausência */
  const de = ymd(date('domingo', wi)),
    ate = ymd(date('sábado', wi));
  return aus.some((x) => {
    const v = ymd(new Date(new Date(x.ate + 'T12:00:00').getTime() + 864e5));
    return v >= de && v <= ate;
  });
}
/* a volta de férias/atestado que cai nesta semana: { chave, ate, tipo, dia } (ou null) */
function retornoDaSemana(w, e, wi) {
  if (foraSemana(e, wi)) return null;
  const rs = state.roster && state.roster[state.selectedSector],
    i = w.employees.indexOf(e),
    aus = i >= 0 && rs && rs[i] && rs[i].aus;
  if (!aus || !aus.length) return null;
  const de = ymd(date('domingo', wi)),
    ate = ymd(date('sábado', wi));
  for (const x of aus) {
    const v = new Date(new Date(x.ate + 'T12:00:00').getTime() + 864e5);
    if (ymd(v) >= de && ymd(v) <= ate) return { chave: e.name + '|' + x.ate, ate: x.ate, tipo: x.tipo || 'férias', dia: v };
  }
  return null;
}
/* turno escolhido para a volta (pergunta do pop-up); sem resposta, o padrão é o 2º turno */
const turnoDaVolta = (w, e, wi) => {
  const r = retornoDaSemana(w, e, wi),
    t = r && sector().retornoTurno && sector().retornoTurno[r.chave];
  return typeof t === 'number' && t < w.shifts.length ? t : 1;
};
/* pré-ajuste: quem volta de férias/atestado entra no turno escolhido (ou no 2º) nessa semana, trocando de lugar com alguém desse turno */
function voltaNoTurno(w, wi, lista, get, set) {
  lista.forEach((a) => {
    if (a.e.restricted || !retornaNaSemana(w, a.e, wi)) return;
    const alvo = turnoDaVolta(w, a.e, wi);
    if (alvo >= w.shifts.length || get(a) === alvo) return;
    const prev = sector().weeks[wi - 1],
      foi = (b) => {
        const pe = prev && prev.employees[w.employees.indexOf(b.e)];
        return !!(pe && pe.shift === alvo);
      };
    const cand = lista.filter((b) => b !== a && get(b) === alvo && !retornaNaSemana(w, b.e, wi));
    const o = cand.find(foi) || cand[0];
    if (!o) return;
    set(o, get(a));
    set(a, alvo);
  });
}
const voltaNoSegundo = (w, wi, lista, ehSegundo, poeSegundo, tiraSegundo) => voltaNoTurno(w, wi, lista, (b) => (b.sh !== undefined ? b.sh : b.e.shift), (b, v) => (b.sh !== undefined ? (b.sh = v) : (b.e.shift = v)));
/* pop-up: quem volta de férias/atestado neste ciclo — em qual turno entra? (pergunta uma vez por volta; a resposta fica guardada) */
const retornoPerguntado = new Set();
let perguntandoRetorno = false;
function retornosPendentes() {
  const sec = sector();
  if (!sec || !sec.weeks) return [];
  const out = [];
  sec.weeks.forEach((w, wi) =>
    w.employees.forEach((e) => {
      const r = retornoDaSemana(w, e, wi);
      if (!r || (sec.retornoTurno && sec.retornoTurno[r.chave] !== undefined) || retornoPerguntado.has(state.selectedSector + '/' + r.chave)) return;
      out.push({ ...r, e, wi, i: w.employees.indexOf(e) });
    }),
  );
  return out;
}
async function perguntaRetornos() {
  if (perguntandoRetorno || document.querySelector('.ask-overlay')) return;
  const lista = retornosPendentes();
  if (!lista.length) return;
  perguntandoRetorno = true;
  try {
    for (const r of lista) {
      retornoPerguntado.add(state.selectedSector + '/' + r.chave);
      const w = sector().weeks[r.wi],
        tipo = /atest/i.test(r.tipo) ? 'atestado' : /afast/i.test(r.tipo) ? 'afastamento' : 'férias',
        atual = w.employees[r.i].shift;
      const esc = await askEscolha(
        formataNome(r.e.name) +
          ' volta de ' +
          tipo +
          ' em ' +
          DAYS[r.dia.getDay()][1].toLowerCase() +
          ' ' +
          short(r.dia) +
          ' (semana ' +
          (r.wi + 1) +
          ').\n\nEm qual turno ela entra? Ela troca de lugar com alguém desse turno no mesmo posto. Vale para as semanas seguintes até a próxima troca do rodízio.',
        w.shifts.map((s, k) => [String(k), s.name + ' (' + horarioTurno(s) + ')' + (k === atual ? ' — atual' : '')]).filter(([k]) => !w.shifts[+k].posto || w.shifts[+k].posto === w.employees[r.i].station),
      );
      if (esc === null) continue;
      const alvo = Number(esc);
      sector().retornoTurno = { ...(sector().retornoTurno || {}), [r.chave]: alvo };
      snapDesfazer();
      /* aplica na semana da volta e nas seguintes do mesmo bloco do rodízio (mensal: até o fim do ciclo) */
      sector().weeks.forEach((ww, k) => {
        if (k < r.wi || passoRod(k) !== passoRod(r.wi)) return;
        if (k > r.wi && (ww.realizada || ww.travada)) return;
        const me = ww.employees[r.i];
        if (!me || me.shift === alvo) return;
        const mesmo = (b) => (hasPosts() ? b.station === me.station : true) && b !== me && b.fixo === undefined && !retornaNaSemana(ww, b, k);
        const ant = k > 0 ? sector().weeks[k - 1] : null,
          cand = ww.employees.filter((b) => mesmo(b) && b.shift === alvo),
          o = cand.find((b) => ant && ant.employees[ww.employees.indexOf(b)] && ant.employees[ww.employees.indexOf(b)].shift !== alvo) || cand[0];
        if (o) o.shift = me.shift;
        me.shift = alvo;
      });
      /* trocou de turno: quem ficou no mesmo PDV de alguém do novo turno passa para um livre */
      if (hasPdv()) sector().weeks.forEach((ww, k) => corrigePdvRepetido(ww, k));
      render();
      toast(formataNome(r.e.name) + ' entra no ' + w.shifts[alvo].name + ' na volta.', true);
    }
  } finally {
    perguntandoRetorno = false;
  }
}
/* ext = { semana }: âncora de fora (a última semana do ciclo anterior, ao avançar o ciclo); as 4 semanas giram a partir dela */
function applyPostPlan(silent, ext) {
  const cfg = postCfg(),
    weeks = sector().weeks;
  weeks.forEach((w) => normalizeWeek(w));
  const fail = (m) => {
      toast(m);
      return false;
    },
    total = postKeys().reduce((t, k) => t + (postShiftsCustom(k) ? 1 : postSlots(k).length), 0);
  if (!total) return fail('Defina em "Rodízio" quantas colaboradoras de cada posto ficam em cada turno.');
  const ix0 = periodIdx(weeks[0]);
  if (postKeys().some((k) => !postShiftsCustom(k) && cfg[k].cedo > 0) && !ix0.cedo.length)
    return fail(
      'Nenhum turno entra antes de ' +
        state.settings.earlyBefore +
        ': não há horário "cedo". Ajuste os turnos ou o horário limite de "cedo".',
    );
  if (postKeys().some((k) => !postShiftsCustom(k) && cfg[k].tarde > 0) && !ix0.tarde.length)
    return fail(
      'Todos os turnos entram antes de ' +
        state.settings.earlyBefore +
        ': não há horário "tarde". Ajuste os turnos ou o horário limite.',
    );
  const notes = [];
  /* âncora: a 1ª semana (ou a última semana do ponto, se as primeiras vieram do ponto) não muda; as seguintes giram a partir dela */
  let anc = 0;
  while (anc + 1 < weeks.length && (weeks[anc + 1].realizada || weeks[anc + 1].travada) && (weeks[anc].realizada || weeks[anc].travada)) anc++;
  const fora = !!(ext && ext.semana && !(weeks[0].realizada || weeks[0].travada));
  if (fora) anc = -1;
  /* sem rodízio: cada pessoa fica no turno que tem na semana-âncora (ou no ciclo anterior), em todas as semanas */
  if (sector().rodizio === 'nenhum') {
    const B = fora ? ext.semana : weeks[anc];
    weeks.forEach((w, wi) => {
      if ((!fora && wi <= anc) || w.realizada || w.travada) return;
      w.employees.forEach((e, i) => {
        if (Number.isInteger(e.fixo)) return;
        const a = B.employees.find((x) => x.name === e.name) || B.employees[i];
        if (a && Number.isInteger(a.shift) && a.shift < w.shifts.length) e.shift = a.shift;
      });
    });
    if (hasPdv()) weeks.forEach((w, wi) => corrigePdvRepetido(w, wi));
    if (!silent) {
      state.notice = 'Sem rodízio: cada colaboradora ficou no mesmo turno em todas as semanas' + (fora ? ' (o do ciclo anterior).' : ' (o da semana ' + (anc + 1) + ').');
      render();
      toast('Sem rodízio: turnos mantidos nas 4 semanas.', true);
    }
    return { ok: true, notes: [] };
  }
  const W0 = fora ? ext.semana : weeks[anc],
    ixA = periodIdx(W0),
    /* ordem do rodízio = turno de cada uma na semana-âncora (quem não estava nela vai para o fim) */
    ordAnc = (lista, chave) => {
      const pos = (e) => {
        const i = sector().weeks.find((x) => x.employees.includes(e)).employees.indexOf(e),
          a = W0.employees[i];
        return !a || foraSemana(a, anc) ? 99 : chave(a);
      };
      return lista.slice().sort((a, b) => pos(a) - pos(b) || a.id - b.id);
    },
    /* a semana-âncora fica como está se veio do ponto ou se já segue a regra; senão (1ª vez) recebe a regra também */
    mantemAnc = (k) => {
      if (fora || W0.realizada || W0.travada || anc > 0) return true;
      const pessoas = W0.employees.filter((e) => e.station === k && !foraSemana(e, 0));
      if (!pessoas.length) return true;
      const atual = W0.shifts.map((_, i) => pessoas.filter((e) => e.shift === i).length);
      if (postShiftsCustom(k, W0)) return scaleCounts(shiftCounts(k, W0), pessoas.length).every((n, i) => n === atual[i]);
      const cedo = pessoas.filter((e) => periodIdx(W0, k).cedo.includes(e.shift)).length,
        c = postCfg()[k],
        M = pessoas.length,
        alvo = c.tarde === 0 ? M : c.cedo === 0 ? 0 : Math.min(M - 1, Math.max(1, Math.round((M * c.cedo) / (c.cedo + c.tarde))));
      return M === 1 || cedo === alvo;
    },
    /* com âncora de fora, a semana wi do ciclo novo é a semana 4+wi contando do ciclo anterior (a âncora é a 3) */
    passo = (wi) => (fora ? passoRod(wi + 4) - passoRod(3) : passoRod(wi) - passoRod(anc));
  const ancMantida = {};
  postKeys().forEach((k) => (ancMantida[k] = mantemAnc(k)));
  weeks.forEach((w, wi) => {
    if (w.realizada || w.travada) return;
    const ixG = periodIdx(w),
      cntG = { cedo: 0, tarde: 0 };
    postKeys().forEach((k) => {
      if (wi <= anc && ancMantida[k]) return;
      /* build 226: turnos por posto — rodízio só entre os turnos do próprio posto */
      const pp = w.shifts.some((s) => s.posto),
        ix = pp ? periodIdx(w, k) : ixG,
        cnt = pp ? { cedo: 0, tarde: 0 } : cntG,
        ixA = periodIdx(W0, pp ? k : undefined),
        seg = pp ? (w.shifts.map((s, i) => i).filter((i) => w.shifts[i].posto === k)[1] ?? -1) : 1;
      const ordena = (lista) => (ancMantida[k] && wi > anc ? ordAnc(lista, postShiftsCustom(k, w) ? (a) => a.shift : (a) => (ixA.cedo.includes(a.shift) ? 0 : 1)) : lista);
      if (postShiftsCustom(k, w)) {
        const allP = w.employees.filter((e) => e.station === k && !foraSemana(e, wi)).sort((a, b) => a.id - b.id),
          all = ordena(allP.filter((e) => e.fixo === undefined)),
          M = all.length;
        if (!M) return;
        const raw = shiftCounts(k, w),
          S = raw.reduce((a, b) => a + b, 0),
          cAll = scaleCounts(raw, allP.length),
          cSem = cAll.map((n, q) => Math.max(0, n - allP.filter((e) => e.fixo === q).length)),
          counts = cSem.reduce((a, b) => a + b, 0) > 0 ? scaleCounts(cSem, M) : scaleCounts(raw, M);
        if (wi === 0 && S !== M)
          notes.push(
            POST_NAMES[k] + ': ' + M + ' colaboradora(s) para ' + S + ' vaga(s) (mantive a proporção entre os turnos para todas entrarem)',
          );
        const slots = [];
        counts.forEach((n, i) => {
          for (let q = 0; q < n; q++) slots.push(i);
        });
        const first = counts.find((n) => n > 0) || 0,
          step = M === 1 ? 0 : first > 0 && first < M ? first : 1,
          early = mins(state.settings.earlyBefore || '09:00'),
          isLate = (i) => mins(w.shifts[i].start) >= early,
          assign = all.map((e, j) => ({ e, sh: slots[(((j + passo(wi) * step) % M) + M) % M] }));
        assign.forEach((a) => {
          if (a.e.restricted && isLate(a.sh)) {
            const o = assign.find((b) => !b.e.restricted && !isLate(b.sh));
            if (o) [a.sh, o.sh] = [o.sh, a.sh];
          }
        });
        if (seg >= 0 && counts[seg] > 0)
          voltaNoSegundo(w, wi, assign, (b) => b.sh === seg, (b) => (b.sh = seg), (o, a) => (o.sh = a.sh));
        assign.forEach((a) => (a.e.shift = a.sh));
        return;
      }
      const slots = postSlots(k);
      if (!slots.length) return;
      const allP = w.employees.filter((e) => e.station === k && !foraSemana(e, wi)).sort((a, b) => a.id - b.id),
        all = ordena(allP.filter((e) => e.fixo === undefined));
      if (wi === 0 && allP.length !== slots.length)
        notes.push(
          POST_NAMES[k] +
            ': ' +
            allP.length +
            ' colaboradora(s) para ' +
            slots.length +
            ' vaga(s) (mantive a proporção cedo/tarde para todas entrarem)',
        );
      /* todas as colaboradoras do posto entram no rodízio: se o número de vagas não bate com o de colaboradoras, mantém a proporção cedo/tarde.
         A cada semana o grupo avança o número de vagas "cedo", então quem estava cedo vai para a tarde e vice-versa. */
      const M = all.length,
        C = Math.max(0, cfg[k].cedo - allP.filter((e) => e.fixo !== undefined && ix.cedo.includes(e.fixo)).length),
        T = Math.max(0, cfg[k].tarde - allP.filter((e) => e.fixo !== undefined && ix.tarde.includes(e.fixo)).length);
      if (!M) return;
      const c =
          M === 1
            ? C > 0 && T > 0
              ? (ancMantida[k] && wi > anc ? (ixA.cedo.includes((W0.employees[w.employees.indexOf(all[0])] || {}).shift) ? passo(wi) : passo(wi) + 1) : passoRod(wi)) % 2 === 0
                ? 1
                : 0
              : C > 0
                ? 1
                : 0
            : T === 0
              ? M
              : C === 0
                ? 0
                : Math.min(M - 1, Math.max(1, Math.round((M * C) / (C + T)))),
        step = M === 1 ? 0 : c > 0 && c < M ? c : 0;
      const mine = [...Array(c).fill('cedo'), ...Array(M - c).fill('tarde')];
      const assign = all.map((e, j) => ({ e, per: mine[(((j + (ancMantida[k] && wi > anc ? passo(wi) : passoRod(wi)) * step) % M) + M) % M] }));
      assign.forEach((a) => {
        if (a.e.restricted && a.per === 'tarde') {
          const o = assign.find((b) => !b.e.restricted && b.per === 'cedo');
          if (o) {
            o.per = 'tarde';
            a.per = 'cedo';
          }
        }
      });
      assign.forEach((a) => {
        const list = ix[a.per];
        if (list.length) a.e.shift = list[cnt[a.per]++ % list.length];
      });
      /* sem regra por turno: quem volta de férias/atestado vai para o 2º turno, trocando com alguém que estava nele */
      if (seg >= 0 && seg < w.shifts.length)
        voltaNoSegundo(w, wi, assign, (b) => b.e.shift === seg, (b) => (b.e.shift = seg), (o, a) => (o.e.shift = a.e.shift));
    });
  });
  if (!silent && hasPdv()) weeks.forEach((w, wi) => assignPdvs(w, wi, true));
  else if (hasPdv()) weeks.forEach((w, wi) => corrigePdvRepetido(w, wi));
  if (!silent) {
    state.notice =
      'Rodízio de turnos aplicado nas 4 semanas: ' +
      postKeys()
        .filter((k) => postShiftsCustom(k) || cfg[k].cedo + cfg[k].tarde > 0)
        .map((k) =>
          postShiftsCustom(k)
            ? POST_NAMES[k] +
              ' ' +
              shiftCounts(k, weeks[0])
                .map((n, i) => (n ? n + ' no ' + (i + 1) + 'º' : ''))
                .filter(Boolean)
                .join(', ')
            : POST_NAMES[k] + ' ' + cfg[k].cedo + ' cedo / ' + cfg[k].tarde + ' tarde',
        )
        .join('; ') +
      (sector().rodizio === 'nenhum'
        ? '. Sem rodízio: o posto e o turno de cada colaboradora não mudam'
        : '. O posto de cada colaboradora não muda: ela passa para outro turno ' + ({ quinzenal: 'a cada 2 semanas', mensal: 'a cada ciclo (as 4 semanas ficam iguais; a troca acontece ao avançar o ciclo)' }[sector().rodizio] || 'a cada semana')) +
      '.' +
      (postKeys().some((k) => ancMantida[k]) ? ' A semana ' + (anc + 1) + ' ficou como estava' + (W0.realizada ? ' (veio do ponto)' : '') + ': as seguintes giram a partir dela.' : '') +
      (notes.length ? ' Atenção: ' + notes.join('; ') + '.' : '');
    render();
    toast('Rodízio de turnos dos postos aplicado.', true);
  }
  return { ok: true, notes };
}
/* horário completo do turno: entrada, almoço e saída (ex.: "07:40 · almoço 11:00–13:00 · saída 18:04") */
const horarioTurno = (sh) => (sh ? sh.start + (sh.lunchStart && sh.lunchEnd ? ' · almoço ' + sh.lunchStart + '–' + sh.lunchEnd : '') + (sh.end ? ' · saída ' + sh.end : '') : '');
function postsPanel() {
  if (!hasPosts()) return '';
  const w = week(),
    keys = postKeys(),
    cnt = Object.fromEntries(keys.map((k) => [k, shiftCounts(k, w)])),
    head = keys
      .map((k) => {
        const n = w.employees.filter((e) => e.station === k && !saiuDaSemana(e)).length /* build 275: quem saiu da escala não conta */,
          fora = w.employees.filter((e) => e.station === k && foraSemana(e) && !saiuDaSemana(e)).length,
          s = cnt[k].reduce((a, b) => a + b, 0);
        return `<span class="post-col"><b>${POST_NAMES[k]}</b><small class="${n === s || !s ? '' : 'post-warn'}">${n} colaboradora${n === 1 ? '' : 's'}${n !== s && s ? ' · ' + s + ' vaga' + (s === 1 ? '' : 's') : ''}${fora ? ' · ' + fora + ' de férias/atestado nesta semana' : ''}</small></span>`;
      })
      .join(''),
    cards = keys
      .map((k) => {
        const n = w.employees.filter((e) => e.station === k && !saiuDaSemana(e)).length /* build 275: quem saiu da escala não conta */,
          fora = w.employees.filter((e) => e.station === k && foraSemana(e) && !saiuDaSemana(e)).length,
          s = cnt[k].reduce((x, y) => x + y, 0),
          vazio = !n;
        const dif = n - s,
          aviso = n !== s && s ? ' · ' + s + ' vaga' + (s === 1 ? '' : 's') + ' (' + (dif > 0 ? 'falta' + (dif === 1 ? '' : 'm') + ' ' + dif : 'sobra' + (-dif === 1 ? '' : 'm') + ' ' + -dif) + '; ao aplicar, reparto as ' + n + ' na mesma proporção)' : '';
        return `<div class="pp-card${vazio ? ' vazio' : ''}"><div class="pp-head"><b>${POST_NAMES[k]}</b><small class="${n === s || !s ? '' : 'post-warn'}">${n} colaboradora${n === 1 ? '' : 's'}${aviso}${fora ? ' · ' + fora + ' de férias/atestado' : ''}</small></div>${w.shifts
          .map(
            (sh, i) =>
              sh.posto && sh.posto !== k ? '' : `<label class="pp-row"><span>${escape(sh.name)} <small>${horarioTurno(sh)}</small></span><input type="number" min="0" max="30" data-pshift="${i}" data-ppost="${k}" value="${cnt[k][i]}" ${vazio ? 'disabled title="Nenhuma colaboradora neste posto"' : ''} aria-label="${POST_NAMES[k]} no ${escape(sh.name)}" /></label>`,
          )
          .join('')}</div>`;
      })
      .join('');
  return `<div class="setting-block rotation-block post-plan"><label>Rodízio de turnos dos postos</label><p class="helper">O posto de cada colaboradora é o da ficha e não muda; no posto Operadora Caixa, o PDV é escolhido no painel "PDVs de cada turno" (aba Regras). Em cada turno, informe quantas colaboradoras de cada posto trabalham nele; elas passam para outro turno ${{ quinzenal: 'a cada 2 semanas', mensal: 'a cada ciclo (as 4 semanas ficam iguais; a troca acontece ao avançar o ciclo)' }[sector().rodizio] || 'a cada semana'}. Sem alteração, o sistema divide automaticamente entre cedo e tarde.</p>
  <div class="pp-grid">${cards}</div>
  <p class="helper">Dica: a soma de cada quadro deve ser igual ao número de colaboradoras daquele posto nesta semana. Quem tem restrição de horário fica nos turnos cedo.</p>
  <div class="pp-acoes"><span class="rep-rot">Aplicar o rodízio da Semana ${state.selectedWeek + 1}:</span><button class="button outline" id="applyPostsSemana" type="button">Só nesta semana</button><button class="button outline" id="applyPostsProx" type="button" ${state.selectedWeek >= sector().weeks.length - 1 ? 'disabled' : ''}>↪ Nesta e nas próximas</button><button class="button secondary" id="applyPosts" type="button">⇉ Em todas as semanas</button><button class="button link" id="clearPosts" type="button">Limpar escolha (automático)</button></div>
  <p class="helper">Os números acima valem só para a Semana ${state.selectedWeek + 1}. "Nesta e nas próximas" e "Em todas as semanas" levam esses números junto. Muda o turno de quem está em algum posto; as demais não são alteradas.</p></div>`;
}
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
async function trocaFolga() {
  const wi = state.selectedWeek,
    w = week();
  if (w.travada || w.realizada) return alertaTravada([wi + 1], 'trocar folga');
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
  ['#trA', '#trB', '#trDa', '#trDb'].forEach((s) => $q(s).addEventListener('change', atualiza));
  atualiza();
  const ok = await new Promise((res) => ov.addEventListener('click', (ev) => {
    const bt = ev.target.closest('[data-a]');
    if (bt && !bt.disabled) res(bt.dataset.a === '1');
    else if (ev.target === ov) res(false);
  }));
  const a = +$q('#trA').value,
    b = +$q('#trB').value,
    da = $q('#trDa').value,
    db = $q('#trDb').value;
  ov.remove();
  if (!ok) return;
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
  askEscolha('🔒 ' + lst + '.\n\nNão dá para ' + acao + ', porque mudaria a semana travada. Destrave a semana (botão "Semana travada · destravar") e tente de novo.', [['ok', 'Entendi']]);
  const ov = [...document.querySelectorAll('.ask-overlay')].pop(),
    cancela = ov && ov.querySelector('[data-e=""]');
  if (cancela) cancela.remove(); /* aviso: só "Entendi" */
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
  state.notice = name + ' saiu da escala ' + na(sl) + ' (nas semanas anteriores ela continua). ' + (recalc ? 'Folgas recalculadas. ' : 'As folgas das outras ficaram como estavam. ') + (travadas.length ? 'Na' + (travadas.length === 1 ? '' : 's') + ' ' + lst(travadas) + ' (travada' + (travadas.length === 1 ? '' : 's') + ') ela continua.' : '') + ' Confira o domingo dessas semanas: se ela trabalhava, pode faltar alguém.';
  render();
  toast(name + ' tirada ' + da(sl) + '. Dá para desfazer na aba Gerar.', true);
}
let recalcExclusao = false;
async function removeEmployee(i) {
  recalcExclusao = false;
  const sel = state.selectedSector,
    weeks = sector().weeks;
  weeks.forEach((w) => normalizeWeek(w));
  const w0 = weeks[0];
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

/* ===== importar planilha (.xlsx ou .csv): Nome, Setor, Posto (e, se houver, Restrição) ===== */
const normTxt = (s) =>
  String(s == null ? '' : s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
function mapSector(t) {
  const n = normTxt(t);
  if (!n) return null;
  if (SECTORS[t]) return t;
  if (/caixa|frente|pdv/.test(n)) return 'frente-caixa';
  if (/acougue|frios/.test(n)) return 'acougue-frios';
  if (/horti|fruit|hortifruti/.test(n)) return 'horti-fruit';
  if (/padaria/.test(n)) return 'padaria';
  if (/loja|deposito|reposicao/.test(n)) return 'loja-deposito';
  return null;
}
function mapPost(sec, t) {
  const n = normTxt(t),
    keys = postosDoSetor(sec);
  if (sec === 'frente-caixa' && (!n || /^(pdv|caixa|operador)/.test(n)))
    return { station: 'caixa', pdv: +(n.match(/\d+/) || [0])[0] || 0 };
  if (!n) return null;
  const k = keys.find((k) => normTxt(POST_NAMES[k]) === n) || keys.find((k) => n.includes(normTxt(POST_NAMES[k])));
  return k ? { station: k } : null;
}
function parseCsv(text) {
  const first = text.split(/\r?\n/)[0] || '',
    d = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',',
    rows = [];
  let row = [],
    cell = '',
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === d) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
/* leitor mínimo de .xlsx (zip + XML) sem bibliotecas externas */
async function unzip(buf) {
  const dv = new DataView(buf),
    u8 = new Uint8Array(buf),
    td = new TextDecoder();
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const out = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true),
      csize = dv.getUint32(p + 20, true),
      nl = dv.getUint16(p + 28, true),
      xl = dv.getUint16(p + 30, true),
      cl = dv.getUint16(p + 32, true),
      off = dv.getUint32(p + 42, true),
      name = td.decode(u8.slice(p + 46, p + 46 + nl));
    p += 46 + nl + xl + cl;
    if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name))
      continue;
    const ls = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true),
      data = u8.slice(ls, ls + csize);
    out[name] = td.decode(
      method === 0
        ? data
        : await new Response(
            new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
          ).arrayBuffer(),
    );
  }
  return out;
}
async function readXlsx(buf) {
  const f = await unzip(buf),
    dp = new DOMParser(),
    xml = (s) => dp.parseFromString(s, 'application/xml'),
    all = (d, t) => [...d.getElementsByTagNameNS('*', t)];
  const ss = f['xl/sharedStrings.xml']
    ? all(xml(f['xl/sharedStrings.xml']), 'si').map((si) =>
        all(si, 't')
          .map((t) => t.textContent)
          .join(''),
      )
    : [];
  const wb = xml(f['xl/workbook.xml'] || '<a/>'),
    rels = xml(f['xl/_rels/workbook.xml.rels'] || '<a/>'),
    relMap = {};
  all(rels, 'Relationship').forEach((r) => {
    relMap[r.getAttribute('Id')] = r.getAttribute('Target');
  });
  let sheets = all(wb, 'sheet')
    .map((s) => {
      const id =
          s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
          s.getAttribute('r:id'),
        t = (relMap[id] || '').replace(/^\/?(xl\/)?/, '');
      return { name: s.getAttribute('name'), path: 'xl/' + t };
    })
    .filter((s) => f[s.path]);
  if (!sheets.length)
    sheets = Object.keys(f)
      .filter((k) => k.startsWith('xl/worksheets/'))
      .sort()
      .map((k, i) => ({ name: 'Planilha ' + (i + 1), path: k }));
  const col = (r) => {
    let n = 0;
    for (const ch of r.replace(/\d/g, '')) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  };
  return sheets.map((s) => {
    const rows = [];
    all(xml(f[s.path]), 'row').forEach((r) => {
      const arr = [];
      all(r, 'c').forEach((c) => {
        const t = c.getAttribute('t'),
          v = all(c, 'v')[0],
          val =
            t === 's'
              ? ss[+(v && v.textContent)]
              : t === 'inlineStr'
                ? all(c, 't')
                    .map((x) => x.textContent)
                    .join('')
                : v
                  ? v.textContent
                  : '';
        arr[col(c.getAttribute('r'))] = val == null ? '' : val;
      });
      rows.push([...arr].map((x) => (x == null ? '' : x)));
    });
    return { name: s.name, rows };
  });
}
/* departamento (ex.: da folha de pagamento) -> setor + posto */
const DEPT_MAP = [
  [/frente|caixa/, 'frente-caixa', 'caixa'],
  [/pacote/, 'frente-caixa', 'pacote'],
  [/fiscal/, 'frente-caixa', 'fiscal'],
  [/recepc/, 'frente-caixa', 'recepcao'],
  [/repositor.*frios/, 'acougue-frios', 'repositorfrios'],
  [/acougue/, 'acougue-frios', 'acougue'],
  [/frios/, 'acougue-frios', 'frios'],
  [/producao/, 'padaria', 'producao'],
  [/atendimento/, 'padaria', 'atendimento'],
  [/padaria/, 'padaria', null],
  [/etiqueta/, 'loja-deposito', 'trocaetiqueta'],
  [/cartaz/, 'loja-deposito', 'cartaz'],
  [/reposic/, 'loja-deposito', 'reposicao'],
  [/deposito/, 'loja-deposito', 'deposito'],
  [/limpeza/, 'loja-deposito', 'limpeza'],
  [/flv|horti|fruit|hortifruti/, 'horti-fruit', 'equipe'],
  [/administrativ|geral|escritorio|loja/, 'loja-deposito', null],
];
function mapDept(t) {
  const n = normTxt(t);
  if (!n) return null;
  const m = DEPT_MAP.find((d) => d[0].test(n));
  return m ? { sec: m[1], post: m[2] } : null;
}
/* nome digitado do jeito que for (MARIA DA SILVA, maria da silva…) fica "Maria da Silva" */
function formataNome(n) {
  return String(n || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .filter(Boolean)
    .map((w, i) => (i > 0 && /^(de|da|do|das|dos|e|di|du)$/.test(w) ? w : w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1)))
    .join(' ');
}
function nomeBonito(n) {
  n = String(n).trim().replace(/\s+/g, ' ');
  if (n !== n.toUpperCase()) return n;
  return n
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && /^(de|da|do|das|dos|e)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
function planilhaParaLista(sheets) {
  const bySector = {},
    warn = [],
    semSetor = [],
    cur = state.selectedSector;
  sheets.forEach((sh) => {
    let rows = sh.rows.filter((r) => r.some((c) => String(c).trim()));
    if (!rows.length) return;
    /* o cabeçalho pode não estar na 1ª linha (ex.: "Empresa: ..." no topo) */
    const hi = rows
      .slice(0, 10)
      .findIndex((r) => r.some((c) => /^(nome|colaborador|colaboradora|funcionario|funcionaria)s?$/.test(normTxt(c))));
    const hasHead = hi >= 0 || rows[0].some((c) => /setor|posto|departamento/.test(normTxt(c)));
    const hr = Math.max(0, hi),
      head = (rows[hr] || []).map(normTxt),
      find = (re) => head.findIndex((h) => re.test(h));
    const ci = {
      name: hasHead ? find(/^(nome|colaborador|funcionario)/) : 0,
      sector: hasHead ? find(/setor|secao|departamento/) : 1,
      post: hasHead ? find(/posto|funcao|cargo/) : 2,
      restr: hasHead ? find(/restri|estudante|mae/) : -1,
    };
    if (hasHead && ci.name < 0) ci.name = 0;
    const fallback = mapSector(sh.name) || cur;
    rows.slice(hasHead ? hr + 1 : 0).forEach((r) => {
      const name = nomeBonito(r[ci.name] || '');
      if (!name || /^\d/.test(name) || /^(total|empresa)\b/i.test(name)) return;
      const secTxt = ci.sector >= 0 ? String(r[ci.sector] || '').trim() : '',
        postTxt = ci.post >= 0 ? String(r[ci.post] || '').trim() : '';
      let sec = null,
        post = null;
      const dep = secTxt ? mapDept(secTxt) : null;
      if (dep) {
        sec = dep.sec;
        if (dep.post && postosDoSetor(sec).includes(dep.post)) post = { station: dep.post };
      } else if (secTxt) {
        sec = mapSector(secTxt);
        /* setor que não existe: pergunta na hora de importar em qual setor colocar (ou não importar) */
        if (!sec) {
          const rs0 = ci.restr >= 0 ? /^(s|sim|x|1|estudante|mae|true)/.test(normTxt(r[ci.restr])) : false;
          semSetor.push({ name, secTxt, postTxt, restricted: rs0 });
          return;
        }
      } else sec = fallback;
      let postoNovo = '';
      if (postTxt) {
        const m = mapPost(sec, postTxt);
        if (m) post = m;
        else {
          post = null;
          postoNovo = postTxt; /* posto que não existe no setor: pergunta antes de importar */
        }
      } else if (!post && sec === 'frente-caixa') post = { station: 'caixa', pdv: 0 };
      const rs = ci.restr >= 0 ? /^(s|sim|x|1|estudante|mae|true)/.test(normTxt(r[ci.restr])) : false;
      if (!secTxt && ci.sector >= 0) warn.push(name + ': sem departamento (colocada em ' + SECTORS[sec] + ')');
      (bySector[sec] = bySector[sec] || []).push({ name, post, restricted: rs, postoNovo });
    });
  });
  return { bySector, warn, semSetor };
}
/* cria (ou acha) um posto no setor; devolve a chave */
function criaPosto(sec, nome) {
  const ja = todosPostos(sec).find((k) => normTxt(POST_NAMES[k] || k) === normTxt(nome));
  if (ja) {
    const r = regraDoSetor(sec);
    if (Array.isArray(r.posts) && !r.posts.includes(ja)) r.posts = [...r.posts, ja];
    return ja;
  }
  const r = regraDoSetor(sec),
    ativos = postosDoSetor(sec),
    k = 'x_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  r.custom = [...(r.custom || []), { k, name: nome }];
  r.posts = [...ativos, k];
  POST_NAMES[k] = nome;
  return k;
}
/* antes de importar: o que fazer com setor e posto que não existem (pergunta uma vez por nome) */
async function resolvePendencias(res) {
  const nomes = (l) => l.slice(0, 4).map((x) => x.name).join(', ') + (l.length > 4 ? ' e mais ' + (l.length - 4) : '');
  /* 1º setores desconhecidos */
  const porSetor = {};
  res.semSetor.forEach((x) => (porSetor[x.secTxt] = porSetor[x.secTxt] || []).push(x));
  for (const txt of Object.keys(porSetor)) {
    const l = porSetor[txt];
    const esc = await askEscolha(
      'Setor "' + txt + '" não existe no sistema (' + l.length + ' pessoa' + (l.length === 1 ? '' : 's') + ': ' + nomes(l) + ').\n\nEm qual setor colocar?',
      [...Object.keys(SECTORS).map((k) => [k, SECTORS[k]]), ['__nao', 'Não importar essas pessoas']],
    );
    if (esc === null) return false;
    if (esc === '__nao') {
      res.warn.push(l.length + ' pessoa(s) do setor "' + txt + '" não importada(s)');
      continue;
    }
    l.forEach((x) => {
      let post = null,
        postoNovo = '';
      if (x.postTxt) {
        const m = mapPost(esc, x.postTxt);
        if (m) post = m;
        else postoNovo = x.postTxt;
      } else if (esc === 'frente-caixa') post = { station: 'caixa', pdv: 0 };
      (res.bySector[esc] = res.bySector[esc] || []).push({ name: x.name, post, restricted: x.restricted, postoNovo });
    });
  }
  /* 2º postos desconhecidos, por setor */
  for (const sec of Object.keys(res.bySector)) {
    const pend = {};
    res.bySector[sec].forEach((x) => x.postoNovo && (pend[x.postoNovo] = pend[x.postoNovo] || []).push(x));
    for (const txt of Object.keys(pend)) {
      const l = pend[txt],
        nome = nomeBonito(txt);
      const esc = await askEscolha(
        'Posto "' + nome + '" não existe em ' + SECTORS[sec] + ' (' + l.length + ' pessoa' + (l.length === 1 ? '' : 's') + ': ' + nomes(l) + ').\n\nO que fazer?',
        [['__novo', 'Criar o posto "' + nome + '"'], ...postosDoSetor(sec).map((k) => [k, 'Colocar em ' + (POST_NAMES[k] || k)]), ['__indef', 'Deixar como "Não definido" (ajusto depois)']],
      );
      if (esc === null) return false;
      const k = esc === '__novo' ? criaPosto(sec, nome) : esc === '__indef' ? criaPosto(sec, 'Não definido') : esc;
      l.forEach((x) => {
        x.post = { station: k };
        delete x.postoNovo;
      });
    }
  }
  return true;
}
/* build 259: importar planilha casando pelo NOME (não pela posição). Antes a planilha regravava a lista na ordem dela e
   as escalas ficavam no lugar antigo — as pessoas trocavam de folga/PDV entre si e as semanas travadas também mudavam.
   Agora: quem já existe fica no mesmo lugar com a escala dela; nome parecido (ex.: Kauanny/Kauany) só atualiza o nome;
   quem é novo entra no fim; quem não veio na planilha NÃO é tirado (só avisa); semana travada não muda (só o nome). */
const normNome = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
const ehVaga = (r) => !r || !r.name || /^Colaboradora \d+$/.test(r.name);
function planoImportacao(sec, L) {
  const orig = state.selectedSector;
  state.selectedSector = sec;
  const r = roster(),
    weeks = sector().weeks;
  let base = 0;
  r.forEach((x, i) => !ehVaga(x) && (base = i + 1));
  const usados = new Set(),
    acha = (x) => {
      const n = normNome(x.name),
        tk = n.split(' ');
      let i = r.findIndex((y, k) => k < base && !usados.has(k) && !ehVaga(y) && normNome(y.name) === n);
      if (i < 0 && tk.length > 1)
        i = r.findIndex((y, k) => {
          if (k >= base || usados.has(k) || ehVaga(y)) return false;
          const t2 = normNome(y.name).split(' ');
          return t2[0] === tk[0] && t2[t2.length - 1] === tk[tk.length - 1];
        });
      return i;
    };
  const casa = [],
    novos = [];
  L.forEach((x) => {
    const i = acha(x);
    if (i >= 0) {
      usados.add(i);
      casa.push({ i, x, renomeia: r[i].name !== x.name ? r[i].name : null });
    } else novos.push(x);
  });
  const fora = r.slice(0, base).map((y, i) => (!ehVaga(y) && !usados.has(i) ? y.name : null)).filter(Boolean),
    travadas = weeks.map((w, wi) => (w.travada || w.realizada || w.cadTravado ? wi + 1 : 0)).filter(Boolean),
    curtas = weeks.map((w, wi) => (!(w.travada || w.realizada || w.cadTravado) && novos.length && w.employees.length < base ? wi + 1 : 0)).filter(Boolean);
  state.selectedSector = orig;
  return { sec, base, casa, novos, fora, travadas, curtas, cad: weeks.some((w) => w.cadTravado) };
}
function textoPlanoImportacao(pl) {
  const nm = SECTORS[pl.sec],
    lst = (a) => a.slice(0, 8).join(', ') + (a.length > 8 ? ' e mais ' + (a.length - 8) : ''),
    sem = (a) => (a.length === 1 ? 'Semana ' + a[0] : 'Semanas ' + a.join(', '));
  const l = ['— ' + nm + ' —', pl.casa.length + ' já estão no app e continuam com a escala delas.'];
  if (pl.novos.length) l.push('Entram ' + pl.novos.length + ' novas: ' + lst(pl.novos.map((x) => x.name)) + '.');
  const ren = pl.casa.filter((c) => c.renomeia);
  if (ren.length && pl.cad) l.push('🔒 Cadastro travado: os nomes ficam como estão no app.');
  else if (ren.length) l.push('Nome atualizado: ' + lst(ren.map((c) => c.renomeia + ' → ' + c.x.name)) + '.');
  if (pl.fora.length) l.push('⚠ NÃO vieram na planilha (continuam no app; tire à mão se saíram): ' + lst(pl.fora) + '.');
  if (pl.travadas.length) l.push('🔒 ' + sem(pl.travadas) + ' travada' + (pl.travadas.length > 1 ? 's' : '') + ': não muda nada (com o cadastro travado, nem o nome).');
  if (pl.curtas.length) l.push('⚠ ' + sem(pl.curtas) + ' tem menos ativas que a lista: as novas não entram nela (aumente a quantidade lá se precisar).');
  return l.join('\n');
}
function aplicarPlanilha(res) {
  const orig = state.selectedSector,
    secs = Object.keys(res.bySector);
  secs.forEach((sec) => {
    const L = res.bySector[sec].slice(0, 50),
      pl = planoImportacao(sec, L);
    state.selectedSector = sec;
    const weeks = sector().weeks,
      r = roster();
    state.undo = {
      ...(state.undo || {}),
      [sec]: { at: new Date().toISOString(), weeks: clone(weeks), roster: clone(r) },
    };
    const livre = (w) => !(w.travada || w.realizada || w.cadTravado);
    /* quem já existe: nome, posto e restrição (posto/restrição só nas semanas não travadas) */
    /* com alguma semana de cadastro travado, a ficha (nome, posto, restrição) de quem já existe não muda */
    const algumaCad = weeks.some((w) => w.cadTravado);
    pl.casa.forEach(({ i, x }) => {
      if (algumaCad) return;
      r[i].name = x.name;
      r[i].restricted = x.restricted;
      if (x.post) r[i].station = x.post.station;
      weeks.forEach((w) => {
        const e = w.employees[i];
        if (!e || w.cadTravado) return;
        e.name = x.name;
        if (w.travada && w.travada.foto && w.travada.foto.emp && w.travada.foto.emp[i]) w.travada.foto.emp[i].name = x.name;
        if (!livre(w)) return;
        e.restricted = x.restricted;
        if (x.post) {
          e.station = x.post.station;
          if (x.post.station === 'caixa' && x.post.pdv) e.pdv = Math.min(w.pdvCount, x.post.pdv);
        }
      });
    });
    /* novas: no fim da lista; entram nas semanas não travadas que já têm todo mundo */
    pl.novos.forEach((x, t) => {
      const j = pl.base + t;
      if (j >= 50) return;
      r[j] = { ...(r[j] || {}), name: x.name, restricted: x.restricted, station: x.post ? x.post.station : stationOk(null, j + 1) };
      delete r[j].aus;
    });
    weeks.forEach((w, wi) => {
      if (!livre(w) || !pl.novos.length || w.employees.length < pl.base) return;
      pl.novos.forEach((x, t) => {
        const j = pl.base + t;
        if (j >= 50) return;
        while (w.employees.length <= j) w.employees.push(worker(w.employees.length + 1, w.shifts.length));
        const e = w.employees[j];
        e.name = x.name;
        e.restricted = x.restricted;
        if (x.post) {
          e.station = x.post.station;
          if (x.post.station === 'caixa' && x.post.pdv) e.pdv = Math.min(w.pdvCount, x.post.pdv);
        }
      });
      w.activeCount = Math.max(w.activeCount, w.employees.length);
      w.rotation = rotation(w.activeCount, w.shifts.length);
    });
    normalize();
  });
  state.selectedSector = secs.includes(orig) ? orig : secs[0];
  state.selectedWeek = 0;
  const msg =
    'Planilha importada: ' +
    secs.map((s) => SECTORS[s] + ' (' + res.bySector[s].length + ')').join(', ') +
    '. Quem já estava no app ficou com a escala dela; as novas entraram no fim da lista; semanas travadas não mudaram. Dá para desfazer na aba Gerar.' +
    (res.warn.length ? ' Avisos: ' + res.warn.slice(0, 5).join('; ') + (res.warn.length > 5 ? '…' : '') + '.' : '');
  state.notice = msg;
  render();
  toast('Planilha importada.', true);
}
async function importarPlanilha(file) {
  try {
    let sheets;
    if (/\.csv$/i.test(file.name)) {
      const b = await file.arrayBuffer();
      let t;
      try {
        t = new TextDecoder('utf-8', { fatal: true }).decode(b);
      } catch (_) {
        t = new TextDecoder('windows-1252').decode(b);
      }
      sheets = [{ name: '', rows: parseCsv(t.replace(/^﻿/, '')) }];
    } else if (/\.xlsx$/i.test(file.name)) sheets = await readXlsx(await file.arrayBuffer());
    else {
      toast('Use um arquivo .xlsx ou .csv (se for .xls, salve como .xlsx).');
      return;
    }
    const res = planilhaParaLista(sheets),
      regrasAntes = clone((state.settings && state.settings.rules) || {}),
      volta = () => {
        state.settings.rules = regrasAntes;
        registraPostos();
        render();
      };
    if (!(await resolvePendencias(res))) return volta();
    const secs = Object.keys(res.bySector);
    if (!secs.length) {
      toast('Não encontrei colaboradoras na planilha. Use as colunas Nome, Setor e Posto.');
      return;
    }
    /* build 259: alerta com o que vai acontecer em cada setor antes de importar */
    const planos = secs.map((s) => planoImportacao(s, res.bySector[s].slice(0, 50)));
    if (
      !(await askConfirm(
        '⚠ ATENÇÃO: importar planilha de funcionárias\n\n' +
          planos.map(textoPlanoImportacao).join('\n\n') +
          '\n\nNinguém é tirado e ninguém troca de escala. Dá para desfazer na aba Gerar.' +
          (res.warn.length ? '\n\nAvisos da planilha:\n- ' + res.warn.slice(0, 6).join('\n- ') : '') +
          '\n\nContinuar com a importação?',
      ))
    )
      return volta();
    aplicarPlanilha(res);
  } catch (err) {
    console.error(err);
    toast('Não consegui ler a planilha. Confira se é um .xlsx ou .csv válido.');
  }
}
async function baixarModelo() {
  const rows = [
      ['Nome', 'Setor', 'Posto', 'Estudante/Mãe (sim ou vazio)'],
      ['Maria Souza', 'Frente de Caixa', 'Operadora Caixa', ''],
      ['Ana Lima', 'Frente de Caixa', 'Fiscal', ''],
      ['João Silva', 'Açougue e Frios', 'Frios', ''],
      ['Paula Reis', 'Padaria', 'Limpeza', 'sim'],
    ],
    text = '\uFEFF' + rows.map((r) => r.join(';')).join('\r\n');
  try {
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) {
      await d.save({ filename: 'modelo-colaboradoras.csv', data: text });
      return;
    }
  } catch (err) {
    if (err && err.code === 'declined') return;
  }
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' }),
    a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'modelo-colaboradoras.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'xlsxFile' && e.target.files[0]) {
    if (/\.(txt|afd)$/i.test(e.target.files[0].name) && window.afdImportar) window.afdImportar(e.target.files[0]);
    else importarPlanilha(e.target.files[0]);
    e.target.value = '';
  }
});
document.addEventListener('click', (e) => {
  if (e.target.closest('#modelButton')) baixarModelo();
});
/* ===== análise de folgas: cobertura por dia, turno e posto, e o que acontece se mais 1 folgar ===== */
/* ===== resumo do ciclo (4 semanas) por colaboradora: domingos, folgas, dias e horas ===== */
function resumoCiclo() {
  const weeks = sector().weeks,
    n = weeks[0].employees.length;
  return Array.from({ length: n }, (_, i) => {
    const r = { name: weeks[0].employees[i].name, domT: 0, domF: 0, folgas: 0, dias: 0, min: 0, aus: 0, ausDom: 0, seq: 0 };
    let run = 0;
    weeks.forEach((w, wi) => {
      const e = w.employees[i];
      if (!e) return;
      DAYS.forEach((d) => {
        const a = ausente(e, d[0], wi),
          t = worksOn(e, d[0], wi);
        if (a && a.tipo === 'entra') return; /* ainda não tinha entrado */
        if (a && a.tipo === 'saiu') {
          /* build 275: saiu da escala não conta como férias */
          if (!r.saiuEm) r.saiuEm = a.de;
          return;
        }
        if (a) {
          r.aus++;
          if (d[0] === 'domingo') r.ausDom++;
        }
        else if (d[0] === 'domingo') t ? r.domT++ : closedDay('domingo', wi) || r.domF++;
        else if (e.offDays.includes(d[0]) && !closedDay(d[0], wi)) r.folgas++;
        if (t) {
          r.dias++;
          run++;
          r.seq = Math.max(r.seq, run);
        } else run = 0;
      });
      r.min += weekMin(e, w, wi);
    });
    return r;
  });
}
function renderResumo() {
  const el = document.getElementById('resumoCiclo');
  if (!el) return;
  const L = resumoCiclo(),
    six = week().model === '6x1',
    lim = six ? 7 : 6;
  const rows = L.map(
    (r) =>
      `<tr><th class="oa-row">${escape(r.name)}${r.saiuEm ? ` <small class="saiu-tag">saiu em ${brData(r.saiuEm).slice(0, 5)}</small>` : ''}</th><td data-label="Domingos trabalhados">${r.domT}</td><td data-label="Domingos de folga" class="${r.domF + r.ausDom < 2 && !r.saiuEm ? 'oa-bad' : ''}">${r.domF}</td><td data-label="Folgas na semana">${r.folgas}</td><td data-label="Dias trabalhados">${r.dias}</td><td data-label="Horas no ciclo">${hm(r.min)}</td><td data-label="Média por semana">${hm(Math.round(r.min / 4))}</td><td data-label="Maior sequência (dias)" class="${r.seq > lim ? 'oa-bad' : ''}">${r.seq}</td><td data-label="Férias / atestado">${r.aus || '—'}</td></tr>`,
  ).join('');
  el.innerHTML = `<div class="section-heading"><div><p class="eyebrow">RESUMO DO CICLO</p><h2>Resumo por colaboradora</h2><p>${short(date('domingo', 0))} a ${short(date('sábado', 3))} · 4 semanas de ${SECTORS[state.selectedSector]}. Em vermelho: menos de 2 domingos de folga no mês ou mais de ${lim} dias seguidos de trabalho.</p></div></div><div class="table-wrap"><table class="oa-table resumo-table"><thead><tr><th>Colaboradora</th><th>Domingos trabalhados</th><th>Domingos de folga</th><th>Folgas na semana</th><th>Dias trabalhados</th><th>Horas no ciclo</th><th>Média por semana</th><th>Maior sequência (dias)</th><th>Dias de férias / atestado</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* ===== Rascunho de folgas: no modo ajuste, + e − só mudam a QUANTIDADE desejada de folgas por posto/turno/dia (livre).
   Os erros aparecem na hora; "Aplicar" redistribui as folgas das pessoas para bater com o rascunho. ===== */
let rascunho = null;
const chaveRasc = () => state.selectedSector + '/' + state.selectedWeek;
function gruposFolga(w = week(), wi = state.selectedWeek) {
  const emps = w.employees.filter((e) => !foraSemana(e, wi)),
    out = [];
  if (hasPosts())
    postKeys().forEach((k) =>
      w.shifts.forEach((s, i) => {
        const mem = emps.filter((e) => e.station === k && e.shift === i);
        if (mem.length) out.push({ g: 'pt:' + k + ':' + i, rot: (POST_NAMES[k] || k) + ' · ' + s.name, mem });
      }),
    );
  else
    w.shifts.forEach((s, i) => {
      const mem = emps.filter((e) => e.shift === i);
      if (mem.length) out.push({ g: 't:' + i, rot: s.name, mem });
    });
  return out;
}
const diasUteis = (wi = state.selectedWeek) => DAYS.filter((d) => d[0] !== 'domingo' && !diaFeriado(d[0], wi));
/* dias da semana que já vieram do ponto (já aconteceram): as folgas desses dias não mudam */
function diasDoPonto(wi = state.selectedWeek) {
  const w = sector().weeks && sector().weeks[wi];
  if (!w || !w.realizada) return [];
  const r = sector().realizado && sector().realizado[ymd(date('domingo', wi))],
    c = (r && r.cobertos) || [];
  return DAYS.map((d) => d[0]).filter((d) => c.includes(ymd(date(d, wi))));
}
/* quantas folgas de seg-sáb a pessoa tem que ter: com férias/atestado em parte da semana, as que ela já tem fora do afastamento */
const folgasDaPessoa = (e, dias, wi = state.selectedWeek) =>
  ausSemana(e, wi) ? dias.filter((d) => !ausente(e, d[0], wi) && !worksOn(e, d[0], wi)).length : Math.min(offLimit(e), dias.length);
const folgaReal = (mem, dk, wi = state.selectedWeek) => mem.filter((e) => !worksOn(e, dk, wi)).length;
function rascAtivo() {
  if (!rascunho || rascunho.chave !== chaveRasc()) return null;
  const gs = gruposFolga();
  /* equipe mudou (gente entrou/saiu do grupo): o rascunho perde o sentido */
  if (gs.length !== Object.keys(rascunho.g).length || gs.some((x) => !rascunho.g[x.g] || rascunho.g[x.g].ids.join() !== x.mem.map((e) => e.id).join())) {
    rascunho = null;
    return null;
  }
  return rascunho;
}
function rascIniciar() {
  const g = {};
  gruposFolga().forEach((x) => {
    const v = {};
    diasUteis().forEach((d) => (v[d[0]] = folgaReal(x.mem, d[0])));
    g[x.g] = { ids: x.mem.map((e) => e.id), v };
  });
  rascunho = { chave: chaveRasc(), g };
  return rascunho;
}
/* quantas folgas de seg-sáb o grupo precisa ter; quem está de férias/atestado num dia já conta como folga daquele dia */
function rascInfo(x, wi = state.selectedWeek) {
  const dias = diasUteis(wi),
    ausDia = {},
    fixoDia = {};
  const ponto = diasDoPonto(wi);
  dias.forEach((d) => {
    ausDia[d[0]] = x.mem.filter((e) => ausente(e, d[0], wi)).length;
    fixoDia[d[0]] = x.mem.filter((e) => !ausente(e, d[0], wi) && e.offDays.includes(d[0]) && (travada(e, d[0]) || ponto.includes(d[0]))).length;
  });
  const precisa = x.mem.reduce((t, e) => t + dias.filter((d) => ausente(e, d[0], wi)).length + folgasDaPessoa(e, dias, wi), 0);
  return { dias, ausDia, fixoDia, precisa, ponto };
}
/* bloqueiam o Aplicar: conta de folgas errada ou impossível. Posto sem ninguém num dia é só alerta (falta gente mesmo) */
function rascAvisos() {
  const r = rascAtivo();
  if (!r) return [];
  const out = [];
  gruposFolga().forEach((x) =>
    diasUteis().forEach((d) => {
      if (String(x.g).startsWith('pt:') && podeVazio(String(x.g).split(':')[1])) return;
      if ((r.g[x.g].v[d[0]] || 0) >= x.mem.length) out.push(x.rot + ' em ' + d[0] + ': ninguém trabalhando (vai faltar gente nesse dia).');
    }),
  );
  return out;
}
function rascErros() {
  const r = rascAtivo();
  if (!r) return [];
  const out = [];
  gruposFolga().forEach((x) => {
    const v = r.g[x.g].v,
      inf = rascInfo(x),
      soma = inf.dias.reduce((t, d) => t + (v[d[0]] || 0), 0);
    if (soma !== inf.precisa)
      out.push(x.rot + ': ' + soma + ' folga' + (soma === 1 ? '' : 's') + ' de segunda a sábado, mas precisa de ' + inf.precisa + ' (' + (soma < inf.precisa ? 'faltam ' + (inf.precisa - soma) : 'sobram ' + (soma - inf.precisa)) + ').');
    inf.ponto.forEach((dk) => {
      const real = folgaReal(x.mem, dk);
      if (inf.dias.some((d) => d[0] === dk) && (v[dk] || 0) !== real)
        out.push(x.rot + ' em ' + dk + ': esse dia já aconteceu (veio do ponto), ficam ' + real + ' de folga.');
    });
    inf.dias.forEach((d) => {
      const n = v[d[0]] || 0;
      if (n < inf.ausDia[d[0]] + inf.fixoDia[d[0]])
        out.push(x.rot + ' em ' + d[0] + ': no mínimo ' + (inf.ausDia[d[0]] + inf.fixoDia[d[0]]) + ' de folga (férias/atestado ou folga fixa nesse dia).');
    });
    /* cada pessoa folga no máximo 1 vez por dia: com poucas pessoas não dá para concentrar tudo em poucos dias */
    inf.dias.forEach((d) => {
      const n = (v[d[0]] || 0) - inf.ausDia[d[0]];
      const cabe = x.mem.filter((e) => !ausente(e, d[0]) && folgasDaPessoa(e, inf.dias) > 0).length;
      if (n > cabe) out.push(x.rot + ' em ' + d[0] + ': ' + (v[d[0]] || 0) + ' de folga não cabe (só ' + (cabe + inf.ausDia[d[0]]) + ' pessoa(s) podem folgar nesse dia).');
    });
  });
  return out;
}
/* maior sequência de dias trabalhados da pessoa i com estas folgas na semana wi, contando antes e depois da semana */
function seqComFolgas(e, wi, folgas) {
  const weeks = sector().weeks,
    i = weeks[wi].employees.indexOf(e);
  let antes = 0;
  for (let k = wi - 1, para = false; k >= 0 && !para; k--) {
    const o = weeks[k].employees[i];
    for (let d = DAYS.length - 1; d >= 0; d--) {
      if (o && worksOn(o, DAYS[d][0], k)) antes++;
      else {
        para = true;
        break;
      }
    }
  }
  if (antes === 7 * wi) antes += diasAntesDoCiclo(i);
  let depois = 0;
  for (let k = wi + 1, para = false; k < weeks.length && !para; k++) {
    const o = weeks[k].employees[i];
    for (let d = 0; d < DAYS.length; d++) {
      if (o && worksOn(o, DAYS[d][0], k)) depois++;
      else {
        para = true;
        break;
      }
    }
  }
  const trab = DAYS.map((d) => !closedDay(d[0], wi) && !ausente(e, d[0], wi) && (d[0] === 'domingo' ? e.sundayWork : !folgas.has(d[0])));
  let run = antes,
    max = 0;
  trab.forEach((t) => {
    run = t ? run + 1 : 0;
    max = Math.max(max, run);
  });
  return Math.max(max, run + depois);
}
function melhoraSequencias(P, dias, wi, pode) {
  const lim = maxSeguidos(wi),
    orig = P.map((p) => new Set(p.e.offDays.filter((d) => dias.includes(d)))),
    todas = (p) => new Set([...p.fixos, ...p.tem]);
  const custo = (k) => {
    const sq = seqComFolgas(P[k].e, wi, todas(P[k]));
    let mud = 0;
    P[k].tem.forEach((d) => !orig[k].has(d) && mud++);
    return Math.max(0, sq - lim) * 1000 + mud * 10 + sq * sq * 0.01;
  };
  for (let volta = 0, melhorou = true; melhorou && volta < 50; volta++) {
    melhorou = false;
    for (let a = 0; a < P.length; a++)
      for (let b = 0; b < P.length; b++) {
        if (a === b) continue;
        for (const da of [...P[a].tem])
          for (const db of [...P[b].tem]) {
            if (da === db || P[a].tem.has(db) || P[b].tem.has(da) || !pode(P[a], db) || !pode(P[b], da)) continue;
            const antes = custo(a) + custo(b);
            P[a].tem.delete(da);
            P[a].tem.add(db);
            P[b].tem.delete(db);
            P[b].tem.add(da);
            if (custo(a) + custo(b) < antes - 1e-9) melhorou = true;
            else {
              P[a].tem.delete(db);
              P[a].tem.add(da);
              P[b].tem.delete(da);
              P[b].tem.add(db);
            }
          }
      }
  }
}
/* distribui as folgas: mantém o que já está certo e completa por caminhos de aumento (fluxo), sem mexer em folga fixa nem em quem tem férias/atestado */
function rascAplicar() {
  const r = rascAtivo();
  if (!r) return toast('Nada para aplicar.', true);
  if (week().travada) return toast('Semana ' + (state.selectedWeek + 1) + ' está travada 🔒: destrave para aplicar as folgas.');
  const err = rascErros();
  if (err.length) return toast('Erro: corrija antes de aplicar — ' + err[0]);
  const w = week(),
    wi = state.selectedWeek;
  const planos = [];
  for (const x of gruposFolga()) {
    const v = r.g[x.g].v,
      inf = rascInfo(x),
      dias = inf.dias.map((d) => d[0]);
    /* todo mundo entra, inclusive quem tem férias/atestado em parte da semana (só nos dias fora do afastamento);
       folga fixa e folga de dia que já veio do ponto não mudam */
    const livres = x.mem;
    const need = {};
    dias.forEach((d) => (need[d] = (v[d] || 0) - inf.ausDia[d] - inf.fixoDia[d]));
    const P = livres.map((e) => {
      const fixos = e.offDays.filter((d) => dias.includes(d) && !ausente(e, d, wi) && (travada(e, d) || inf.ponto.includes(d)));
      return { e, fixos, q: Math.max(0, folgasDaPessoa(e, inf.dias, wi) - fixos.length), tem: new Set() };
    });
    const pode = (p, d) => !p.fixos.includes(d) && !closedDay(d, wi) && !ausente(p.e, d, wi) && !inf.ponto.includes(d);
    /* 1º: mantém as folgas atuais que cabem */
    P.forEach((p) =>
      p.e.offDays.forEach((d) => {
        if (dias.includes(d) && pode(p, d) && p.tem.size < p.q && need[d] > 0) {
          p.tem.add(d);
          need[d]--;
        }
      }),
    );
    /* 2º: completa com caminhos de aumento (troca em cadeia quando precisa) */
    const aumenta = (pi, visto) => {
      const p = P[pi];
      for (const d of dias) {
        if (!pode(p, d) || p.tem.has(d) || visto.has(d)) continue;
        visto.add(d);
        if (need[d] > 0) {
          p.tem.add(d);
          need[d]--;
          return true;
        }
        for (let j = 0; j < P.length; j++)
          if (j !== pi && P[j].tem.has(d)) {
            P[j].tem.delete(d);
            if (aumenta(j, visto)) {
              p.tem.add(d);
              return true;
            }
            P[j].tem.add(d);
          }
      }
      return false;
    };
    for (let pi = 0; pi < P.length; pi++) while (P[pi].tem.size < P[pi].q) if (!aumenta(pi, new Set())) break;
    if (P.some((p) => p.tem.size < p.q) || dias.some((d) => need[d] !== 0))
      return toast('Erro: não consegui montar as folgas de ' + x.rot + ' com essas quantidades (cada pessoa só folga 1 vez por dia). Mude os números e tente de novo.');
    /* 3º: escolhe QUEM muda olhando os dias seguidos (com o fim da semana anterior e o começo da seguinte):
       troca folgas entre duas pessoas do grupo (as quantidades por dia não mudam) enquanto diminuir a sequência acima do limite;
       no empate, mexe em quem tem mais folga de dias (sequência menor) e muda o mínimo possível */
    melhoraSequencias(P, dias, wi, pode);
    planos.push(P);
  }
  snapDesfazer();
  const ord = (s) => DAYS.findIndex((d) => d[0] === s);
  planos.forEach((P) =>
    P.forEach((p) => {
      const fora = p.e.offDays.filter((d) => !diasUteis(wi).some((y) => y[0] === d));
      p.e.offDays = [...new Set([...fora, ...p.fixos, ...p.tem])].sort((a, b) => ord(a) - ord(b));
    }),
  );
  if (hasPdv()) assignPdvs(w, wi, true);
  rascunho = null;
  render();
  atualizaDesfazer();
  const seqs = compliance().filter((x) => /dias seguidos/.test(x.text) && (x.weeks || []).includes(wi));
  if (seqs.length) toast('Folgas aplicadas na Semana ' + (wi + 1) + ', mas com essas quantidades não deu para evitar dias seguidos acima do limite: ' + seqs[0].text.split(';')[0] + '. Mude os números ou use Desfazer.');
  else toast('Folgas aplicadas na Semana ' + (wi + 1) + ' conforme as quantidades (escolhi quem muda para ninguém passar do limite de dias seguidos). Se não gostou, use Desfazer.', true);
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('#rascAplicar,#rascDescartar');
  if (!t) return;
  if (t.id === 'rascAplicar') rascAplicar();
  else {
    rascunho = null;
    render();
    toast('Alterações descartadas.', true);
  }
});
function rascPainel() {
  const r = rascAtivo();
  if (!r) return '<p class="rasc-bar">Use <b>+</b> e <b>−</b> nas células para montar as quantidades de folga. Depois clique em <b>Aplicar</b>.</p>';
  const err = rascErros(),
    av = rascAvisos();
  return `<div class="rasc-bar ${err.length ? 'tem-erro' : av.length ? 'tem-aviso' : 'ok'}"><div class="rasc-msgs">${err.length ? `<ul class="rasc-erros">${err.map((x) => '<li>' + escape(x) + '</li>').join('')}</ul>` : `<p><b>Quantidades conferidas.</b> ${av.length ? 'Dá para aplicar, mas atenção:' : 'Clique em Aplicar para refazer as folgas da semana.'}</p>`}${av.length ? `<ul class="rasc-avisos">${av.map((x) => '<li>' + escape(x) + '</li>').join('')}</ul>` : ''}</div><div class="rasc-acoes"><button type="button" class="button outline" id="rascDescartar">Descartar</button><button type="button" class="button" id="rascAplicar" ${err.length ? 'disabled title="Corrija os erros em vermelho primeiro"' : ''}>Aplicar alterações</button></div></div>`;
}
function renderOffAnalysis() {
  const el = document.getElementById('offAnalysis');
  if (!el) return;
  const w = week(),
    wi = state.selectedWeek,
    emps = w.employees.filter((e) => !foraSemana(e, wi)),
    N = emps.length;
  const works = (e, d) => worksOn(e, d[0], wi),
    closed = (d) => closedDay(d[0], wi);
  const cls = (n) => (n <= 1 ? 'crit' : n === 2 ? 'warn' : 'ok');
  /* a célula mostra a QUANTIDADE DE FOLGAS do grupo naquele dia (e quantas trabalham); a cor segue quem trabalha */
  const R = modoAjuste ? rascAtivo() : null,
    pontoDias = diasDoPonto(wi);
  /* folgas do grupo no dia: do rascunho (se houver) ou da escala */
  const offDe = (mem, d, g) => {
    if (R && d[0] !== 'domingo') {
      const ks = g && R.g[g] ? [g] : Object.keys(R.g).filter((k) => R.g[k].ids.some((id) => mem.some((e) => e.id === id)));
      if (ks.length && ks.every((k) => R.g[k].ids.every((id) => mem.some((e) => e.id === id)))) return ks.reduce((t, k) => t + (R.g[k].v[d[0]] || 0), 0);
    }
    return mem.length - mem.filter((e) => works(e, d)).length;
  };
  const cell = (mem, d, attrs, g) => {
    if (closed(d)) return '<td class="oa-closed">Fechado</td>';
    if (!mem.length) return '<td class="oa-closed">—</td>';
    const real = mem.length - mem.filter((e) => works(e, d)).length,
      off = offDe(mem, d, g),
      trab = mem.length - off,
      mudou = R && off !== real;
    return `<td class="oa-${trab <= 0 && R ? 'crit' : cls(trab)}${mudou ? ' oa-draft' : ''}"><b>${off}</b><small>${trab} trabalhando${mudou ? ' · era ' + real : ''}</small>${modoAjuste && attrs && d[0] !== 'domingo' ? (pontoDias.includes(d[0]) ? '<small class="oa-ponto">já aconteceu (ponto)</small>' : ctlBtns(attrs, true)) : ''}</td>`;
  };
  const dayHead = '<th></th>' + DAYS.map((d) => `<th>${d[1]}<small>${short(date(d[0]))}</small></th>`).join('');
  const total = DAYS.map((d) => (closed(d) ? null : N - offDe(emps, d)));
  const offN = DAYS.map((d, i) => (total[i] === null ? null : N - total[i]));
  const movRow = `<tr><th class="oa-row">Movimento esperado<small>editável em Gerar</small></th>${DAYS.map((d) => `<td class="oa-mov oa-mov-${movement()[d[0]]}">${movLabel(d[0])}</td>`).join('')}</tr>`;
  const totalRow = `<tr class="oa-total"><th class="oa-row">Total<small>${N} colab.</small></th>${DAYS.map((d, i) => (closed(d) ? '<td class="oa-closed">Fechado</td>' : `<td class="oa-${total[i] < Math.ceil(N * 0.5) ? 'warn' : 'ok'}"><b>${total[i]}</b><small>${offN[i]} de folga</small></td>`)).join('')}</tr>`;
  // por posto
  const posts = hasPosts()
    ? postKeys()
        .map((k) => ({ k, mem: emps.filter((e) => e.station === k) }))
        .filter((p) => p.mem.length)
    : [];
  const grpAttrs = (g, d) => `data-oa="dia" data-g="${g}" data-day="${d[0]}"`;
  const linhaTurno = (mem, s, i, rotulo, g) =>
    `<tr><th class="oa-row"><i class="shift-pill" style="background:${s.color}"></i>${rotulo}<small>${s.name} · ${s.start}–${s.end} · ${mem.length} colab.</small></th>${DAYS.map((d) => cell(mem, d, grpAttrs(g, d), g)).join('')}</tr>`;
  const unified = posts.length
    ? posts
        .map((q) => {
          /* turnos por posto: o quadro do posto só lista os turnos dele */
          const rows = w.shifts.map((s, i) => (s.posto && s.posto !== q.k ? '' : linhaTurno(q.mem.filter((e) => e.shift === i), s, i, escape(POST_NAMES[q.k]), 'pt:' + q.k + ':' + i))).join('');
          const tot = `<tr class="oa-subtotal"><th class="oa-row">${escape(POST_NAMES[q.k])} · todos os turnos<small>${q.mem.length} colab.</small></th>${DAYS.map((d) => cell(q.mem, d, modoAjuste ? null : grpAttrs('p:' + q.k, d))).join('')}</tr>`;
          return `<tr class="oa-grp"><th colspan="8">${escape(POST_NAMES[q.k])}</th></tr>` + rows + tot;
        })
        .join('')
    : w.shifts.map((s, i) => linhaTurno(emps.filter((e) => e.shift === i), s, i, escape(s.name), 't:' + i)).join('');
  // quem folga
  const whoRows = DAYS.map((d, i) => {
    if (closed(d)) return `<tr><th class="oa-row">${d[1]} ${short(date(d[0]))}</th><td>Fechado (feriado)</td></tr>`;
    const off = emps.filter((e) => !works(e, d));
    return `<tr><th class="oa-row">${d[1]} ${short(date(d[0]))}<small>${off.length} de folga</small></th><td>${off.length ? off.map((e) => escape(e.name) + (hasPosts() ? ' <small>(' + escape(POST_NAMES[e.station] || '') + ')</small>' : '')).join(', ') : '—'}</td></tr>`;
  }).join('');
  // observações
  const obs = [],
    weekdays = DAYS.map((d, i) => ({ d, i })).filter((x) => x.d[0] !== 'domingo' && total[x.i] !== null);
  if (weekdays.length) {
    const mn = weekdays.reduce((a, b) => (total[b.i] < total[a.i] ? b : a)),
      mx = weekdays.reduce((a, b) => (total[b.i] > total[a.i] ? b : a));
    obs.push(
      `Dia com menos gente: <b>${mn.d[0]}</b> (${total[mn.i]} trabalhando, ${offN[mn.i]} de folga). Dia com mais gente: <b>${mx.d[0]}</b> (${total[mx.i]}).`,
    );
    if (total[mx.i] - total[mn.i] > 2)
      obs.push(
        `As folgas estão desiguais: <b>${mn.d[0]}</b> tem ${total[mx.i] - total[mn.i]} pessoas a menos que <b>${mx.d[0]}</b>. Mover uma folga de ${mn.d[0]} para ${mx.d[0]} equilibra a semana.`,
      );
    const lowShare = weekdays.filter((x) => offN[x.i] > N / 3);
    if (lowShare.length)
      obs.push(
        `Mais de um terço da equipe folga em: ${lowShare.map((x) => x.d[0] + ' (' + offN[x.i] + ')').join(', ')}.`,
      );
  }
  const SAB = DAYS.find((d) => d[0] === 'sábado'),
    sat = emps.filter((e) => !works(e, SAB));
  if (!closed(SAB)) obs.push(`Folgas no sábado: <b>${sat.length}</b> de ${N}${evitaSabado() ? ' (o ideal é evitar o sábado)' : ''}.`);
  const si = DAYS.findIndex((d) => d[0] === "domingo");
  if (total[si] !== null) {
    const mn = sundayMin() || 0;
    obs.push(
      `Domingo: <b>${total[si]}</b> colaboradora(s) trabalhando` +
        (mn ? ` (mínimo sugerido ${mn})` : '') +
        `.${total[si] < mn ? ' <b>Abaixo do mínimo.</b>' : ''}`,
    );
  }
  posts.forEach((p) => {
    if (podeVazio(p.k)) return; /* posto liberado para ficar sem ninguém (aba Regras) */
    if (p.mem.length === 1)
      obs.push(`<b>${POST_NAMES[p.k]}</b> tem só 1 colaboradora: na folga dela o posto fica sem ninguém.`);
    else {
      const low = DAYS.filter(
        (d) => !closed(d) && d[0] !== 'domingo' && p.mem.filter((e) => works(e, d)).length <= 1,
      ).map((d) => d[0]);
      if (low.length) obs.push(`<b>${POST_NAMES[p.k]}</b> fica com 1 ou nenhuma pessoa em: ${low.join(', ')}.`);
    }
  });
  w.shifts.forEach((s, i) => {
    const mem = emps.filter((e) => e.shift === i),
      low = DAYS.filter(
        (d) => !closed(d) && d[0] !== 'domingo' && mem.length && mem.filter((e) => works(e, d)).length <= 1,
      ).map((d) => d[0]);
    if (low.length) obs.push(`${s.posto ? escape(POST_NAMES[s.posto] || s.posto) + ' · ' : ''}${escape(s.name)} fica com 1 ou nenhuma pessoa em: ${low.join(', ')}.`);
  });
  const perPerson = emps.filter((e) => !ausSemana(e, wi) && (w.model === '5x2' ? effOff(e, wi).length !== 2 : effOff(e, wi).length < 1)).length;
  if (perPerson) obs.push(`${perPerson} colaboradora(s) sem a quantidade de folgas do modelo ${w.model}.`);
  // conferência: cada colaboradora tem 2 folgas por semana no 5x2 (o domingo não trabalhado conta como folga)
  const per = emps.map((e) => ({
    e,
    n: DAYS.filter((d) => !closed(d) && !works(e, d)).length,
    hol: DAYS.filter((d) => closed(d)).length,
  }));
  const sumOff = per.reduce((t, x) => t + x.n, 0),
    expected = w.model === '5x2' ? 2 : null;
  const holN = DAYS.filter((d) => closed(d)).length;
  if (expected) {
    const bad = per.filter((x) => x.n !== expected);
    obs.push(
      `Conferência: ${N} colaboradoras × 2 folgas = <b>${2 * N}</b>; a soma das folgas da semana é <b>${sumOff}</b>.` +
        (sumOff === 2 * N && !bad.length ? ' Está certo (o domingo não trabalhado conta como uma das 2 folgas).' : '') +
        (bad.length ? ' Fora do padrão: ' + bad.map((x) => escape(x.e.name) + ' (' + x.n + ')').join(', ') + '.' : '') +
        (holN ? ' Feriado com loja fechada não entra nessa conta.' : ''),
    );
  } else {
    const bad = per.filter((x) => x.n !== 1);
    obs.push(
      `Conferência (6x1): cada semana (domingo a sábado) tem 1 folga por colaboradora; a soma das folgas desta semana é <b>${sumOff}</b> de ${N} esperadas (quem trabalha no domingo folga 1 dia útil; quem não trabalha tem o domingo como folga) .`.replace(' .', '.') +
        (bad.length ? ' Fora do padrão: ' + bad.map((x) => escape(x.e.name) + ' (' + x.n + ')').join(', ') + '.' : ''),
    );
  }
  if (w.model === '6x1')
    obs.push(
      '6x1 com a semana de domingo a sábado: cada semana tem 1 folga. Quem trabalha o domingo folga 1 dia útil; quem não trabalha, o domingo já é a folga. Na emenda entre semanas pode passar de 6 dias seguidos de trabalho; quando acontecer, o aviso aparece em Conformidade.',
    );
  if (!obs.length) obs.push('Sem pontos de atenção nesta semana.');
  el.innerHTML = `<div class="section-heading"><div><p class="eyebrow">ANÁLISE DE FOLGAS · SEMANA ${wi + 1}</p><h2>Quantidade de folgas por turno e posto</h2><p>Cada linha é um posto em um turno e mostra quantas colaboradoras estão de <b>folga</b> em cada dia (embaixo, quantas trabalham). Verde: 3 ou mais trabalhando; amarelo: 2; vermelho: 0 ou 1.</p></div><div class="op-head-actions"><button type="button" class="button ${modoAjuste ? 'secondary' : 'outline'} adj-toggle" data-ajuste>${modoAjuste ? 'Ajuste ligado: use + e − nas células' : 'Ajustar escala por aqui'}</button><button type="button" class="button outline" data-imprime="folgas" title="Imprime quem está de folga em cada dia da semana aberta (só este setor)">🖨 Imprimir folgas</button><button class="button outline" id="toggleOff" type="button" aria-expanded="true">Recolher configuração ▴</button></div></div>
  ${modoAjuste ? '<p class="oa-dica">Modo ajuste: em "Folgas por dia, posto e turno" o <b>+</b> e o <b>−</b> mudam livremente quantas pessoas folgam em cada dia (ex.: 2 na segunda no 1º turno e 4 no 2º). Nada muda na escala até você clicar em <b>Aplicar</b>; enquanto isso, os erros aparecem em vermelho logo acima da tabela. Em "Pessoas por posto e turno" o + e − continuam aplicando na hora e refazem o rodízio das 4 semanas.</p>' : ''}
  <div class="oa-obs"><h3>Pontos de atenção</h3><ul>${obs.map((o) => '<li>' + o + '</li>').join('')}</ul></div>
  <h3 class="oa-title">Folgas por dia, posto e turno</h3>${modoAjuste ? rascPainel() : ''}<div class="table-wrap"><table class="oa-table oa-unif"><thead><tr>${dayHead}</tr></thead><tbody>${movRow}${unified}${totalRow}</tbody></table></div>
  ${posts.length && w.shifts.some((s) => s.posto) ? pessoasPorPostoTurno(w, posts) : ''}${posts.length && !w.shifts.some((s) => s.posto) ? `<h3 class="oa-title">Pessoas por posto e turno</h3><div class="table-wrap"><table class="oa-table oa-turnos"><thead><tr><th></th>${w.shifts.map((s) => `<th>${escape(s.name)}<small>${horarioTurno(s)}</small></th>`).join('')}<th>Total</th></tr></thead><tbody>${posts.map((q) => `<tr><th class="oa-row">${POST_NAMES[q.k]}<small>${q.mem.length} colab.</small></th>${w.shifts.map((s, i) => { const n = q.mem.filter((e) => e.shift === i).length; const rg = postShiftsCustom(q.k); return `<td class="oa-${n ? 'ok' : 'warn'}"><b>${n}</b>${rg ? `<small>regra do rodízio: ${Math.floor(+rg[i]) || 0}</small>` : ''}${q.k === 'caixa' && hasPdv() ? `<small>máx. ${activePdvs(w).length} (PDVs)</small>` : ''}${modoAjuste ? ctlBtns(`data-oa="turno" data-post="${q.k}" data-turno="${i}"`) : ''}</td>`; }).join('')}<td><b>${q.mem.length}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
  <h3 class="oa-title">Quem está de folga em cada dia</h3><div class="table-wrap"><table class="oa-table oa-who"><tbody>${whoRows}</tbody></table></div>`;
}
/* turnos por posto: tabela "Pessoas por posto e turno" com uma linha por posto e só os turnos dele */
function pessoasPorPostoTurno(w, posts) {
  return `<h3 class="oa-title">Pessoas por posto e turno</h3><div class="table-wrap"><table class="oa-table oa-turnos"><tbody>${posts
    .map((q) => {
      const g = w.shifts.map((s, i) => ({ s, i })).filter((x) => x.s.posto === q.k);
      return `<tr><th class="oa-row">${POST_NAMES[q.k]}<small>${q.mem.length} colab.</small></th>${g
        .map(({ s, i }) => {
          const n = q.mem.filter((e) => e.shift === i).length;
          return `<td class="oa-${n ? 'ok' : 'warn'}"><small>${escape(s.name)} · ${horarioTurno(s)}</small><b>${n}</b></td>`;
        })
        .join('')}</tr>`;
    })
    .join('')}</tbody></table></div>`;
}
function loadInfo() {
  const row = (m) =>
    `<li${week().model === m ? ' class="current"' : ''}><strong>${m}</strong>: ${hm(workDuration(m))} por dia · ${hm(workDuration(m) * (m === '6x1' ? 6 : 5))} por semana</li>`;
  return `<div class="load-info"><strong>Carga horária obrigatória (limite semanal hoje: ${weeklyLimit()}h)</strong><ul>${row('5x2')}${row('6x1')}</ul><p class="helper">${autoSaida(week()) ? 'A saída é calculada (entrada + carga' + (autoAlmoco(week()) ? ' + 2h de almoço' : '') + ') para nunca ficar abaixo da carga. ' : ''}Hora extra: no máximo 1h30 por dia, em qualquer modelo.</p></div>`;
}
function sundayConflict(e) {
  const ws = sector().weeks,
    i = state.selectedWeek;
  for (const k of [i - 1, i + 1]) {
    const o = ws[k] && ws[k].employees[e.id - 1];
    if (o && o.sundayWork) return k;
  }
  return -1;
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
/* textos fixos da aba Regras que dependem da CCT da cidade */
function textosCct() {
  const f = document.getElementById('fechaHelp'),
    d = document.getElementById('domRegraHelp');
  if (f) f.textContent = cctIvai() ? 'CCT de Ivaiporã e Região: não limita o horário de funcionamento. Feriado só com acordo coletivo.' : cctCia() ? 'CCT de Cianorte e Região: domingos e feriados das 8h às 18h (feriado em sexta ou sábado até 20h). De segunda a sábado a CCT não limita o horário.' : 'CCT dos mercados: funcionamento até 22h de segunda a sábado e até 18h aos domingos.';
  if (d)
    d.textContent = cctCia()
      ? 'Regra fixa: ninguém trabalha dois domingos seguidos e cada pessoa tem no mínimo 2 domingos de folga por mês (CCT de Cianorte, cl. 34, para homens e mulheres). A folga pelo domingo fica na semana anterior ou seguinte e não pode cair em feriado.'
      : cctIvai()
      ? 'Regra fixa: ninguém trabalha dois domingos seguidos e cada pessoa tem no mínimo 2 domingos de folga por mês (CCT de Ivaiporã: 2 alternados para as mulheres, ao menos 1 para os homens — o app usa a regra mais protetora para todos). A folga pelo domingo não pode cair em feriado.'
      : 'Regra fixa: ninguém trabalha dois domingos seguidos (CCT e art. 386 da CLT) e cada pessoa tem no mínimo 2 domingos de folga por mês.';
}
/* ===== v9: conformidade CLT, EC 141/2026 e CCT da cidade da conta ===== */
/* CCT da conta (pela cidade no Painel ADM): 'cm' = Campo Mourão e Região (padrão); 'ivaipora' = Ivaiporã e Região (São Pedro do Ivaí); 'cianorte' = Cianorte e Região (Terra Boa) */
function cctId() {
  const c = typeof window !== 'undefined' && window.cidadeInfo ? window.cidadeInfo(window.cidadeConta) : null;
  return (c && c.regra) || 'cm';
}
function cctIvai() {
  return cctId() === 'ivaipora';
}
/* CCT dos Comerciários de Cianorte e Região 2026/2027 (Terra Boa) */
function cctCia() {
  return cctId() === 'cianorte';
}
/* nome curto da CCT da conta, para os avisos */
function cctNomeCurto() {
  return cctIvai() ? 'CCT de Ivaiporã e Região' : cctCia() ? 'CCT de Cianorte e Região' : 'CCT dos mercados';
}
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
const closedDay = (key, idx = state.selectedWeek) => !!holiday(date(key, idx))?.closed || !!feriadoAberto(date(key, idx));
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
        return `<div class="setor"><h2>${esc(SECTORS[k])} <small>${emps.length} pessoa${emps.length === 1 ? '' : 's'}</small></h2><table><thead><tr><th>Colaboradora</th>${hasPosts() ? '<th>Posto</th>' : ''}</tr></thead><tbody>${linhas}</tbody></table></div>`;
      }),
    )
    .join('');
  if (!blocos) return toast('Erro: ' + (todos ? 'nenhum setor fez' : 'este setor ainda não fez') + ' a escala deste feriado.');
  const css = `@page{size:A4 portrait;margin:10mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111}.top{display:flex;align-items:center;gap:12px;border-bottom:3px solid #f7c82c;padding-bottom:3mm;margin-bottom:4mm}.top img{height:14mm}.top h1{margin:0;font-size:17pt;color:#173766}.top p{margin:1mm 0 0;font-size:10pt;color:#444}.setor{break-inside:avoid;margin-bottom:5mm}.setor h2{font-size:12pt;color:#b91c1c;margin:0 0 2mm;text-transform:uppercase;letter-spacing:.3px}.setor h2 small{color:#555;font-size:9pt;text-transform:none;font-weight:normal}table{width:100%;border-collapse:collapse;font-size:11pt}th{background:#f5f7fa;color:#173766;font-size:8.5pt;text-transform:uppercase;text-align:left;padding:1.5mm 2mm;border-bottom:1px solid #ccd}td{padding:1.8mm 2mm;border-bottom:1px solid #666;font-weight:bold}td.n{font-weight:bold}tr.grp td{background:#173766;color:#fff;font-weight:bold;font-size:9.5pt;padding:1.3mm 2mm}.rod{margin-top:4mm;font-size:9pt;color:#555;border-top:1px solid #ddd;padding-top:2mm}`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Feriado ${esc(h.name)} ${short(d)}</title><style>${css}</style></head><body><div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${esc(comCidade('Escala do feriado · ' + h.name))}</h1><p>${DAYS[d.getDay()][1].replace('.', '')} ${short(d)} · loja aberta ${time(loja.abre)}–${time(loja.fecha)}${todos ? ' · loja toda' : ' · ' + esc(SECTORS[state.selectedSector])}</p></div></div>${blocos}<p class="rod">Quem não está nesta lista não trabalha no feriado (não perde folga).${faltam.length ? ' <b>Sem escala ainda: ' + esc(faltam.join(', ')) + '.</b>' : ''}</p></body></html>`;
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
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
  const wi = state.selectedWeek,
    atual = escFeriado(isoD),
    loja = lojaNoFeriado(f.d);
  const rasc = atual ? JSON.parse(JSON.stringify(atual)) : { modo: 'duas', turnos: turnosModeloFeriado('duas', f.d, wi), pessoas: {} };
  rasc.modo = rasc.modo || 'livre';
  rasc.min = rasc.min || {};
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
    const pessoasHtml = `<div class="fer-sug"><button type="button" class="button secondary" data-fer-sugere="1">✨ Sugerir quem trabalha</button><p class="helper">Escolhe o mínimo de cada posto, primeiro quem trabalhou menos feriados em ${ano}, sem quem passaria do limite de dias seguidos ou das 11h de descanso. Substitui a seleção atual.</p></div>${
      faltas.length ? `<p class="fer-falta-min">⚠️ Abaixo do mínimo: ${faltas.map((x) => escape(x[0]) + ' ' + x[1] + ' de ' + x[2]).join(' · ')}</p>` : ''
    }<p class="fer-cob"><b>Na loja por hora:</b> ${cob.map(([h, n]) => `<span class="${n < 2 ? 'baixo' : ''}">${h} ${n}</span>`).join(' ')}</p>${
      rasc.turnos.length > 1 && Object.keys(rasc.pessoas).length ? '<p><button type="button" class="button outline" data-fer-dist="1">Distribuir nos turnos</button></p>' : ''
    }${avisos.length ? `<p class="fer-erro">⚠️ ${escape(avisos.join(' '))}</p>` : ''}${grupos
      .map(([k, l]) => {
        const n = l.filter((e) => rasc.pessoas[e.name] !== undefined).length,
          mn = minFeriado(rasc, k),
          baixo = n < Math.min(mn, l.length);
        return (
          `<div class="fer-posto${baixo ? ' baixo' : ''}"><span>${k ? escape(POST_NAMES[k] || k) : 'Equipe'} · ${n} escalada(s)</span><label>mínimo <input type="number" min="0" max="50" data-fmin="${k}" value="${mn}" aria-label="Mínimo de ${escape(k ? POST_NAMES[k] || k : 'pessoas')} no feriado"></label></div>` +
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
      ? `<p class="helper">Situação deste feriado em cada setor. Os outros setores podem usar os mesmos turnos deste e receber a sugestão de quem trabalha (o mínimo de cada posto, quem trabalhou menos feriados). Depois, confira em cada setor.</p><div class="table-wrap"><table class="fer-loja"><thead><tr><th>Setor</th><th>Situação</th><th></th></tr></thead><tbody>${setoresDoFeriado(wi)
          .map((k) => {
            const ef = k === state.selectedSector ? (Object.keys(rasc.pessoas).length ? { ok: true, pessoas: rasc.pessoas, rasc: 1 } : null) : state.sectors[k].feriadoEscala && state.sectors[k].feriadoEscala[isoD];
            const n = ef && ef.ok ? Object.keys(ef.pessoas || {}).length : 0;
            return `<tr><td><b>${escape(SECTORS[k])}</b>${k === state.selectedSector ? ' <small>(aberto agora)</small>' : ''}</td><td>${ef && ef.ok ? `<span class="fer-ok">✔ ${n} pessoa${n === 1 ? '' : 's'}${ef.rasc ? ' (falta salvar)' : ''}</span>` : '<span class="fer-nao">⚠ falta escalar</span>'}</td><td>${
              k === state.selectedSector ? '' : `<button type="button" class="link-btn" data-fer-setor="${k}">abrir este setor</button>`
            }</td></tr>`;
          })
          .join('')}</tbody></table></div><label class="check-row fer-refaz"><input type="checkbox" id="ferRefaz"> Refazer também os setores que já estão escalados</label><button type="button" class="button secondary" data-fer-loja="1">Escalar os outros setores com os turnos deste</button>`
      : '';
    box.innerHTML = `<h3>${escape(f.h.name)} · ${short(f.d)}</h3><p class="helper">Loja aberta ${time(loja.abre)}–${time(loja.fecha)} (horário do feriado na aba Regras). Até 6h de turno: sem almoço; mais de 6h: almoço de 2h. Esse dia não entra na escala da semana: quem não for escalado não trabalha e não perde folga.</p>
<div class="fer-abas" role="tablist"><button type="button" role="tab" data-fer-aba="turnos" class="${aba === 'turnos' ? 'on' : ''}">1. Turnos do feriado</button><button type="button" role="tab" data-fer-aba="pessoas" class="${aba === 'pessoas' ? 'on' : ''}">2. Quem trabalha (${Object.keys(rasc.pessoas).length})</button>${
      lojaToda ? `<button type="button" role="tab" data-fer-aba="loja" class="${aba === 'loja' ? 'on' : ''}">3. Loja toda</button>` : ''
    }</div>
<div class="fer-aba">${aba === 'turnos' ? turnosHtml : aba === 'loja' ? lojaHtml : pessoasHtml}</div>
<div class="ask-actions"><button type="button" class="button outline" data-fx="0">Cancelar</button>${aba === 'turnos' ? '<button type="button" class="button outline" data-fer-aba="pessoas">Próximo: quem trabalha →</button>' : ''}<button type="button" class="button" data-fx="1">Salvar escala do feriado</button></div><p class="fer-msg" role="alert"></p>`;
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
    if (b.dataset.ferAba) {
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
  return `<label>Feriados e horários especiais</label>
  <div class="fer-lista">${linhas || '<p class="helper">Nenhum feriado nos próximos meses.</p>'}</div>
  <div class="fer-add"><input type="date" id="ferNovaData" aria-label="Data" /><input type="text" id="ferNovoNome" maxlength="40" placeholder="Nome (ex.: Aniversário da cidade, Véspera de Natal)" /><label class="check-row"><input type="checkbox" id="ferNovoEhFeriado" checked /> é feriado</label><button type="button" class="button outline" id="ferAdd">Adicionar data</button></div>
  <p class="helper">${cctCia() ? 'Pela CCT de Cianorte e Região (cl. 29), Natal, Ano-Novo, Sexta-feira da Paixão e 1º de Maio vêm como loja fechada (em 2027 o 1º de Maio cai num sábado e pode abrir das 8h às 18h); nos demais feriados a loja pode abrir das 8h às 18h (sexta ou sábado até 20h), com 100% sobre as horas.' : cctIvai() ? 'Pela CCT de Ivaiporã e Região (cláusula 28), é proibido trabalhar em feriado nacional, estadual ou municipal sem acordo coletivo: todos vêm como loja fechada. Se a loja tem acordo coletivo para abrir num feriado, mude para Horário normal ou Horário especial.' : 'Natal, Ano-Novo, 1º de Maio e Páscoa já vêm como loja fechada (CCT dos mercados); os demais feriados nacionais e o do Paraná, como horário normal.'} <b>Horário especial</b>: a loja abre e fecha no horário informado (ex.: feriado até 18:00, véspera até 12:00). Quem tem turno até depois sai no fechamento; quem entraria depois do fechamento não trabalha nesse dia (aparece o aviso para você decidir). Para datas que não são feriado (24/12, 31/12), desmarque “é feriado”.</p>`;
}
function setFeriado(k, patch) {
  const f = { ...(state.settings.feriados || {}) };
  f[k] = { ...(f[k] || {}), ...patch };
  state.settings.feriados = f;
  render();
  const fp = document.getElementById('feriadosPanel');
  if (fp) fp.innerHTML = feriadosPanel();
}
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || !t.dataset) return;
  if (t.dataset.ferTipo) {
    const k = t.dataset.ferTipo,
      d = new Date(k + 'T12:00:00'),
      base = holidays(d.getFullYear())[k];
    setFeriado(k, { tipo: t.value, ...(t.value === 'especial' && !(state.settings.feriados || {})[k]?.fecha ? { fecha: '18:00' } : {}) });
    if (t.value === 'normal' && base && base.closed) toast(cctCia() ? 'Atenção: pela CCT de Cianorte e Região é vedado atender ao público em ' + base.name + ' (cl. 29, §3º), com multa por empregado. Confirme se a loja vai mesmo abrir.' : cctIvai() ? 'Atenção: pela CCT de Ivaiporã e Região só dá para abrir em ' + base.name + ' com acordo coletivo de trabalho (cláusula 28). Confirme se a loja tem o acordo.' : 'Atenção: pela CCT dos mercados o comércio fica fechado em ' + base.name + '. Confirme se a loja vai mesmo abrir.');
  } else if (t.dataset.ferAbre) setFeriado(t.dataset.ferAbre, { abre: t.value });
  else if (t.dataset.ferFecha) setFeriado(t.dataset.ferFecha, { fecha: t.value });
});
document.addEventListener('click', (ev) => {
  const ex = ev.target.closest && ev.target.closest('[data-fer-excluir]');
  if (ex) {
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
    setFeriado(v, { nome: nome || (eh ? 'Feriado municipal' : 'Horário especial'), tipo: eh ? 'normal' : 'especial', ...(eh ? {} : { fecha: '18:00', naoFeriado: true }) });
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
function compliance() {
  const out = [],
    S = state.settings,
    weeks = sector().weeks,
    all = weeks.map((_, i) => i);
  const add = (level, text, wk, fix) => out.push({ level, text, weeks: wk, fix });
  if (cctId() === 'cm' && mins(fechaSem()) > 1320)
    add(
      'atenção',
      'Fechamento de segunda a sábado após 22h: acima do horário permitido aos mercados pela CCT (8h às 22h).',
      [],
    );
  if (!cctIvai() && mins(fechaDom()) > 1080)
    add(
      'atenção',
      'Fechamento aos domingos após 18h: acima do horário permitido aos mercados pela ' + (cctCia() ? 'CCT de Cianorte e Região (8h às 18h, cl. 34)' : 'CCT (8h às 18h)') + '.',
      [],
    );
  weeks.forEach((w, wi) => {
    const L = 'Semana ' + (wi + 1) + ': ',
      dur = workDuration(w.model, wi),
      limit = weeklyLimit(wi);
    if (w.model === '6x1' && limit < 44)
      add(
        'atenção',
        L +
          'o modelo 6x1 não garante os 2 dias de descanso semanal da EC 141/2026 (em vigor desde 16/12/2026); só é admitido com compensação prevista em norma coletiva. Prefira 5x2.',
        [wi],
      );
    w.employees.forEach((e) => {
      const m = weekMin(e, w, wi);
      if (m > limit * 60)
        add('erro', L + e.name + ': carga semanal de ' + hm(m) + ' acima do limite de ' + limit + 'h' + (e.offDays.filter((d) => !diaFeriado(d, wi)).length < offLimit(e, w.model, wi) ? ' (está sem folga suficiente nesta semana — ex.: voltou de férias/atestado)' : '') + '.', [wi], 'folgas');
    });
    /* ninguém entra antes da abertura do setor (aba Regras) */
    const abS = aberturaSetor(),
      cedoSem = w.shifts.filter((x, si) => x && x.start && mins(x.start) < mins(abS.sem) && w.employees.some((e) => e.shift === si));
    if (cedoSem.length)
      add('atenção', L + cedoSem.map((x) => x.name + ' (' + x.start + ')').join(', ') + ': entra antes da abertura do setor (' + abS.sem + ', aba Regras).', [wi]);
    const tdW = turnosDomingo(w),
      iniDom = tdW ? tdW.filter((t) => mins(t.ini) < mins(abS.dom)).map((t) => t.nome + ' (' + t.ini + ')') : w.sunday && w.sunday.start && mins(w.sunday.start) < mins(abS.dom) ? ['Domingo (' + w.sunday.start + ')'] : [];
    if (iniDom.length && w.employees.some((e) => e.sundayWork))
      add('atenção', L + iniDom.join(', ') + ': começa antes da abertura do setor no domingo (' + abS.dom + ', aba Regras).', [wi]);
    const buraco = gapOf(w);
    if (buraco)
      add('atenção', L + 'das ' + time(buraco[0]) + ' às ' + time(buraco[1]) + (buraco.posto ? ' (' + (POST_NAMES[buraco.posto] || buraco.posto) + ')' : '') + ' nenhum turno está trabalhando (almoços coincidem). Se não for de propósito, deixe o almoço de um turno quando o outro voltar.', [wi], 'almoco');
    w.shifts.forEach((s) => {
      const startM = mins(s.start),
        before = mins(s.lunchStart) - startM,
        after = dur - before,
        endAbs = startM + dur + 120,
        nm = (s.posto ? (POST_NAMES[s.posto] || s.posto) + ' · ' : '') + s.name + ' (' + s.start + ')';
      if (before <= 0 || after <= 0)
        add('erro', L + nm + ': o horário de almoço precisa ficar entre a entrada e a saída.', [wi], 'almoco');
      else {
        if (before > 360)
          add('erro', L + nm + ': mais de 6h seguidas de trabalho antes do almoço (art. 71 da CLT exige intervalo).', [
            wi,
          ], 'almoco');
        if (after > 360)
          add('erro', L + nm + ': mais de 6h seguidas de trabalho depois do almoço (art. 71 da CLT).', [wi], 'almoco');
      }
      if (endAbs > closeMin() + TOL_FECH)
        add(
          'erro',
          L + nm + ': a jornada termina às ' + s.end + ', depois do fechamento (' + fechaSem() + '); a colaboradora ficaria devendo ' + hm(endAbs - closeMin()) + ' de carga. Entrada máxima: ' + time(maxStart(w.model, wi)) + '.',
          [wi],
          'fechamento',
        );
      if (endAbs > 1320)
        add(
          'atenção',
          L +
            nm +
            ': a jornada termina às ' +
            s.end +
            ', após 22h — há adicional noturno (art. 73 da CLT) e o horário excede o limite dos mercados na CCT.',
          [wi],
        );
      if (startM < 300)
        add('atenção', L + nm + ': a jornada começa antes das 5h — há adicional noturno (art. 73 da CLT).', [wi]);
      const names = w.employees.filter((e) => e.restricted && e.shift === w.shifts.indexOf(s)).map((e) => e.name);
      if (endAbs > 1080 && names.length)
        add(
          'erro',
          L +
            names.join(', ') +
            ' (estudante/mãe com restrição) escalada até ' +
            s.end +
            (cctId() !== 'cm' ? '; está marcada na ficha para não trabalhar após 18h (Estudante/mãe). A ' + (cctCia() ? 'CCT de Cianorte' : 'CCT de Ivaiporã') + ' não tem essa regra: se ela não precisar, desmarque na ficha.' : '; a CCT protege contra escala após 18h.'),
          [wi],
          'restritas',
        );
    });
    DAYS.forEach((d) => {
      const he = horarioEspecial(date(d[0], wi));
      if (!he || closedDay(d[0], wi)) return;
      const quem = w.employees.filter((e) => worksOn(e, d[0], wi) && (d[0] === 'domingo' || w.shifts[e.shift])),
        ini = (e) => (d[0] === 'domingo' ? sundayPlan(w, e).st : mins(w.shifts[e.shift].start)),
        fim = (e) => (d[0] === 'domingo' ? sundayPlan(w, e).en : mins(w.shifts[e.shift].end)),
        semTurno = quem.filter((e) => ini(e) >= he.fecha || fim(e) <= he.abre),
        saiCedo = quem.filter((e) => !semTurno.includes(e) && fim(e) > he.fecha),
        nomes = (l) => l.map((e) => formataNome(e.name).split(' ')[0]).join(', ');
      add(
        'info',
        L + he.nome + ' (' + short(date(d[0], wi)) + '): loja ' + he.txt + '.' +
          (saiCedo.length ? ' Saem às ' + time(he.fecha) + ' (antes do fim do turno): ' + nomes(saiCedo) + '.' : '') +
          (semTurno.length ? ' Pelo turno, entrariam depois do fechamento e não trabalham nesse dia: ' + nomes(semTurno) + ' (veja se vale dar folga a elas nesse dia).' : ''),
        [wi],
      );
    });
    DAYS.forEach((d) => {
      const h = holiday(date(d[0], wi));
      if (!h) return;
      const when = short(date(d[0], wi));
      if (h.closed) {
        add(
          'info',
          L +
            h.name +
            ' (' +
            when +
            '): ' + (cctCia() ? 'sem atendimento ao público (CCT de Cianorte e Região, cl. 29, §3º)' : cctIvai() ? 'loja fechada (CCT de Ivaiporã e Região, cl. 28: feriado só com acordo coletivo)' : 'comércio fechado (CCT dos mercados)') + ' — folga automática para todas, sem descontar das folgas obrigatórias.',
          [wi],
        );
        return;
      }
      if (cctCia()) {
        const dd = date(d[0], wi),
          lj = lojaNoFeriado(dd),
          lim = dd.getDay() === 5 || dd.getDay() === 6 ? 1200 : 1080;
        if (lj.abre < 480 || lj.fecha > lim)
          add(
            'atenção',
            L + h.name + ' (' + when + '): a loja está ' + time(lj.abre) + '–' + time(lj.fecha) + '. Pela CCT de Cianorte e Região (cl. 29) o trabalho em feriado vai das 8h às ' + (lim === 1200 ? '20h (feriado em sexta ou sábado)' : '18h') + ', com multa por empregado se passar. Ajuste o horário especial do feriado na aba Regras.',
            [wi],
          );
      }
      const n = w.employees.filter((e) => worksOn(e, d[0], wi)).length;
      if (!n) return;
      add(
        'info',
        L +
          h.name +
          ' (' +
          when +
          '): ' +
          n +
          ' escalada' +
          (n === 1 ? '' : 's') +
          (cctCia() ? '. Trabalho em feriado: das 8h às 18h (sexta ou sábado até 20h), horas com acréscimo de 100% (CCT de Cianorte e Região, cl. 29).' : cctIvai() ? '. Trabalho em feriado só com acordo coletivo de trabalho (CCT de Ivaiporã e Região, cl. 28).' : '. Trabalho em feriado nos mercados: horas com acréscimo de 100% (CCT).'),
        [wi],
      );
    });
    if (noSameOff().length) {
      const grp = w.employees.filter((e) => noSameOff().includes(e.station));
      const clash = [];
      if (grp.length >= 2)
        DAYS.forEach((d) => {
          if (d[0] === 'domingo' || closedDay(d[0], wi)) return;
          const off = grp.filter((e) => e.offDays.includes(d[0]));
          if (off.length > 1) clash.push(d[0] + ' (' + off.map((e) => e.name + ' · ' + POST_NAMES[e.station] + (travada(e, d[0], w.model) ? ' 🔒 folga fixa' : '')).join(' e ') + ')');
        });
      if (clash.length)
        add(
          grp.length <= 3 ? 'erro' : 'atenção',
          L +
            noSameOff().map((k) => POST_NAMES[k]).join(' e ') +
            ': mais de uma colaboradora de folga no mesmo dia: ' +
            clash.join('; ') +
            '.' +
            (grp.length > 3 ? ' Com mais de 3 colaboradoras nesses postos, isso pode ser inevitável.' : '')
            + (clash.some((c) => c.includes('🔒')) ? ' Há folga fixa envolvida: desmarque a "Folga fixa" de uma delas para o app poder trocar o dia.' : ''),
          [wi],
          'folgas',
        );
    }
    const sunW = w.employees.filter((e) => e.sundayWork && !closedDay('domingo', wi));
    if (sunW.length) {
      const pl = sundayPlan(w);
      if (pl.len <= 0) add('erro', L + 'domingo: a saída precisa ser depois da entrada.', [wi], 'domingoHora');
      if (pl.brk && pl.work > 600)
        add(
          'erro',
          L + 'domingo: jornada de ' + hm(pl.work) + ' trabalhadas passa do limite de 10h por dia (art. 59 da CLT).',
          [wi],
          'domingoHora',
        );
      if (pl.brk && pl.work > 0 && pl.work < workDuration(w.model, wi))
        add(
          'atenção',
          L +
            'domingo dia todo: ' +
            hm(pl.work) +
            ' trabalhadas, abaixo da carga diária do modelo (' +
            hm(workDuration(w.model, wi)) +
            ').',
          [wi],
        );
      if (!pl.brk && pl.len > 360)
        add('erro', L + 'domingo: mais de 6h seguidas sem intervalo; use o tipo "Dia todo (com almoço)".', [wi], 'domingoHora');
      if (pl.en > mins(fechaDom()))
        add(
          'atenção',
          L + 'domingo: a jornada termina às ' + time(pl.en) + ', depois do limite de domingo (' + fechaDom() + ').',
          [wi],
          'domingoHora',
        );
      sundayPosts(w).forEach((p) => {
        const c = sunW.filter((e) => e.station === p).length,
          mn = sundayPostMin(p, w);
        if (c === 0)
          add(
            'erro',
            L +
              'domingo sem ' +
              POST_NAMES[p] +
              ': escale pelo menos ' +
              mn +
              ' colaboradora' +
              (mn === 1 ? '' : 's') +
              ' no posto ' +
              POST_NAMES[p] +
              '.',
            [wi],
            'domingo',
          );
        else if (c < mn) add('atenção', L + 'domingo: ' + POST_NAMES[p] + ' com ' + c + ' (mínimo ' + mn + ').', [wi], 'domingo');
      });
      const rs = sunW.filter((e) => e.restricted).map((e) => e.name);
      if (rs.length && pl.en > 1080)
        add(
          'erro',
          L +
            rs.join(', ') +
            ' (estudante/mãe com restrição) escalada no domingo até ' +
            time(pl.en) +
            (cctId() !== 'cm' ? '; está marcada na ficha para não trabalhar após 18h (Estudante/mãe). A ' + (cctCia() ? 'CCT de Cianorte' : 'CCT de Ivaiporã') + ' não tem essa regra: se ela não precisar, desmarque na ficha.' : '; a CCT protege contra escala após 18h.'),
          [wi],
        );
    }
    if (cctIvai() || cctCia()) {
      const comp = [];
      DAYS.forEach((d) => {
        if (d[0] === 'domingo') return;
        const h = holiday(date(d[0], wi));
        if (!h || h.closed) return;
        w.employees.forEach((e) => {
          if (e.sundayWork && e.offDays.includes(d[0]) && !ausente(e, d[0], wi)) comp.push(e.name + ' (' + h.name + ', ' + short(date(d[0], wi)) + ')');
        });
      });
      if (comp.length)
        add(
          'erro',
          L + 'folga pelo domingo trabalhado caindo em feriado: ' + comp.join('; ') + '. A ' + (cctCia() ? 'CCT de Cianorte e Região proíbe compensar o domingo trabalhado em feriado (cl. 34, b)' : 'CCT de Ivaiporã e Região proíbe dar a folga compensatória do domingo em dia de feriado (cl. 25, §1º)') + ': mude a folga para outro dia.',
          [wi],
        );
    }
    if (cctId() === 'cm') NATAL_COMP.forEach((iso0) => {
      const day = DAYS.find((d) => iso(date(d[0], wi)) === iso0);
      if (day)
        add(
          'info',
          L +
            short(date(day[0], wi)) +
            ': folga integral de compensação natalina para quem trabalhou nas datas natalinas (resumo da CCT na imprensa — confirme no texto assinado).',
          [wi],
        );
    });
  });
  const n = Math.min(...weeks.map((w) => w.employees.length));
  for (let i = 0; i < n; i++) {
    const emps = weeks.map((w) => w.employees[i]),
      name = emps[0].name,
      flags = emps.map((e, wi) => !!e.sundayWork && !ausente(e, 'domingo', wi));
    const offs = flags.filter((f) => !f).length;
    if (offs < 2)
      add(
        'erro',
        name +
          ': só tem ' +
          offs +
          ' domingo' +
          (offs === 1 ? '' : 's') +
          ' de folga nas 4 semanas; a CCT exige no mínimo 2 por mês.',
        all,
        'domingosCct',
      );
    for (let k = 0; k < flags.length - 1; k++)
      if (flags[k] && flags[k + 1])
        add(
          'erro',
          'ALERTA — ' +
            name +
            ' está escalada em dois domingos seguidos (semanas ' +
            (k + 1) +
            ' e ' +
            (k + 2) +
            ', ' +
            short(date('domingo', k)) +
            ' e ' +
            short(date('domingo', k + 1)) +
            '). Não é permitido repetir domingo: a CCT e o art. 386 da CLT pedem revezamento.',
          [k, k + 1],
          'domingosCct',
        );
    const antes = diasAntesDoCiclo(i);
    let run = antes,
      startDay = -antes;
    const seq = [];
    emps.forEach((e, wi) => DAYS.forEach((d) => seq.push(worksOn(e, d[0], wi))));
    seq.forEach((v, di) => {
      if (v) {
        if (!run) startDay = di;
        run++;
      }
      /* limite das semanas por onde a sequência passa (a maior: uma sequência que começa no 6x1 pode ir a 7) */
      const limFim = limiteSequencia(startDay, v ? di : di - 1, emps.length);
      if ((!v || di === seq.length - 1) && run > limFim) {
        const endDay = v ? di : di - 1,
          ws = [];
        for (let x = Math.max(0, Math.floor(startDay / 7)); x <= Math.floor(endDay / 7); x++) ws.push(x);
        add(
          'erro',
          name +
            ': ' +
            run +
            ' dias seguidos sem descanso (semanas ' +
            (ws[0] + 1) +
            (ws.length > 1 ? ' a ' + (ws[ws.length - 1] + 1) : '') +
            (startDay < 0 ? ', contando o fim do ciclo anterior' : '') +
            '); ' +
            (limFim === 5
              ? 'regra da loja: no máximo 5 dias seguidos (o 6º dia é folga).'
              : limFim === 7
                ? 'no 6x1, no máximo 7 dias seguidos (ex.: folga no domingo, trabalha a semana e o domingo seguinte, folga na segunda).'
                : 'no máximo 6 dias seguidos: o descanso de 24h deve ocorrer ao menos a cada 6 dias (art. 67 da CLT).'),
          ws,
          'sequencia:' + i,
        );
      } else if ((!v || di === seq.length - 1) && run === 7 && limFim === 7) {
        /* build 224: no 6x1 os 7 dias seguidos (folga no domingo → trabalha a semana e o domingo seguinte → folga na segunda) não são erro,
           mas ficam como alerta amarelo: o TST (OJ 410) manda pagar em dobro a folga dada depois do 7º dia seguido */
        const endDay = v ? di : di - 1,
          ws = [];
        for (let x = Math.max(0, Math.floor(startDay / 7)); x <= Math.floor(endDay / 7); x++) ws.push(x);
        add(
          'atenção',
          name + ': 7 dias seguidos de trabalho (semanas ' + (ws[0] + 1) + (ws.length > 1 ? ' a ' + (ws[ws.length - 1] + 1) : '') + (startDay < 0 ? ', contando o fim do ciclo anterior' : '') + '). Permitido no 6x1, mas há risco de a folga ser cobrada em dobro (OJ 410 do TST): se der, folgue antes do domingo trabalhado.',
          ws,
        );
      }
      if (!v) run = 0;
    });
  }
  /* build 246: alguém num PDV que não está marcado para o turno dele (faltou PDV marcado para todas trabalharem juntas) */
  if (hasPdv()) {
    weeks.forEach((w, wi) => {
      if (!w || w.travada) return;
      const plano = planoPdv(w);
      w.employees.forEach((e) => {
        const mine = plano[e.shift] || [];
        if (e.station !== 'caixa' || foraSemana(e, wi) || !e.pdv || !mine.length || mine.includes(e.pdv) || !w.shifts[e.shift]) return;
        const n = w.employees.filter((x) => x.station === 'caixa' && x.shift === e.shift && !foraSemana(x, wi)).length,
          tn = w.shifts[e.shift].name;
        add(
          'atenção',
          'Semana ' + (wi + 1) + ': ' + formataNome(e.name) + ' (' + tn + ') está no PDV ' + pdvN(e.pdv) + ', que não está marcado para o ' + tn +
            (Object.keys(plano).some((k) => +k !== e.shift && (plano[k] || []).includes(e.pdv)) ? ' (reveza com outro turno)' : '') + '. ' +
            (n > mine.length
              ? 'O ' + tn + ' tem ' + n + ' operadoras e só ' + mine.length + ' PDVs marcados (' + mine.map(pdvN).join(', ') + '): nos dias em que todas trabalham falta PDV. Marque mais um em Turnos → PDVs de cada turno.'
              : 'Clique em Corrigir para colocá-la num PDV do turno.'),
          [wi],
          { k: 'pdvPlano', wi },
        );
      });
    });
  }
  return out;
}
function renderCompliance() {
  const w = week(),
    limit = weeklyLimit(),
    dur = workDuration(w.model),
    days = w.model === '6x1' ? 6 : 5,
    list = compliance(),
    order = { erro: 0, atenção: 1, info: 2 },
    label = { erro: 'Erro', atenção: 'Atenção', info: 'Informação' };
  const phase =
    limit === 44
      ? 'Hoje: 44h semanais e 1 dia de descanso. A partir de 16/12/2026 (EC 141/2026): 42h e 2 dias de descanso; a partir de 16/12/2027: 40h.'
      : limit === 42
        ? 'EC 141/2026 em vigor: limite de 42h semanais e 2 dias de descanso (um, preferencialmente, no domingo). Em 16/12/2027 o limite cai para 40h.'
        : 'EC 141/2026 na fase final: limite de 40h semanais e 2 dias de descanso.';
  const sorted = [...list].sort((a, b) => order[a.level] - order[b.level]),
    errors = list.filter((x) => x.level === 'erro').length;
  const items = sorted.length
    ? sorted
        .map(
          (x) =>
            `<article class="finding ${x.level === 'atenção' ? 'atencao' : x.level}"><span class="finding-level">${label[x.level]}</span><p>${escape(x.text)}</p>${fixBtn(x.fix && { k: x.fix, wi: x.weeks[0] }, x.text)}</article>`,
        )
        .join('')
    : '<p class="empty-alert">Nenhuma pendência encontrada nas quatro semanas deste setor.</p>';
  document.getElementById('compliancePanel').innerHTML =
    `<div class="section-heading"><div><p class="eyebrow">CONFORMIDADE TRABALHISTA</p><h2>CLT, EC 141/2026 e ${cctIvai() ? 'CCT de Ivaiporã e Região (São Pedro do Ivaí)' : cctCia() ? 'CCT de Cianorte e Região (Terra Boa)' : 'CCT de Campo Mourão'}</h2><p>${phase}</p></div><span class="tag ${errors ? 'tag-error' : 'tag-ok'}">${errors ? errors + ' erro' + (errors === 1 ? '' : 's') : 'Sem erros'}</span></div>
  <div class="legal-cards"><div><strong>${hm(dur * days)}</strong><span>Jornada semanal do modelo ${w.model} (limite ${limit}h)</span></div><div><strong>${hm(dur)}</strong><span>Jornada diária${dur > 480 ? ' — acima de 8h, exige compensação em norma coletiva (art. 59 da CLT)' : ''}</span></div><div><strong>${neededOff()}</strong><span>Dia${neededOff() === 1 ? '' : 's'} de folga por semana neste modelo</span></div><div><strong>${hm(dur + EXTRA_MAX)}</strong><span>Jornada máxima por dia com até 1h30 de hora extra (limite legal: 10h)</span></div></div>
  ${state.notice ? `<p class="notice-line">${escape(state.notice + (sector().weeks.some((x) => x.model === '6x1') ? SIX_NOTE : ''))}</p>` : ''}
  <div class="findings">${items}</div>
  <details class="rules"><summary>Regras consideradas e fontes</summary><ul>
  <li><strong>CLT art. 71:</strong> intervalo de 1h a 2h em jornadas acima de 6h; mais de 2h só por acordo escrito ou norma coletiva; sem trabalho contínuo acima de 6h.</li>
  <li><strong>CLT art. 67:</strong> descanso semanal de 24h consecutivas — o app aponta mais de 6 dias seguidos de trabalho, inclusive na virada de semana. O intervalo de 11h entre jornadas (art. 66) é respeitado porque o turno é fixo em cada semana.</li>
  <li><strong>CLT art. 73:</strong> trabalho entre 22h e 5h tem adicional noturno.</li>
  <li><strong>EC 141/2026:</strong> 44h e 1 dia de descanso até 15/12/2026; 42h e 2 dias a partir de 16/12/2026; 40h a partir de 16/12/2027. O app ajusta a saída calculada de cada semana pela data.</li>
  ${cctCia() ? `<li><strong>CCT dos Comerciários de Cianorte e Região 2026/2027</strong> (Terra Boa e outros municípios, de 01/06/2026 a 31/05/2027, cl. 2 e 48 — mercados, supermercados e atacarejos): jornada de 44h semanais (cl. 29); trabalho em feriado das 8h às 18h, até 20h quando o feriado cai em sexta ou sábado, com 100% sobre as horas (cl. 29, §§1º e 2º); sem atendimento ao público em Natal, Ano-Novo, Sexta-feira da Paixão e 1º de Maio — em 2027 o 1º de Maio (sábado) pode abrir das 8h às 18h com 100% e abono de R$ 95 (cl. 29, §3º); domingo das 8h às 18h, com no mínimo 2 domingos de folga por mês para todos, folga pelo domingo na semana anterior ou seguinte e nunca em feriado, abono de R$ 95 por domingo e 11h de descanso entre sábado e domingo (cl. 34); feriado trabalhado no domingo: vale a condição mais benéfica (cl. 29, §4º); lanche de 15 minutos conta como jornada (cl. 32); tolerância de 5 minutos no ponto (cl. 35); refeição ou 2,5% do piso para quem fizer pelo menos 45 min de hora extra após 19h (cl. 39); férias não podem começar em sábado, domingo ou feriado (cl. 40); Dia do Comerciário: 1 dia pago em outubro e mais 1 dia pago ou dado como folga até 31/05/2027 (cl. 15); horas extras com 50% até 30h no mês, 65% de 31 a 50h, 85% de 51 a 75h e 100% acima (cl. 10); adicional noturno de 30% (cl. 11). Descumprir as regras de feriado e domingo gera multa de um piso por empregado por dia.</li>
  <li><strong>Fonte:</strong> Convenção Coletiva 2026/2027 entre o Sindicato dos Lojistas do Comércio e do Comércio Varejista de Cianorte e o Sindicato dos Empregados no Comércio de Cianorte, assinada em 09/09/2026 e registrada em cartório em Cianorte em 18/09/2026.</li>` : cctIvai() ? `<li><strong>CCT dos Comerciários de Ivaiporã e Região 2026/2027</strong> (vale para São Pedro do Ivaí de 01/06/2026 a 31/05/2027): repouso em pelo menos 1 domingo por mês para os homens e 2 domingos por mês, alternados, para as mulheres (cl. 25) — o app aplica a regra mais protetora a todos: nunca 2 domingos seguidos e no mínimo 2 domingos de folga no ciclo; a folga compensatória do domingo trabalhado não pode ser dada em feriado (cl. 25, §1º); é proibido trabalhar em feriado nacional, estadual ou municipal sem acordo coletivo (cl. 28); jornada conforme a lei (cl. 22); banco de horas por acordo individual escrito, compensado em até 6 meses (cl. 23); lanche de 15 min conta como tempo de serviço (cl. 24); horas extras com 55% (até 20 h no mês), 75% (de 20 a 40 h) e 90% (acima de 40 h) (cl. 9); quebra de caixa de 7,5% para quem trabalha no caixa (cl. 10). Esta CCT não limita o horário de funcionamento, não tem a regra de estudante/mãe após 18h nem abono de domingo.</li>
  <li><strong>Fonte:</strong> texto da Convenção Coletiva 2026/2027 (solicitação MR067455/2026) entre o Sindicato dos Empregados no Comércio de Ivaiporã e o Sindicato Empresarial do Comércio Varejista de Ivaiporã. O documento diz “ainda não transmitido, passível de alteração”: confirme a versão registrada.</li>` : `<li><strong>CCT dos mercados (Campo Mourão, 2026/2027):</strong> domingos alternados para as trabalhadoras e no mínimo 2 domingos de descanso por mês; abono de R$ 94 por domingo; feriado com 100% de acréscimo; sem atendimento em Natal, Ano-Novo, Páscoa e 1º de maio; mercados de 8h às 22h (domingo até 18h); estudantes e mães sem escala após 18h mediante comprovação.</li>
  <li><strong>Aviso:</strong> o texto integral da CCT (intervalos, banco de horas) não foi consultado; os pontos da CCT vêm de reportagens sobre a assinatura. O sindicato negocia um aditivo para a jornada 5x2. Use como apoio e confirme com o Sindiempresarial/Sindecam ou com o jurídico.</li>
  <li>Fontes: <a href="https://crn1.com.br/2026/10/sindiempresarial-fecha-convencoes-coletivas-com-reajuste-de-55-e-define-horarios-do-comercio-ate-2027" target="_blank" rel="noopener">CRN1</a>, <a href="https://www.tribunadointerior.com.br/campo-mourao/convencoes-do-comercio-definem-novos-salarios-e-horarios-de-fim-de-ano/" target="_blank" rel="noopener">Tribuna do Interior</a>, <a href="https://www12.senado.leg.br/noticias/materias/2026/10/16/congresso-promulga-o-fim-da-escala-6x1-e-aposentadoria-de-agentes-de-saude" target="_blank" rel="noopener">Agência Senado</a>.</li>`}</ul></details>`;
}

document.addEventListener('change', async (event) => {
  const t = event.target,
    w = week();
  if (t.id === 'cadTravaChk') {
    if (t.checked) w.cadTravado = { em: new Date().toISOString() };
    else delete w.cadTravado;
    render();
    toast(t.checked ? '🔒 Cadastro da Semana ' + (state.selectedWeek + 1) + ' travado: nomes, quantidade, turno, folgas, domingo, posto e restrição não mudam.' : 'Cadastro da Semana ' + (state.selectedWeek + 1) + ' destravado.', true);
    return;
  }
  /* cadastro travado: nada muda na ficha das colaboradoras nem no nome/posto da tabela desta semana */
  if (cadTravado(w) && t.closest && (t.closest('.operator-card') || (t.closest('#scheduleTable') && ['name', 'station', 'restricted'].includes(t.dataset.field)) || t.id === 'activeEmployees')) {
    avisaCadTravado();
    render();
    return;
  }
  /* semana travada (cadeado): não aceita edição da escala */
  if (w.travada && t.closest && t.closest('#scheduleTable,.operator-card,#shiftsEditor,#sundaySchedule') && t.dataset.field !== 'name') {
    toast('Semana ' + (state.selectedWeek + 1) + ' está travada 🔒. Para mudar, clique em "Semana travada · destravar".');
    render();
    return;
  }
  /* semana já realizada (conforme o ponto): só altera com confirmação */
  if (w.realizada && semanaReal() && !w.realizadaLiberada && t.closest && t.closest('#scheduleTable,.operator-card,#shiftsEditor') && (t.dataset.employee !== undefined || t.dataset.shift !== undefined || t.dataset.sunday !== undefined || t.dataset.sunToggle !== undefined) && t.dataset.field !== 'name') {
    if (!(await askConfirm('Esta semana já aconteceu (conforme o ponto do relógio). Alterar mesmo assim? O que foi realizado deixa de valer nesta semana.'))) {
      render();
      return;
    }
    w.realizadaLiberada = true;
  }
  if (t.dataset.sunToggle !== undefined) {
    /* chip do domingo: marcada = folga; desmarcar = trabalha (respeita as regras de domingo e recalcula as folgas) */
    const i = +t.dataset.sunToggle;
    if (t.checked) removeSundayWorker(i);
    else addSundayWorker(i);
    render();
    return;
  }
  if (t.id === 'sectorSelect') {
    state.selectedSector = t.value;
    render();
    return;
  }
  if (t.id === 'weekClose' || t.id === 'sundayClose') {
    /* fechamento é de cada setor: grava só neste setor e leva junto os turnos que fechavam, só neste setor */
    const campo = t.id === 'weekClose' ? 'sem' : 'dom',
      atual = fechaSetor(),
      antes = atual[campo];
    if (!t.value || t.value === antes) return;
    sector().fechamento = { ...atual, [campo]: t.value };
    const r = acompanhaFechamento(t.id, antes, t.value, state.selectedSector);
    render();
    toast(
      (campo === 'sem' ? 'Fechamento de segunda a sábado' : 'Fechamento do domingo') + ' em ' + SECTORS[state.selectedSector] + ': ' + t.value + '.' +
        (r.turnos.length ? ' ' + r.turnos.join(', ') + ' passa' + (r.turnos.length > 1 ? 'm' : '') + ' a terminar no novo horário em ' + r.semanas + ' semana(s). Semanas travadas 🔒 e já realizadas pelo ponto não mudam.' : '') +
        ' Os outros setores não mudam.',
      true,
    );
    return;
  }
  if (t.id === 'pdvInicio') {
    state.settings.pdvInicio = Math.max(1, Math.min(999, Math.floor(+t.value) || 1));
    render();
    toast('PDVs numerados a partir do ' + pdvInicio() + ' (PDV 1 = ' + pdvN(1) + ', PDV 2 = ' + pdvN(2) + '…).', true);
    return;
  }
  if (t.id === 'extraHolidays') {
    state.settings.extraText = t.value;
    render();
    return;
  }
  if (t.dataset.post !== undefined) {
    setPostCfg(t.dataset.post, t.dataset.per, t.value);
    render();
    return;
  }
  if (t.dataset.pshift !== undefined) {
    setPostShift(t.dataset.ppost, +t.dataset.pshift, t.value);
    setTimeout(render, 0);
    return;
  }
  if (t.id === 'postEarly') {
    if (t.value) state.settings.earlyBefore = t.value;
    render();
    return;
  }
  if (t.id === 'abSem' || t.id === 'abDom') {
    const campo = t.id === 'abSem' ? 'sem' : 'dom',
      ab = aberturaSetor(),
      antes = ab[campo];
    if (!t.value || t.value === antes) return;
    ab[campo] = t.value;
    const n = acompanhaAbertura(campo, antes, t.value);
    render();
    toast(
      'Abertura ' + (campo === 'sem' ? 'de segunda a sábado' : 'do domingo') + ' em ' + SECTORS[state.selectedSector] + ': ' + t.value + '.' +
        (n ? ' ' + (campo === 'sem' ? 'O turno que abria às ' : 'O domingo que começava às ') + antes + ' passou para ' + t.value + ' em ' + n + ' semana(s), da semana aberta em diante. Semanas travadas 🔒 e do ponto não mudam.' : ''),
      true,
    );
    return;
  }
  if (t.id === 'prefFolgasSep' || t.id === 'prefAutoCorrigir' || t.id === 'prefDomIguais') {
    const r = regraDoSetor(),
      campo = { prefFolgasSep: 'folgasSeparadas', prefAutoCorrigir: 'autoCorrigir', prefDomIguais: 'domingosIguais' }[t.id];
    r[campo] = t.checked;
    render();
    toast(
      {
        folgasSeparadas: t.checked ? 'Folgas não seguidas ligado em ' + SECTORS[state.selectedSector] + ': vale no próximo Gerar, Sugerir folgas ou Corrigir.' : 'Folgas não seguidas desligado em ' + SECTORS[state.selectedSector] + '.',
        autoCorrigir: t.checked ? 'O Gerar volta a corrigir sozinho em ' + SECTORS[state.selectedSector] + '.' : 'Em ' + SECTORS[state.selectedSector] + ' o Gerar agora só avisa: corrija na caixinha de erros.',
        domingosIguais: t.checked ? 'Domingos divididos por igual ligado em ' + SECTORS[state.selectedSector] + ': vale no próximo Gerar e no ciclo novo.' : 'Domingos divididos por igual desligado em ' + SECTORS[state.selectedSector] + '.',
      }[campo],
      true,
    );
    return;
  }
  if (t.id === 'domVarios') {
    week().domVarios = t.checked;
    render();
    toast(
      t.checked
        ? 'Domingo com vários turnos ligado só na Semana ' + (state.selectedWeek + 1) + '. No cartão Domingo use "Dividir este domingo em turnos". Para as outras semanas: botões "Turnos e domingo" embaixo dos turnos.'
        : 'Domingo com vários turnos desligado só na Semana ' + (state.selectedWeek + 1) + ': esse domingo volta ao horário único. Os turnos montados ficam guardados e voltam se ligar de novo.',
      true,
    );
    return;
  }
  if (t.id === 'usaPdv') {
    state.settings.semPdv = !t.checked;
    if (t.checked) sector().weeks.forEach((w, wi) => !(w.realizada || w.travada) && assignPdvs(w, wi));
    render();
    toast(t.checked ? 'PDVs de volta na escala.' : 'PDV desligado: não aparece mais na escala, na impressão, no domingo nem no WhatsApp.', true);
    return;
  }
  if (t.id === 'rodizioPeriodo') {
    sector().rodizio = t.value;
    render();
    toast((t.value === 'nenhum' ? 'Sem rodízio: cada pessoa fica sempre no mesmo turno.' : 'Rodízio ' + t.value + '.') + ' Use "Gerar" para refazer as 4 semanas com esse modelo.', true);
    return;
  }
  if (t.id === 'genShifts') {
    state.gen.shifts = t.value;
    render();
    return;
  }
  if (t.id === 'genPdv') {
    state.gen.pdv = t.checked;
    return;
  }
  if (t.id === 'genPosts') {
    state.gen.posts = t.checked;
    return;
  }
  if (t.id === 'weekStart') {
    if (!podeAlterarData()) {
      t.value = monday(state.baseMonday);
      toast('Só o administrador pode alterar a data de início do ciclo.');
      return;
    }
    if (window.afdRealizado) window.afdRealizado.troca(monday(t.value));
    else state.baseMonday = monday(t.value);
    render();
    return;
  }
  if (t.id === 'activeEmployees') {
    setActive(t.value);
    return;
  }
  if (t.id === 'pdvCount') {
    setPdv(t.value);
    return;
  }
  if (t.id === 'shiftCount') {
    setShiftCount(t.value);
    return;
  }
  if (t.id === 'rotationEnabled') {
    w.rotation.enabled = t.checked;
    w.rotation.message = t.checked
      ? 'Rodízio ativado. Configure as quantidades e aplique quando desejar.'
      : 'Rodízio desativado; a escala permanece manual.';
    render();
    return;
  }
  if (t.dataset.rotationCount !== undefined) {
    w.rotation.counts[+t.dataset.rotationCount] = Math.max(0, +t.value || 0);
    w.rotation.message = '';
    render();
    return;
  }
  if (t.dataset.mov !== undefined) {
    const s = sector();
    s.movement = { ...movement(), [t.dataset.mov]: t.value };
    render();
    return;
  }
  if (t.dataset.sunday !== undefined) {
    const sd = w.sunday,
      f = t.dataset.sunday;
    if (f === 'mode') {
      sd.mode = t.value;
      if (t.value === 'meio') {
        sd.start = '07:40';
        sd.end = '12:00';
      } else {
        sd.start = '07:00';
        sd.lunchStart = '11:00';
        sd.end = plus('07:00', workDuration(w.model, state.selectedWeek) + 120);
      }
    } else if (t.value) {
      if (f === 'start' && sd.mode === 'dia') {
        const delta = mins(t.value) - mins(sd.start);
        sd.end = time((mins(sd.end) + delta + 1440) % 1440);
      }
      sd[f] = t.value;
    }
    if (sd.mode === 'dia') {
      const st = mins(sd.start),
        ls = mins(sd.lunchStart),
        c = Math.min(st + 360, Math.max(st + 60, ls));
      if (c !== ls) {
        toast('Almoço do domingo ajustado para ' + time(c) + ': não pode haver mais de 6h seguidas sem intervalo.');
        sd.lunchStart = time(c);
      }
    }
    render();
    return;
  }
  if (t.dataset.porposto) {
    const on = t.checked;
    setPorPosto(on);
    render();
    toast(
      on
        ? 'Turnos por posto ligados em ' + SECTORS[state.selectedSector] + ': cada posto começou com uma cópia dos turnos atuais (ninguém mudou de horário). Ajuste em "Editar turnos deste posto". Os turnos gerais ficaram guardados.'
        : 'Turnos por posto desligados: voltaram os turnos gerais que estavam guardados. Os turnos de cada posto também ficaram guardados para quando ligar de novo.',
      true,
    );
    return;
  }
  if (t.dataset.autoflag) {
    const k = t.dataset.autoflag;
    snapDesfazer();
    sector().weeks.forEach((x, j) => {
      x[k] = t.checked;
      if (t.checked && k === 'autoSaida') x.shifts.forEach((sh) => sync(sh, x.model, j, x));
      if (t.checked && k === 'autoAlmoco') autoLunch(x, j, 0);
    });
    render();
    toast((k === 'autoAlmoco' ? 'Almoço' : 'Saída') + (t.checked ? ' automático ligado.' : ' automático desligado: edite à mão.'), true);
    return;
  }
  if (t.dataset.shift !== undefined && t.dataset.field === 'end') {
    const s = w.shifts[+t.dataset.shift];
    if (!t.value || mins(t.value) > closeMin() + TOL_FECH) {
      toast('Saída depois de ' + plus(fechaSem(), TOL_FECH) + ' (fechamento + tolerância de ' + TOL_FECH + ' min) não é permitida.');
    } else s.end = t.value;
    render();
    return;
  }
  if (t.dataset.shift !== undefined) {
    const s = w.shifts[+t.dataset.shift],
      f = t.dataset.field,
      dur = workDuration(w.model),
      wi = state.selectedWeek,
      oldStart = s.start;
    if (!t.value) {
      render();
      return;
    }
    /* entrada tarde demais: a jornada passaria do fechamento e a pessoa ficaria devendo horas */
    if (f === 'start' && mins(t.value) > maxStartTol(w.model, wi)) {
      toast(
        'Entrada das ' + t.value + ' não é permitida: com a jornada do ' + w.model + ' (' + hm(dur) + ' + 2h de almoço) o ' + s.name + ' terminaria às ' + plus(t.value, dur + 120) + ', depois do fechamento (' + fechaSem() + '), e a colaboradora ficaria devendo horas. Entrada máxima: ' + time(maxStartTol(w.model, wi)) + ' (já com a tolerância de ' + TOL_FECH + ' min após o fechamento).',
      );
      render();
      return;
    }
    const gap0 = gapOf(w),
      snap = clone({ shifts: w.shifts, employees: w.employees });
    s[f] = t.value;
    let ls = mins(s.lunchStart);
    if (f === 'start') ls += mins(s.start) - mins(oldStart);
    const [lo, hi] = lunchWin(mins(s.start), w.model, wi),
      c = Math.min(hi, Math.max(lo, ls));
    if (c !== ls && f === 'lunchStart')
      toast(
        'Almoço ajustado para ' +
          time(c) +
          ': não pode haver mais de 6h seguidas sem intervalo e a jornada deve cumprir a carga de ' +
          hm(dur) +
          '.',
      );
    s.lunchStart = time(c);
    const endAntes = s.end;
    sync(s, w.model, wi, w);
    if (!autoSaida(w) && f === 'start') s.end = plus(endAntes, mins(s.start) - mins(oldStart));
    /* build 220: não força mais o almoço do 2º turno para depois da volta do 1º; o alerta amarelo abaixo avisa se a loja ficar sem ninguém */
    s.lunchEnd = plus(s.lunchStart, 120);
    /* os turnos seguintes acompanham o almoço deste (1h de diferença; com 2 turnos, quando o 1º volta) */
    sortShifts(w);
    autoLunch(w, wi, w.shifts.indexOf(s));
    const gap = gapOf(w);
    /* build 220: não bloqueia mais — só alerta (amarelo) que a loja fica sem ninguém nesse intervalo */
    if (gap) w.almocoLivre = true;
    else delete w.almocoLivre;
    if (gap && !gap0)
      toast(
        'Atenção: das ' + time(gap[0]) + ' às ' + time(gap[1]) + (gap.posto ? ' o posto ' + (POST_NAMES[gap.posto] || gap.posto) : '') + ' fica sem nenhuma colaboradora trabalhando (todos os turnos em almoço ou sem cobertura). O horário foi gravado; se não for isso, ajuste o almoço de outro turno.',
        'aviso',
      );
    render();
    return;
  }
  if (t.dataset.off !== undefined) {
    const e = w.employees[+t.dataset.employee],
      day = t.dataset.off,
      need = offLimit(e);
    if (t.checked && !e.offDays.includes(day)) {
      if (diaFeriado(day)) {
        t.checked = false;
        toast('Erro: ' + day + ' é feriado com a loja fechada (' + holiday(date(day)).name + '). Folga em feriado fechado não conta como folga da semana: marque ' + (need === 1 ? 'a folga' : 'as ' + need + ' folgas') + ' em outros dias.');
        return;
      }
      if (e.offDays.filter((d) => !diaFeriado(d)).length >= need) {
        t.checked = false;
        toast(
          'Limite de ' +
            need +
            ' folga' +
            (need === 1 ? '' : 's') +
            ' nesta semana (' +
            w.model +
            '). Desmarque outro dia antes.',
        );
        return;
      }
      if (noSameOff().includes(e.station)) {
        const grp = w.employees.filter((x) => noSameOff().includes(x.station)),
          other = grp.find((x) => x !== e && x.offDays.includes(day));
        if (other && grp.length <= 3) {
          t.checked = false;
          toast(
            'Não é permitido: ' +
              other.name +
              ' (' +
              POST_NAMES[other.station] +
              ') já folga ' +
              day +
              '. ' +
              noSameOff().map((k) => POST_NAMES[k]).join(' e ') +
              ' não podem folgar no mesmo dia.',
          );
          return;
        }
      }
      e.offDays = [...e.offDays, day];
    }
    if (!t.checked) e.offDays = e.offDays.filter((x) => x !== day);
    render();
    return;
  }
  if (t.dataset.employee !== undefined) {
    const e = w.employees[+t.dataset.employee],
      f = t.dataset.field;
    if (f === 'name') {
      roster()[+t.dataset.employee].name = formataNome(t.value) || 'Colaboradora ' + e.id;
      render();
      return;
    }
    if (f === 'restricted') {
      roster()[+t.dataset.employee].restricted = t.checked;
      render();
      return;
    }
    if (f === 'folgaFixa') {
      const rr = roster()[+t.dataset.employee],
        dias = e.offDays.filter((d) => !closedDay(d, state.selectedWeek));
      /* build 221: quem só folga no domingo (0 folga na semana, ex.: 6x1 com folga no domingo) pode fixar o domingo */
      if (t.checked && !dias.length && !e.sundayWork && offLimit(e) === 0) {
        const esc = await askEscolha(formataNome(e.name) + ' não tem folga na semana: a folga dela é o domingo.\n\nFixar o domingo como folga em todas as semanas? (aí ela não trabalha em nenhum domingo e o gerador não coloca no domingo)', [['sim', 'Sim: folga fixa no domingo']]);
        if (esc !== 'sim') {
          t.checked = false;
          return;
        }
        rr.folgaFixa = ['domingo'];
        let tirados = 0;
        sector().weeks.forEach((w, k) => {
          const x = w.employees[+t.dataset.employee];
          if (x && x.sundayWork && !(w.realizada && semanaReal(k))) {
            x.sundayWork = false;
            tirados++;
          }
        });
        render();
        toast('Folga de ' + e.name + ' fixada no domingo em todas as semanas.' + (tirados ? ' Saiu de ' + tirados + ' domingo(s) em que estava escalada: confira se o domingo ficou com o mínimo do posto.' : ''), true);
        return;
      }
      if (t.checked && !dias.length) {
        t.checked = false;
        toast('Erro: marque primeiro os dias de folga de ' + e.name + '; depois ative "Folga fixa" para travá-los em todas as semanas.');
        return;
      }
      let comDom = false;
      if (t.checked && !e.sundayWork) {
        const esc = await askEscolha(
          formataNome(e.name) + ' está de folga no domingo nesta semana.\n\nO domingo também fica fixo como folga? (aí ela não trabalha em nenhum domingo e o gerador não coloca no domingo)',
          [['nao', 'Não: só ' + dias.join(', ') + ' (domingo continua revezando)'], ['sim', 'Sim: domingo também (não trabalha aos domingos)']],
        );
        if (esc === null) {
          t.checked = false;
          return;
        }
        comDom = esc === 'sim';
      }
      if (t.checked) rr.folgaFixa = comDom ? ['domingo', ...dias] : dias.slice();
      else delete rr.folgaFixa;
      let tirados = 0;
      if (comDom)
        sector().weeks.forEach((w, k) => {
          const x = w.employees[+t.dataset.employee];
          if (x && x.sundayWork && !(w.realizada && semanaReal(k))) {
            x.sundayWork = false;
            tirados++;
          }
        });
      render();
      toast(
        t.checked
          ? 'Folga de ' + e.name + ' fixada (' + (comDom ? 'domingo, ' : '') + dias.join(', ') + ') em todas as semanas. O gerador não mexe nela; para trocar, desmarque "Folga fixa".' +
              (tirados ? ' Saiu de ' + tirados + ' domingo(s) em que estava escalada: confira se o domingo ficou com o mínimo do posto.' : '')
          : 'Folga de ' + e.name + ' liberada: o gerador pode trocar os dias se for preciso.',
        true,
      );
      return;
    }
    if (f === 'fixo') {
      const rr = roster()[+t.dataset.employee];
      if (t.checked) rr.fixo = e.shift;
      else delete rr.fixo;
      render();
      toast(
        t.checked
          ? e.name + ' ficou fixa no ' + (e.shift + 1) + 'º turno em todas as semanas. Para trocar, desmarque “Turno fixo”.'
          : e.name + ' voltou ao rodízio de turnos.',
        true,
      );
      return;
    }
    /* turno: a linha fica no lugar (aviso "Reordenar agora"); posto: a linha já vai para a faixa do novo posto */
    if (f === 'shift' && t.classList.contains('tbl-sel')) congelaOrdem();
    else if (f === 'station' && t.classList.contains('tbl-sel')) soltaOrdem();
    if (f === 'shift') e.shift = +t.value;
    else if (f === 'station') {
      if (POST_NAMES[t.value]) {
        e.station = t.value;
        roster()[+t.dataset.employee].station = t.value;
      }
    } else if (f === 'pdv') e.pdv = +t.value;
    else if (f === 'sundayWork' && t.value === 'true' && sundayConflict(e) >= 0) {
      const k = sundayConflict(e);
      toast(
        'Não é permitido: ' +
          e.name +
          ' já trabalha no domingo da semana ' +
          (k + 1) +
          ' (' +
          short(date('domingo', k)) +
          '). Ninguém pode trabalhar dois domingos seguidos.',
      );
      render();
      return;
    } else e[f] = f === 'sundayWork' ? t.value === 'true' : t.value;
    if (f === 'sundayWork') e.offDays = e.offDays.slice(0, offLimit(e));
    render();
  }
});
document.addEventListener('click', (event) => {
  const wb = event.target.closest('[data-week]'),
    sb = event.target.closest('[data-sort]'),
    ppb = event.target.closest('[data-pp-edit],[data-pp-add],[data-pp-del],[data-pp-rep],[data-pp-close]'),
    dsb = event.target.closest('[data-dom-sort]'),
    jump = event.target.closest('[data-jump]'),
    tab = event.target.closest('.tab'),
    model = event.target.closest('[data-model]'),
    apply = event.target.closest('#applyRotation'),
    copy = event.target.closest('[data-replicate]'),
    suggest = event.target.closest('[data-suggest-off]'),
    sun = event.target.closest('[data-suggest-sundays]'),
    allOff = event.target.closest('[data-suggest-off-all]'),
    comp = event.target.closest('[data-complete]'),
    posts = event.target.closest('#applyPosts'),
    postsSem = event.target.closest('#applyPostsSemana'),
    clearPosts = event.target.closest('#clearPosts'),
    gen = event.target.closest('#genRun'),
    und = event.target.closest('#genUndo');
  if (wb) {
    state.selectedWeek = +wb.dataset.week;
    render();
    return;
  }
  if (sb) {
    setSort(sb.dataset.sort);
    return;
  }
  if (ppb) {
    const d = ppb.dataset;
    if (d.ppEdit) abrePpModal(d.ppEdit);
    else if (d.ppAdd) ppAddTurno(d.ppAdd);
    else if (d.ppDel !== undefined) ppDelTurno(+d.ppDel);
    else if (d.ppRep) ppReplica(d.ppRep);
    else fechaPpModal();
    return;
  }
  if (dsb) {
    setDomSort(dsb.dataset.domSort);
    return;
  }
  if (jump) {
    document.getElementById('operator-' + jump.dataset.jump)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  if (tab) {
    activateTab(tab.dataset.tab);
    return;
  }
  if (model) {
    setModel(model.dataset.model);
    return;
  }
  if (apply) {
    confirmaAntes('Aplicar o rodízio de turnos nas 4 semanas?\n\nOs turnos de todas mudam conforme o rodízio.', applyRotation);
    return;
  }
  if (copy) {
    replicate(copy.dataset.replicate, copy.dataset.alvo || 'todas');
    return;
  }
  if (suggest) confirmaAntes('Sugerir folgas nesta semana?\n\nAs folgas de todas desta semana são recalculadas (o que você marcou à mão pode mudar).', suggestOffDays);
  if (sun) confirmaAntes('Sugerir os domingos?\n\nQuem trabalha no domingo e as folgas podem mudar nas semanas abertas.', suggestSundays);
  if (allOff) confirmaAntes('Recalcular as folgas das 4 semanas?\n\nAs folgas e os domingos de todas são refeitos (o que você marcou à mão pode mudar).', suggestOffAll);
  if (comp) completarSemanas();
  /* build 265: "Em todas as semanas" e "Nesta e nas próximas" levam os números da semana aberta junto */
  const levaPlano = (desde) => {
    const sec = sector(),
      wi = state.selectedWeek,
      base = sec.weeks[wi],
      plano = Object.fromEntries(postKeys().map((k) => [k, (base.postShifts && base.postShifts[k]) || (sec.postShifts && sec.postShifts[k]) || null]).filter(([, v]) => v));
    sec.weeks.forEach((x, i) => {
      if (i < desde || i === wi || x.travada || x.realizada) return;
      if (Object.keys(plano).length) x.postShifts = clone(plano);
      else delete x.postShifts;
    });
  };
  if (posts) {
    levaPlano(0);
    applyPostPlan(false);
  }
  if (event.target.closest('#applyPostsProx')) {
    const sec = sector(),
      wi = state.selectedWeek;
    snapDesfazer();
    levaPlano(wi);
    const antes = clone(sec.weeks);
    const ok = applyPostPlan(true);
    if (ok === false) {
      sec.weeks = antes;
      render();
      return;
    }
    const novas = sec.weeks;
    sec.weeks = antes.map((x, i) => (i >= wi ? novas[i] : x));
    if (hasPdv()) sec.weeks.forEach((x, i) => i >= wi && !x.travada && !x.realizada && assignPdvs(x, i, true));
    render();
    toast('Rodízio da Semana ' + (wi + 1) + ' aplicado nela e nas próximas. As semanas antes dela não mudaram.', true);
  }
  /* build 256: rodízio só na semana aberta — calcula o rodízio normal e guarda o resultado só nesta semana; as outras não mudam */
  if (postsSem) {
    const sec = sector(),
      wi = state.selectedWeek,
      w = sec.weeks[wi];
    if (w.travada || w.realizada) return toast('Semana travada: o rodízio não muda nada nela.');
    snapDesfazer();
    const antes = clone(sec.weeks);
    const ok = applyPostPlan(true);
    if (ok === false) {
      sec.weeks = antes;
      render();
      return;
    }
    const nova = sec.weeks[wi];
    sec.weeks = antes;
    sec.weeks[wi] = nova;
    render();
    toast('Rodízio aplicado só na Semana ' + (wi + 1) + '. As outras semanas não mudaram.', true);
  }
  if (clearPosts) {
    const sec = sector();
    delete sec.postShifts;
    delete sec.posts;
    sec.weeks.forEach((x) => delete x.postShifts);
    render();
    toast('Rodízio dos postos voltou ao automático.');
  }
  if (gen) generateAll();
  if (und || event.target.closest('#undoTopBtn')) undoGenerate();
});
document.getElementById('decreaseActive').addEventListener('click', () => setActive(week().activeCount - 1));
document.getElementById('increaseActive').addEventListener('click', () => setActive(week().activeCount + 1));
document.getElementById('decreasePdv').addEventListener('click', () => setPdv(week().pdvCount - 1));
document.getElementById('increasePdv').addEventListener('click', () => setPdv(week().pdvCount + 1));
const pb = document.getElementById('printButton');
if (pb) pb.addEventListener('click', printNow);
window.addEventListener('afterprint', () => delete document.body.dataset.printMode);
document.getElementById('resetAllButton').addEventListener('click', async () => {
  {
    const tv = sector().weeks.map((w, wi) => (w.travada ? wi + 1 : 0)).filter(Boolean);
    if (tv.length) return alertaTravada(tv, 'restaurar as 4 semanas');
  }
  if (
    await await askConfirm(
      'Restaurar as 4 semanas de ' +
        SECTORS[state.selectedSector] +
        '? Toda a escala deste setor será apagada (os outros setores não mudam).',
    )
  ) {
    sector().weeks = [0, 1, 2, 3].map(newWeek);
    state.selectedWeek = 0;
    state.notice = '';
    render();
    toast('As 4 semanas de ' + SECTORS[state.selectedSector] + ' foram restauradas.', true);
  }
});
document.getElementById('resetButton').addEventListener('click', async () => {
  if (week().travada) return alertaTravada([state.selectedWeek + 1], 'restaurar esta semana');
  if (await await askConfirm('Restaurar somente a semana aberta? Esta ação não muda as outras semanas.')) {
    sector().weeks[state.selectedWeek] = newWeek();
    render();
    toast('A semana ' + (state.selectedWeek + 1) + ' foi restaurada.', true);
  }
});
render();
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
    document.body.appendChild(ov);
    ov.querySelector('[data-e="' + opcoes[0][0] + '"]').focus();
  });
}
/* build 281: toda ação que mexe em várias folgas/semanas pergunta antes (balão com OK) */
function confirmaAntes(msg, fn) {
  if (window.TESTE_AUTO_OK) return Promise.resolve(fn()); /* só nos testes automáticos */
  return askConfirm(msg + '\n\nSemana travada não muda. Dá para voltar com Desfazer.').then((ok) => (ok ? fn() : toast('Nada foi alterado.', true)));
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

/* ===== PDVs por turno (selecionável) ===== */
/* build 255: PDVs de cada turno é da SEMANA (w.pdvPlan). Planos antigos do setor viram o plano de cada semana. */
function planoPdv(w) {
  return (w && w.pdvPlan) || {};
}
function pdvPlanPanel() {
  if (!hasPdv()) return '';
  const w = week(),
    plan = planoPdv(w),
    trav = !!(w.travada || w.realizada);
  const rows = w.shifts
    .map((sh, i) => {
      /* turnos por posto: PDV é só da Operadora Caixa, então só os turnos do caixa aparecem aqui */
      if (sh.posto && sh.posto !== 'caixa') return '';
      const n = w.employees.filter((e) => e.station === 'caixa' && e.shift === i && !saiuDaSemana(e)).length /* build 279: quem saiu não conta */,
        sel = (plan[i] || []).filter((x) => x <= w.pdvCount).slice(0, n),
        warn = false;
      const chips = activePdvs(w)
        .map(
          (p) =>
            `<label class="pdv-chip"><input type="checkbox" data-pdvshift="${i}" value="${p}" ${sel.includes(p) ? 'checked' : ''} ${trav ? 'disabled' : ''} /><span>${pdvN(p)}</span></label>`,
        )
        .join('');
      return `<div class="pdv-shift"><b>${escape(sh.name)} · ${horarioTurno(sh)}</b><small class="${warn ? 'post-warn' : ''}">${n} operadora${n === 1 ? '' : 's'} neste horário · ${sel.length ? sel.length + ' de ' + n + ' PDV' + (n === 1 ? '' : 's') + ' marcado' + (sel.length === 1 ? '' : 's') : 'pode marcar até ' + n + ' PDV' + (n === 1 ? '' : 's') + ' (ou deixe automático)'}${warn ? ' (faltam PDVs marcados: o restante usa outros números livres ou faz troca)' : ''}</small><div class="pdv-chips">${chips}</div></div>`;
    })
    .join('');
  return `<div class="pdv-plan"><label>PDVs de cada turno (Operadora Caixa)</label><p class="helper">Marque quais PDVs cada turno usa, no máximo um por operadora do horário (4 operadoras cedo = até 4 PDVs); sem marcação, o sistema escolhe automático (1º turno nos números mais baixos). <b>Vale só para a semana aberta</b> (cada semana pode ter os seus PDVs, se faltar gente numa delas); use o botão abaixo para levar para as próximas semanas. O mesmo PDV pode ser marcado em mais de um turno: quando não há PDV livre, a operadora do turno seguinte assume o PDV de quem sai antes (troca de operadora). Quem passar da quantidade marcada usa outro PDV livre.</p>${rows}${pdvSwaps()}${trav ? '<p class="helper">Semana travada: os PDVs não mudam.</p>' : `<div class="pdv-plan-btns"><button class="button outline" id="applyPdvPlan" type="button">Só nesta semana</button>${state.selectedWeek < sector().weeks.length - 1 ? '<button class="button secondary" id="applyPdvPlanSeg" type="button">↪ Nesta e nas próximas</button>' : ''}</div>`}<button class="link-btn" id="clearPdvPlan" type="button">Limpar escolha (automático)</button></div>`;
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.matches || !t.matches('[data-pdvshift]')) return;
  const sh = +t.dataset.pdvshift,
    w0 = week(),
    lim = w0.employees.filter((x) => x.station === 'caixa' && x.shift === sh && !saiuDaSemana(x)).length;
  if (w0.travada || w0.realizada) return render();
  w0.pdvPlan = w0.pdvPlan || {};
  const cur = new Set(w0.pdvPlan[sh] || []),
    v = +t.value;
  if (t.checked && cur.size >= lim) {
    render();
    const nome = (week().shifts[sh] || {}).name || 'Este turno';
    toast(
      lim
        ? 'Erro: o ' + nome + ' tem só ' + lim + ' operadora' + (lim === 1 ? '' : 's') + ' e você tentou marcar o PDV ' + pdvN(v) + '. Desmarque um PDV antes ou aumente as operadoras do turno.'
        : 'Erro: o ' + nome + ' não tem nenhuma operadora da Frente de Caixa, então não dá para marcar PDVs nele.',
    );
    return;
  }
  t.checked ? cur.add(v) : cur.delete(v);
  w0.pdvPlan[sh] = [...cur].sort((a, b) => a - b);
  /* só esta semana: quem estava revezando ou fora da lista vai para o PDV recém-marcado */
  assignPdvs(w0, state.selectedWeek);
  render();
});
document.addEventListener('click', (e) => {
  const b = e.target.closest && e.target.closest('#applyPdvPlan,#applyPdvPlanSeg,#clearPdvPlan,#applyPdvActive');
  if (!b) return;
  const w0 = week();
  if (b.id === 'clearPdvPlan') {
    if (w0.travada || w0.realizada) return toast('Semana travada: os PDVs não mudam.');
    w0.pdvPlan = {};
    render();
    toast('PDVs por turno desta semana voltaram ao automático.');
    return;
  }
  /* build 262: aplicar os PDVs também refaz os dias: tira os PDVs trocados à mão em cada dia (Escala do dia) */
  const limpaDias = (w) => {
    const n = w.pdvDia ? Object.values(w.pdvDia).reduce((t, d) => t + Object.keys(d || {}).length, 0) : 0;
    delete w.pdvDia;
    return n;
  };
  if (b.id === 'applyPdvPlan') {
    if (w0.travada || w0.realizada) return toast('Semana travada: os PDVs não mudam.');
    assignPdvs(w0, state.selectedWeek, true);
    const nd = limpaDias(w0);
    render();
    toast('PDVs aplicados na Semana ' + (state.selectedWeek + 1) + (nd ? ', e os dias também (' + nd + ' troca' + (nd === 1 ? '' : 's') + ' feita' + (nd === 1 ? '' : 's') + ' à mão na Escala do dia voltou' + (nd === 1 ? '' : 'aram') + ' ao automático)' : '') + '.', true);
    return;
  }
  /* build 254: igual ao Gerar — vale da semana aberta em diante; semanas travadas (cadeado) ou já realizadas ficam como estão */
  const de = state.selectedWeek,
    feitas = [],
    puladas = [];
  let diasLimpos = 0;
  const plano = clone(planoPdv(w0));
  sector().weeks.forEach((w, wi) => {
    if (wi < de) return;
    if (w.travada || w.realizada) return puladas.push(wi + 1);
    if (b.id === 'applyPdvPlanSeg') w.pdvPlan = clone(plano); /* leva os PDVs de cada turno desta semana para as próximas */
    assignPdvs(w, wi, true);
    diasLimpos += limpaDias(w);
    feitas.push(wi + 1);
  });
  render();
  const lst = (a) => (a.length === 1 ? 'Semana ' + a[0] : 'Semanas ' + a.slice(0, -1).join(', ') + ' e ' + a[a.length - 1]);
  if (!feitas.length) toast('Nada aplicado: ' + lst(puladas) + ' está travada. Destrave para mudar os PDVs.');
  else toast('PDVs aplicados: ' + lst(feitas) + (diasLimpos ? ', com os dias (' + diasLimpos + ' troca' + (diasLimpos === 1 ? '' : 's') + ' feita' + (diasLimpos === 1 ? '' : 's') + ' à mão voltou' + (diasLimpos === 1 ? '' : 'aram') + ' ao automático)' : '') + '.' + (puladas.length ? ' ' + lst(puladas) + ' travada' + (puladas.length > 1 ? 's' : '') + ', não mudou.' : ''), true);
});

/* resumo das trocas de operadora no mesmo PDV (semana selecionada) */
function pdvSwaps() {
  const w = week(),
    by = {};
  w.employees
    .filter((e) => e.station === 'caixa')
    .forEach((e) => {
      (by[e.pdv] = by[e.pdv] || []).push(e);
    });
  const list = Object.keys(by)
    .map(Number)
    .sort((a, b) => a - b)
    .map((p) => {
      const g = by[p]
        .filter((e) => w.shifts[e.shift])
        .sort((a, b) => mins(w.shifts[a.shift].end) - mins(w.shifts[b.shift].end));
      if (g.length < 2 || new Set(g.map((e) => e.shift)).size < 2) return '';
      return `<li><b>PDV ${pdvN(p)}</b>: ${g
        .map((e, i) => {
          const f = w.shifts[e.shift];
          return (
            escape(e.name) +
            ' (' +
            f.start +
            '–' +
            f.end +
            ')' +
            (i < g.length - 1 ? ' → troca às ' + f.end + ' →' : '')
          );
        })
        .join(' ')}</li>`;
    })
    .filter(Boolean);
  return list.length
    ? `<div class="pdv-swaps"><b>Trocas de operadora nesta semana</b><ul>${list.join('')}</ul></div>`
    : '';
}

/* ===== baixar a escala (semana + domingo) em arquivo para imprimir ===== */
/* ===== impressão: UM só documento (mesmo HTML/CSS) usado pelos dois botões; tela = papel ===== */
async function buildPrintHtml(autoPrint) {
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]),
    name = SECTORS[state.selectedSector],
    posts = hasPosts();
  let logo = '';
  try {
    const r = await fetch('logo.png'),
      b = await r.blob();
    logo = await new Promise((ok) => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.onerror = () => ok('');
      f.readAsDataURL(b);
    });
  } catch (e) {}
  const year = (h) => h.replace(/(\d{1,2}\/\d{1,2})\/\d{2}(?!\d)/g, '$1');
  const cells = (tr, drop) => [...tr.children].filter((c, k) => !drop.includes(k));
  /* semana: colaboradora, posto, entrada, almoço, saída, folgas (sem Turno e sem Limite c/ extras) */
  const nRows = week().employees.length;
  const wrowsRaw = [...document.querySelectorAll('#scheduleTable tbody tr:not(.grp)')].map((tr) => {
    const c = [...tr.children];
    c.splice(c.length - 1, 1);
    c.splice(1, 1);
    const cells2 = c.map((td, k) => {
      const v = td.dataset.print !== undefined ? td.dataset.print : td.innerHTML;
      if (k === c.length - 1 && td.dataset.ei !== undefined && week().employees[+td.dataset.ei]) return chipsPrint(week().employees[+td.dataset.ei], nRows > 14);
      return k === c.length - 1 ? year(v) : k === 0 ? (tr.classList.contains('aus-row') ? '<span style="color:#b91c1c">' + esc(td.textContent.trim()) + '</span>' : esc(td.textContent.trim())) : v;
    });
    const last = c[c.length - 1];
    cells2.ei = last && last.dataset.ei !== undefined ? +last.dataset.ei : -1;
    return cells2;
  });
  /* ordem da impressão: 1º por posto (todo mundo do posto junto), 2º por horário de entrada, depois nome; cada posto com uma faixa de título */
  const postOrder = (k) => {
    const i = postKeys().indexOf(k);
    return i < 0 ? 99 : i;
  };
  const ordena = (rows, wk) => {
    const emps = week().employees,
      key = (r) => {
        const e = emps[r.ei];
        if (!e) return [99, 9999, ''];
        const s = week().shifts[e.shift];
        /* quem está de férias/atestado a semana inteira fica no fim do próprio posto */
        return [(posts ? postOrder(e.station) : 0) * 2 + (foraSemana(e) ? 1 : 0), s ? mins(s.start) * 2000 + mins(s.lunchStart || '00:00') : 9999 * 2000, e.name];
      };
    const out = [...rows].sort((x, y) => {
      const p = key(x),
        q = key(y);
      return p[0] - q[0] || p[1] - q[1] || String(p[2]).localeCompare(String(q[2]), 'pt-BR');
    });
    if (!posts) return out;
    const res = [];
    let atual = null;
    out.forEach((r) => {
      const e = emps[r.ei],
        k = e ? e.station : null;
      if (k !== atual) {
        atual = k;
        const n = out.filter((x) => emps[x.ei] && emps[x.ei].station === k && !foraSemana(emps[x.ei])).length;
        res.push({ grupo: (k && POST_NAMES[k] ? POST_NAMES[k] : 'Sem posto') + ' · ' + n + (n === 1 ? ' pessoa' : ' pessoas') });
      }
      res.push(r);
    });
    return res;
  };
  const wrows = ordena(wrowsRaw);
  const whead = ['Colaboradora', posts ? 'Posto' : null, 'Entrada', 'Almoço', 'Saída', 'Folgas com data'].filter(
    Boolean,
  );
  const srowsN = sundayWorkers().length;
  const srowsRaw = [...document.querySelectorAll('#sundaySchedule tbody tr')]
    .map((tr) => {
      const c = [...tr.children].filter((td) => !td.classList.contains('sun-rem')); // o botão Remover não vai para o papel
      if (c.length < 3) return null;
      c.splice(1, 1);
      const row = c.map((td, k) => (k === 0 ? esc(td.textContent.trim()) : td.innerHTML)),
        ee = week().employees[+tr.dataset.ei];
      row.push(ee ? chipsPrint(ee, srowsN > 14) : '');
      row.ei = ee ? week().employees.indexOf(ee) : -1;
      return row;
    })
    .filter(Boolean);
  let srows = ordena(srowsRaw);
  let shead = ['Colaboradora', posts ? 'Posto' : null, 'Entrada', 'Intervalo', 'Saída', 'Folgas com data'].filter(Boolean);
  /* coluna Intervalo só aparece se alguém tiver intervalo no domingo */
  const ii = shead.indexOf('Intervalo'),
    semInt = srows.every((r) => r.grupo || !String(r[ii] || '').replace(/<[^>]*>/g, '').replace(/[—\-\s]/g, ''));
  if (semInt) {
    shead = shead.filter((_, k) => k !== ii);
    srows = srows.map((r) => {
      if (r.grupo) return r;
      const n = r.filter((_, k) => k !== ii);
      n.ei = r.ei;
      return n;
    });
  }
  /* domingo com vários turnos: coluna Turno com o nome do turno de cada pessoa */
  const dtp = turnosDomingo();
  if (dtp && dtp.length) {
    shead.splice(1, 0, 'Turno');
    srows = srows.map((r) => {
      if (r.grupo) return r;
      const ee = week().employees[r.ei],
        t = ee ? dtp[turnoDomDe(ee.name)] : null,
        n = r.slice();
      n.splice(1, 0, t ? esc(t.nome) : '—');
      n.ei = r.ei;
      return n;
    });
  }
  const wm = printMetrics(wrows.length, 126, 11, 14),
    smFit = printMetrics(srows.length + 1, 150, 11, 14),
    /* o domingo usa o mesmo tamanho de letra e de linha da semana (só diminui se tiver mais gente que a semana) */
    sm = smFit.font < wm.font ? smFit : wm;
  const wid = posts ? [17, 21, 8, 12, 8, 34] : [24, 10, 15, 10, 41],
    sid0 = semInt ? (posts ? [17, 21, 8, 8, 46] : [24, 15, 10, 51]) : wid,
    sid = dtp && dtp.length ? [sid0[0] - 3, 12, ...sid0.slice(1, -1), sid0[sid0.length - 1] - 9] : sid0;
  const table = (head, rows, m, widths, cls) =>
    `<table class="${cls}" style="--f:${m.font}pt;--r:${m.row}mm"><thead><tr>${head.map((h, k) => `<th style="width:${widths[k] || 'auto'}%">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => (r.grupo ? `<tr class="grp"><td colspan="${head.length}">${esc(r.grupo)}</td></tr>` : `<tr>${r.map((v, k) => `<td${k === 0 ? ' class="n"' : ''}>${v}</td>`).join('')}</tr>`)).join('') || `<tr><td colspan="${head.length}">Nenhuma colaboradora programada para este domingo.</td></tr>`}</tbody></table>`;
  const img = logo ? `<img src="${logo}" alt="">` : '';
  const css = `@page{size:A4 landscape;margin:8mm}tr.grp td{background:#173766;color:#fff;font-weight:700;font-size:calc(var(--f) * .85);text-transform:uppercase;letter-spacing:.4px;padding:1mm 2mm;height:auto}*{box-sizing:border-box}html{background:#e9ecef}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111}.page{width:281mm;margin:0 auto 6mm;background:#fff;padding:0;break-after:page}.page:last-child{break-after:auto;margin-bottom:0}.top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;border-bottom:2px solid #f7c82c;padding:0 0 3mm;margin:0 0 3mm}.top img{height:11mm}.brand{display:flex;align-items:center;gap:8px}.brand b{display:block;color:#ba2025;font-size:15px;line-height:1.1}.brand small{display:block;color:#173766;font-size:8px;letter-spacing:.6px;font-weight:bold;margin-top:3px}.brand .s{color:#173766;font-size:15px}.mid{grid-column:2;text-align:center;font-weight:bold;font-size:15px}.title{text-align:center;color:#173766;font-weight:bold;font-size:15px;line-height:1.5;margin:6mm 0 3mm}table{width:100%;border-collapse:collapse;white-space:nowrap}th{background:#f3f5f8;color:#173766;text-align:left;font-size:calc(var(--f)*.75);text-transform:uppercase;letter-spacing:.3px;height:8mm;padding:0 8px}td{height:var(--r);font-size:var(--f);padding:0 8px;border-bottom:1px solid #d9dde3;vertical-align:middle}td.n{font-weight:bold}.swap-note{font-weight:bold;color:#b00020}.pcs{display:flex;gap:.8mm}.pc{flex:1;text-align:center;border:.25mm solid #c5ccd6;border-radius:1mm;font-size:calc(var(--f)*.6);padding:.4mm 0;line-height:1.15;color:#444}.pc.off,.pc.dom-off{background:#ba2025;border-color:#ba2025;color:#fff;font-weight:bold}.pc.dom-work{background:#f7c82c;border-color:#e0ad00;color:#111;font-weight:bold}.pc.aus{background:#f3e8ff;border-color:#c4a5ea;color:#4c1d95}.pc.fer{background:#1f8a4c;border-color:#1f8a4c;color:#fff;font-weight:bold}.pc.fer-ab{border:.5mm solid #1f8a4c}.pc{-webkit-print-color-adjust:exact;print-color-adjust:exact}.pc:not(.off):not(.dom-off):not(.dom-work):not(.aus):not(.fer){border:.5mm solid #173766;color:#111;font-weight:bold}.pc.fer-ab{border-color:#1f8a4c}.shift-pill{display:none}.leg{display:flex;flex-wrap:wrap;gap:3mm;align-items:center;font-size:8pt;color:#333;margin:2.5mm 0 0}.leg span{display:inline-flex;align-items:center;gap:1.2mm}.leg .pc{display:inline-block;flex:none;width:6mm;height:3mm;padding:0}@media print{html{background:#fff}.page{margin:0}}`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Escala ${esc(comCidade(name))} · ${periodoArquivo(addDias(state.baseMonday, 7 * state.selectedWeek), addDias(state.baseMonday, 7 * state.selectedWeek + 6)).replace(/-a-/, ' a ').replace(/-/g, '/')}</title><style>${css}</style></head><body><section class="page"><div class="top"><div class="brand">${img}<div><b>Gestão de Escalas</b><small>GRUPO SÃO LUIZ</small></div></div></div><div class="title">Escala semanal · ${esc(comCidade(name))}<br>${esc(range())}</div>${table(whead, wrows, wm, wid, 'wk')}<div class="leg"><b>Cores:</b><span><i class="pc off"></i>Folga</span><span><i class="pc dom-work"></i>Domingo trabalhado</span><span><i class="pc aus"></i>Férias / atestado</span><span><i class="pc fer"></i>Feriado · loja fechada</span><span><i class="pc fer-ab"></i>Feriado comum</span>${week().employees.some((e) => e.fixo !== undefined || (e.folgaFixa && e.folgaFixa.length)) ? '<span>🔒 = folga fixa ou turno fixo (a gerência não deve trocar)</span>' : ''}${DAYS.map((d) => {
      const he = !closedDay(d[0]) && horarioEspecial(date(d[0]));
      return he ? `<span><b>${esc(d[1].replace('.', ''))} ${short(date(d[0])).slice(0, 5)}</b> · ${esc(he.nome)}: loja ${esc(he.txt)} (quem tem turno até depois sai no fechamento)</span>` : '';
    }).join('')}</div></section><section class="page"><div class="top"><div class="brand">${img}<span class="s"><b style="color:#173766">${esc(comCidade(name))}</b></span></div><div class="mid">Escala de domingo · ${short(date('domingo'))}</div></div>${table(shead, srows, sm, sid, 'sun')}</section>${feriadoPrintPages(img, esc, name)}${autoPrint ? "<script>addEventListener('load',()=>setTimeout(()=>print(),400))<\/script>" : ''}</body></html>`;
}
async function printFile() {
  if (ordemFixa) {
    soltaOrdem();
    render();
  }
  if (issues().length) {
    renderWarning();
    document.getElementById('scheduleWarning').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const html = await buildPrintHtml(true),
    ini = addDias(state.baseMonday, 7 * state.selectedWeek),
    /* nome com o período da semana: escala-frente-caixa_06-12-2026-a-12-12-2026.html */
    fname = 'escala-' + state.selectedSector + '_' + periodoArquivo(ini, addDias(ini, 6)) + '.html';
  try {
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) {
      await d.save({ filename: fname, data: html });
      toast('Abra o arquivo baixado: ele já abre a impressão.', true);
      return;
    }
  } catch (e) {
    if (e && e.code === 'declined') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = fname;
  a.click();
}
async function printNow() {
  if (ordemFixa) {
    soltaOrdem();
    render();
  }
  if (issues().length) {
    renderWarning();
    document.getElementById('scheduleWarning').scrollIntoView({ behavior: 'smooth', block: 'center' });
    return;
  }
  const html = await buildPrintHtml(false),
    f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  document.body.appendChild(f);
  f.onload = () =>
    setTimeout(() => {
      try {
        f.contentWindow.focus();
        f.contentWindow.print();
      } catch (e) {
        toast('Não deu para imprimir aqui. Use "Baixar para imprimir".');
      }
      setTimeout(() => f.remove(), 120000);
    }, 400);
  f.srcdoc = html;
}
/* ===== build 258: botões de impressão nos quadros (sempre só o setor selecionado) =====
   Cobertura por horário: "Imprimir cobertura" (com os PDVs abertos) e "Folhas por dia" (domingo a sábado, uma folha por dia).
   Quantidade de folgas: "Imprimir folgas" (quem folga em cada dia). O "Baixar para imprimir" do topo continua igual. */
/* deixa o CSS de uma folha valendo só dentro de .xf (para juntar com a escala da semana no mesmo arquivo) */
const escopaXf = (css) =>
  css
    .replace(/@page\{[^}]*\}/g, '')
    .replace(/(^|\})\s*([^@{}][^{}]*)\{/g, (m, a, sel) => a + sel.split(',').map((x) => (/^(body|html)$/.test(x.trim()) ? '.xf' : '.xf ' + x.trim())).join(',') + '{');
const XF_CSS = () =>
  `@page dia{size:A4 portrait;margin:12mm}
.xf{font:12.5px/1.35 Arial,Helvetica,sans-serif;color:#111;break-before:page;page-break-before:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body>.xf:first-child{break-before:auto;page-break-before:auto}.xf.pg-dia{page:dia}
${escopaXf(FOLHA_DIA_CSS)}
.xf table.xf-folgas td{font-size:12px;font-weight:bold}.xf table.xf-folgas td:first-child{white-space:nowrap;font-weight:700;width:14%}.xf .xf-n{width:9%;text-align:center}
.xf table.xf-cob{table-layout:fixed}.xf table.xf-cob th,.xf table.xf-cob td{text-align:center;border:1px solid #475569;padding:3px 2px;font-size:11px;font-weight:700}
.xf table.xf-cob td:first-child,.xf table.xf-cob th:first-child{width:11%;font-weight:600}.xf table.xf-cob th{text-transform:none;font-size:10px;color:#173766}
.xf table.xf-cob small{display:block;font-size:8.5px;font-weight:700;color:#222;line-height:1.15}.xf table.xf-cob .cov-pdv{color:#173766}
.xf .coverage-high{background:#dcfce7}.xf .coverage-low{background:#fee2e2}.xf .coverage-mid{background:#fef9c3}.xf .coverage-none{background:#f3f4f6;color:#9ca3af}
.xf .xf-nota{font-size:10px;color:#555;margin:6px 0 0}`;
/* build 287: cidade da conta (Painel ADM) nos títulos das impressões; conta sem cidade fica sem */
function cidadeNome() {
  const c = typeof window !== 'undefined' && window.cidadeInfo ? window.cidadeInfo(window.cidadeConta) : null;
  return c ? c.nome : '';
}
const comCidade = (t) => (cidadeNome() ? t + ' · ' + cidadeNome() : t);
function xfTopo(logo, titulo, sub) {
  return `<div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${comCidade(titulo)}</h1><p>${sub}</p></div></div>`;
}
function folhaFolgasHtml(logo) {
  const wi = state.selectedWeek,
    esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const linhas = DAYS.map((d) => {
    const p = pessoasDoDia(wi, d[0]),
      dt = date(d[0], wi),
      nomes = (l) => l.map((x) => esc(x.e.name) + (x.fixa ? ' 🔒' : '') + (hasPosts() && POST_NAMES[x.e.station] ? ' <small>(' + esc(POST_NAMES[x.e.station]) + ')</small>' : '')).join(', ') || '—';
    if (p.fechado) return `<tr><td>${d[1].replace('.', '')} ${short(dt).slice(0, 5)}</td><td class="xf-n">—</td><td colspan="2">Loja fechada: ${esc(p.fechado)}</td></tr>`;
    return `<tr><td>${d[1].replace('.', '')} ${short(dt).slice(0, 5)}</td><td class="xf-n">${p.ferAberto ? '—' : p.trab.length}</td><td>${p.ferAberto ? 'Feriado: veja a escala do feriado' : nomes(p.folga)}</td><td>${nomes(p.aus)}</td></tr>`;
  }).join('');
  return `${xfTopo(logo, 'Folgas da semana', esc(SECTORS[state.selectedSector] || '') + ' · ' + short(date('domingo', wi)) + ' a ' + short(date('sábado', wi)))}<table class="xf-folgas"><thead><tr><th>Dia</th><th class="xf-n">Trabalham</th><th>De folga</th><th>Férias / atestado</th></tr></thead><tbody>${linhas}</tbody></table><p class="rod">🔒 = folga fixa · Impresso em ${new Date().toLocaleString('pt-BR')}</p>`;
}
function folhaCoberturaHtml(logo) {
  const wi = state.selectedWeek;
  renderBoard();
  const t = document.getElementById('coverageBoard');
  if (!t) return '';
  const c = t.cloneNode(true);
  c.querySelectorAll('.oa-ctl,button').forEach((x) => x.remove());
  c.querySelectorAll('[title]').forEach((x) => x.removeAttribute('title'));
  c.removeAttribute('id');
  c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  c.className = 'xf-cob';
  const posto = boardPosto ? POST_NAMES[boardPosto] : 'Todos os postos',
    passo = (BOARD_PASSOS.find((p) => p[0] === boardPasso()) || [0, ''])[1];
  return `${xfTopo(logo, 'Cobertura por horário', escape(SECTORS[state.selectedSector] || '') + ' · ' + short(date('domingo', wi)) + ' a ' + short(date('sábado', wi)) + ' · ' + escape(posto) + ' · intervalo de ' + passo)}${c.outerHTML}<p class="xf-nota">Número = quantas pessoas trabalham na maior parte da faixa (fora do almoço). Linha pequena = outro número dentro da faixa e o horário. ${hasPdv() && (!boardPosto || boardPosto === 'caixa') ? '"PDV" = PDVs abertos na faixa (operadoras que trabalham pelo menos metade dela). ' : ''}Verde = mais gente, vermelho = menos.</p><p class="rod">Impresso em ${new Date().toLocaleString('pt-BR')}</p>`;
}
async function imprimeFolhas(op) {
  const ini = addDias(state.baseMonday, 7 * state.selectedWeek),
    titulo = (op.cob ? 'Cobertura' : op.dias ? 'Folhas por dia' : 'Folgas') + ' ' + (SECTORS[state.selectedSector] || '') + ' ' + periodoArquivo(ini, addDias(ini, 6)),
    logo = await logoWebData();
  let extra = '';
  /* build 262: cada folha numa página só (dia: A4 em pé; folgas e cobertura: A4 deitado) */
  if (op.dias) extra += DAYS.map((d) => `<section class="xf pg-dia fit" data-w="186" data-h="273">${folhaDiaHtml(d[0], logo)}</section>`).join('');
  if (op.folgas) extra += `<section class="xf fit" data-w="281" data-h="194">${folhaFolgasHtml(logo)}</section>`;
  if (op.cob) extra += `<section class="xf fit" data-w="281" data-h="194">${folhaCoberturaHtml(logo)}</section>`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escape(titulo)}</title><style>@page{size:A4 landscape;margin:8mm}*{box-sizing:border-box}body{margin:0}${XF_CSS()}</style></head><body>${extra}${ENCAIXA_JS}</body></html>`;
  window.__ultimaImpressao = html;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(html);
  d.close();
  setTimeout(() => {
    try {
      f.contentWindow.focus();
      f.contentWindow.print();
    } catch (_) {
      toast('Não deu para imprimir aqui.');
    }
    setTimeout(() => f.remove(), 60000);
  }, 400);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-imprime]');
  if (!b) return;
  const k = b.dataset.imprime;
  imprimeFolhas({ [k]: true });
});
document.getElementById('printFileButton').addEventListener('click', printFile);
/* build 198: as 4 semanas do ciclo num arquivo só (cada semana com a página da semana e a do domingo, na ordem) */
async function printFile4() {
  if (ordemFixa) {
    soltaOrdem();
    render();
  }
  const keep = state.selectedWeek,
    n = (sector().weeks || []).length || 4,
    ruim = errosPorSemana().findIndex((l) => l.length);
  if (ruim >= 0) {
    state.selectedWeek = ruim;
    render();
    renderWarning();
    document.getElementById('scheduleWarning').scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('A Semana ' + (ruim + 1) + ' tem erro. Corrija antes de baixar as 4 semanas.');
    return;
  }
  let head = '';
  const partes = [];
  try {
    for (let wi = 0; wi < n; wi++) {
      state.selectedWeek = wi;
      render();
      const h = await buildPrintHtml(false),
        a = h.indexOf('<body>') + 6,
        b = h.lastIndexOf('</body>');
      if (!head) head = h.slice(0, a);
      partes.push(h.slice(a, b));
    }
  } finally {
    state.selectedWeek = keep;
    render();
  }
  const ini = state.baseMonday,
    fim = addDias(ini, 7 * n - 1),
    per = periodoArquivo(ini, fim);
  head = head.replace(/<title>[^<]*<\/title>/, '<title>Escala ' + comCidade(SECTORS[state.selectedSector]).replace(/[&<>]/g, '') + ' · 4 semanas · ' + per.replace(/-a-/, ' a ').replace(/-/g, '/') + '</title>');
  const html = head + partes.join('') + "<script>addEventListener('load',()=>setTimeout(()=>print(),400))<\/script></body></html>",
    fname = 'escala-' + state.selectedSector + '_4-semanas_' + per + '.html';
  try {
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) {
      await d.save({ filename: fname, data: html });
      toast('Abra o arquivo baixado: ele já abre a impressão das 4 semanas.', true);
      return;
    }
  } catch (e) {
    if (e && e.code === 'declined') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = fname;
  a.click();
}
document.getElementById('print4Button').addEventListener('click', printFile4);
/* build 236: celular — botão "⋯ Mais" abre/fecha as ações menos usadas da barra do topo */
(() => {
  const bt = document.getElementById('maisAcoes'), bar = bt && bt.closest('.top-actions');
  if (!bt || !bar) return;
  const poe = (on) => { bar.classList.toggle('aberta', on); bt.setAttribute('aria-expanded', on ? 'true' : 'false'); bt.textContent = on ? '✕' : '⋯'; };
  bt.addEventListener('click', () => poe(!bar.classList.contains('aberta')));
  bar.addEventListener('click', (ev) => { const b = ev.target.closest('#undoTopBtn,.import-label,#histPontoBtn,.print4-action'); if (b && bar.classList.contains('aberta')) setTimeout(() => poe(false), 300); });
  document.addEventListener('click', (ev) => { if (bar.classList.contains('aberta') && !bar.contains(ev.target)) poe(false); });
})();

/* troca de operadora no mesmo PDV: "até 17:20" / "após 17:20" (aparece só na impressão) */
function swapNote(e) {
  if (e.station !== 'caixa' || foraSemana(e)) return '';
  const w = week(),
    g = w.employees
      .filter((o) => o.station === 'caixa' && o.pdv === e.pdv && w.shifts[o.shift] && !foraSemana(o))
      .sort((a, b) => mins(w.shifts[a.shift].end) - mins(w.shifts[b.shift].end) || a.id - b.id);
  if (g.length < 2 || new Set(g.map((o) => o.shift)).size < 2) return '';
  const i = g.indexOf(e),
    part = [];
  if (i > 0) part.push('após ' + w.shifts[g[i - 1].shift].end);
  return part.length ? ` <small class="swap-note">(${part.join(' · ')})</small>` : '';
}

/* ===== PDVs em funcionamento (aba Regras) ===== */
function activePdvs(w) {
  const all = Array.from({ length: w.pdvCount }, (_, i) => i + 1),
    sel = [];
  return sel.length ? all.filter((n) => sel.includes(n)) : all;
}
function pdvActivePanel() {
  return ''; /* removido: só os PDVs de domingo são escolhidos na aba Regras */
  if (!hasPdv()) return '';
  const w = week(),
    act = activePdvs(w),
    chips = Array.from({ length: w.pdvCount }, (_, k) => k + 1)
      .map(
        (p) =>
          `<label class="pdv-chip"><input type="checkbox" data-pdvactive value="${p}" ${act.includes(p) ? 'checked' : ''} /><span>${pdvN(p)}</span></label>`,
      )
      .join('');
  return `<div class="setting-block pdv-plan"><label>PDVs em funcionamento (Frente de Caixa)</label><p class="helper">Marque quais PDVs vão funcionar. Só eles recebem operadoras (hoje: ${act.length} de ${w.pdvCount}). Sem nenhum marcado, todos funcionam. Depois de mudar, clique em aplicar para redistribuir nas 4 semanas.</p><div class="pdv-chips">${chips}</div><button class="button outline full" id="applyPdvActive" type="button">Aplicar PDVs nas 4 semanas</button></div>`;
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.matches || !t.matches('[data-pdvactive]')) return;
  const sec = sector(),
    w = week(),
    cur = new Set(activePdvs(w)),
    v = +t.value;
  t.checked ? cur.add(v) : cur.delete(v);
  sec.pdvActive = cur.size === w.pdvCount ? [] : [...cur].sort((a, b) => a - b);
  render();
});

/* ===== PDVs de domingo (aba Regras): quais PDVs funcionam no domingo ===== */
function sundayCaixa() {
  return sundayWorkers()
    .filter((e) => e.station === 'caixa')
    .sort((a, b) => a.id - b.id);
}
function sundayPdvList() {
  const w = week(),
    act = activePdvs(w);
  return (sector().pdvSunday || []).filter((n) => act.includes(n)).sort((a, b) => a - b);
}
/* PDV de cada operadora no domingo: primeiro os PDVs marcados para o domingo, na ordem; sem marcação, o PDV da semana.
   No domingo todas trabalham juntas: quem divide PDV na semana (uma sai, a outra entra) não pode ficar no mesmo PDV,
   então a segunda vai para um PDV livre (de preferência um dos marcados que sobrou, depois o menor livre). */
function pdvsDomingo() {
  const cx = sundayCaixa(),
    list = sundayPdvList(),
    act = activePdvs(week()),
    m = new Map(),
    usados = new Set();
  cx.forEach((e, i) => {
    if (i < list.length) {
      m.set(e, list[i]);
      usados.add(list[i]);
    }
  });
  cx.forEach((e) => {
    if (m.has(e)) return;
    let p = act.includes(e.pdv) && !usados.has(e.pdv) ? e.pdv : 0;
    if (!p) p = list.find((k) => !usados.has(k)) || act.find((k) => !usados.has(k)) || e.pdv;
    m.set(e, p);
    usados.add(p);
  });
  return m;
}
function sundayStationText(e) {
  if (e.station !== 'caixa' || !hasPdv()) return stationText(e);
  const p = pdvsDomingo().get(e);
  return p ? 'Operadora Caixa · PDV ' + pdvN(p) : stationText(e);
}
function pdvSundayPanel() {
  if (!hasPdv()) return '';
  const w = week(),
    act = activePdvs(w),
    n = sundayCaixa().length,
    sel = sundayPdvList().slice(0, n);
  const chips = act
    .map(
      (p) =>
        `<label class="pdv-chip"><input type="checkbox" data-pdvsunday value="${p}" ${sel.includes(p) ? 'checked' : ''} ${!sel.includes(p) && sel.length >= n ? 'disabled' : ''} /><span>${pdvN(p)}</span></label>`,
    )
    .join('');
  return `<div class="pdv-dom"><div class="pdv-dom-head"><label>PDVs no domingo <small>${(() => {
    const sd = w.sunday || {};
    return sd.start ? 'entrada ' + sd.start + (sd.mode === 'dia' && sd.lunchStart ? ' · almoço ' + sd.lunchStart : '') + ' · saída ' + (sd.end || fechaDom()) : '';
  })()}</small></label><span class="pdv-dom-badge${n && sel.length === n ? ' ok' : ''}">${n} operadora${n === 1 ? '' : 's'} de caixa no domingo · ${sel.length} de ${n} PDV${n === 1 ? '' : 's'} marcado${sel.length === 1 ? '' : 's'}</span></div><div class="pdv-chips">${chips}</div><p class="helper">Marque quais PDVs abrem no domingo (até ${n}); cada operadora escalada assume um deles, na ordem da numeração. Sem marcar, cada uma usa o PDV da semana.</p>${sel.length ? '<button class="link-btn" id="clearPdvSunday" type="button">Limpar escolha (automático)</button>' : ''}</div>`;
}
document.addEventListener('change', (e) => {
  const t = e.target;
  if (!t.matches || !t.matches('[data-pdvsunday]')) return;
  const sec = sector(),
    cur = new Set(sundayPdvList()),
    v = +t.value,
    lim = sundayCaixa().length;
  if (t.checked && cur.size >= lim) {
    render();
    toast('No domingo há ' + lim + ' operadora(s) de caixa: só pode marcar ' + lim + ' PDV(s).');
    return;
  }
  t.checked ? cur.add(v) : cur.delete(v);
  sec.pdvSunday = [...cur].sort((a, b) => a - b);
  render();
});
document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest('#clearPdvSunday')) {
    sector().pdvSunday = [];
    render();
    toast('PDVs de domingo voltaram ao automático.');
  }
});

/* impressão adaptável: a letra e a altura das linhas crescem para ocupar a folha toda */
function printMetrics(n, area, maxRow, maxFont) {
  const row = Math.min(maxRow, area / Math.max(1, n)),
    font = Math.min(maxFont, Math.max(7, row * 1.15));
  return { row: +row.toFixed(2), font: +font.toFixed(2) };
}
window.addEventListener('beforeprint', () => {
  try {
    const wk = printMetrics(week().employees.length, 126, 11, 14),
      sd = printMetrics(sundayWorkers().length + 1, 150, 11, 14),
      r = document.documentElement.style;
    r.setProperty('--pf', wk.font + 'pt');
    r.setProperty('--pr', wk.row + 'mm');
    r.setProperty('--sf', sd.font + 'pt');
    r.setProperty('--sr', sd.row + 'mm');
  } catch (e) {}
});
window.addEventListener('afterprint', () => {
  ['--pf', '--pr', '--sf', '--sr'].forEach((k) => document.documentElement.style.removeProperty(k));
});

/* ===== mínimo de colaboradoras por domingo (aba Regras) ===== */
/* controle do mínimo no domingo de um posto (usado no cartão do posto, na aba Regras) */
function postoMinimo(k) {
  const sw = sundayWorkers(),
    mn = sundayPostMin(k),
    n = sw.filter((e) => e.station === k).length,
    tem = week().employees.filter((e) => e.station === k).length,
    pouco = mn > 0 && tem < 2 * mn;
  return `<div class="number-row"><button class="stepper" data-spm="${k}" data-d="-1" type="button" aria-label="Diminuir mínimo de ${escape(POST_NAMES[k])}">−</button><input type="number" min="0" max="50" data-spm-in="${k}" value="${mn}" aria-label="Mínimo de ${escape(POST_NAMES[k])} no domingo" /><button class="stepper" data-spm="${k}" data-d="1" type="button" aria-label="Aumentar mínimo de ${escape(POST_NAMES[k])}">+</button></div><small class="${n < mn ? 'post-warn' : 'posto-hoje'}">hoje ${n} no domingo</small>${pouco ? `<small class="post-warn" data-pouco="${k}">Equipe pequena: para alternar os domingos este posto precisa de ${2 * mn} pessoas (tem ${tem}). Aumente a equipe ou baixe o mínimo para ${Math.floor(tem / 2)}.</small>` : ''}`;
}
function sundayMinResumo() {
  const custom = !!(sector().sundayPostMin && Object.keys(sector().sundayPostMin).length);
  return `<p class="helper">Total mínimo no domingo: <b>${sundayMin()}</b> (este domingo tem ${sundayWorkers().length}). O painel de conformidade avisa quando um posto fica abaixo e a sugestão de domingos tenta cumprir cada posto.</p>${custom ? '<button class="link-btn" id="spmReset" type="button">Voltar ao padrão do setor</button>' : ''}`;
}
function sundayMinPanel() {
  return ''; /* agora faz parte do cartão de cada posto (renderRegras) */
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
    eb.innerHTML = `<label>Nome <input id="addEmpName" type="text" maxlength="60" placeholder="Nome da nova colaboradora" autocapitalize="words" value="${escape(keep)}" /></label>${opts}<button class="button outline" id="addEmpBtn" type="button">+ Adicionar colaboradora</button><small>Entra nas 4 semanas, com folgas, turno${hasPdv() ? ' e PDV' : ''} recalculados.</small>`;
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
/* Ganchos pós-desenho: tudo o que precisa rodar depois de cada render() entra em afterRender
   (barras de adicionar, painéis recolhidos, sincronização com a nuvem em sync.js etc.). */
var afterRender = [];
(function () {
  const desenha = render;
  render = function () {
    const v = desenha.apply(this, arguments);
    for (const gancho of afterRender) {
      try {
        gancho();
      } catch (e) {
        console.warn(e);
      }
    }
    return v;
  };
})();
afterRender.push(addBars);
try {
  render();
} catch (e) {}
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
function painelRecolhivel(secao, botao, chave) {
  if (!secao || !botao) return;
  const set = (c) => {
    secao.classList.toggle('collapsed', c);
    botao.textContent = c ? 'Expandir ▾' : 'Recolher ▴';
    botao.setAttribute('aria-expanded', String(!c));
    try {
      localStorage.setItem(chave, c ? '1' : '0');
    } catch (e) {}
  };
  let c = false;
  try {
    c = localStorage.getItem(chave) === '1';
  } catch (e) {}
  set(c);
  botao.addEventListener('click', () => set(!secao.classList.contains('collapsed')));
}
painelRecolhivel(document.querySelector('.settings'), document.getElementById('toggleSettings'), 'bom-dia-cfg-collapsed');
painelRecolhivel(document.querySelector('.operators'), document.getElementById('toggleOperators'), 'bom-dia-op-collapsed');
painelRecolhivel(
  document.getElementById('coverageBoard') && document.getElementById('coverageBoard').closest('.coverage-board'),
  document.getElementById('toggleBoard'),
  'bom-dia-board-collapsed',
);

/* análise de folgas: recolher / expandir (botão é redesenhado a cada render; clique delegado) */
(function () {
  const sec = () => document.getElementById('offAnalysis');
  const apply = (c) => {
    const s = sec();
    if (!s) return;
    s.classList.toggle('collapsed', c);
    const b = document.getElementById('toggleOff');
    if (b) {
      b.textContent = c ? 'Expandir ▾' : 'Recolher ▴';
      b.setAttribute('aria-expanded', String(!c));
    }
  };
  const get = () => {
    try {
      return localStorage.getItem('bom-dia-off-collapsed') === '1';
    } catch (e) {
      return false;
    }
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#toggleOff')) return;
    const c = !sec().classList.contains('collapsed');
    try {
      localStorage.setItem('bom-dia-off-collapsed', c ? '1' : '0');
    } catch (x) {}
    apply(c);
  });
  afterRender.push(() => apply(get()));
  try {
    apply(get());
  } catch (e) {}
})();

/* ===== Celular: modo "Resumo" (uma ficha curta por pessoa) ou "Editar" (ficha completa) ===== */
(function () {
  const barra = document.getElementById('mobView');
  if (!barra) return;
  const ler = () => {
    try {
      return localStorage.getItem('bom-dia-mob-view') || 'resumo';
    } catch (e) {
      return 'resumo';
    }
  };
  const aplica = (modo) => {
    document.body.classList.toggle('resumo-cel', modo === 'resumo');
    barra.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mv === modo));
  };
  barra.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mv]');
    if (!b) return;
    try {
      localStorage.setItem('bom-dia-mob-view', b.dataset.mv);
    } catch (x) {}
    aplica(b.dataset.mv);
  });
  aplica(ler());
})();

/* ===== Enviar a escala da semana por WhatsApp (texto) ===== */
function textoWhats() {
  const w = week(),
    linhas = ['*Escala · ' + SECTORS[state.selectedSector] + '*', 'Semana ' + (state.selectedWeek + 1) + ' · ' + range()];
  w.shifts.forEach((s, si) => {
    const grupo = w.employees.filter((e) => e.shift === si && !foraSemana(e));
    if (!grupo.length) return;
    linhas.push('', '*' + (s.posto ? (POST_NAMES[s.posto] || s.posto) + ' · ' : '') + s.name + '* · ' + s.start + ' às ' + s.end + ' (almoço ' + s.lunchStart + '–' + s.lunchEnd + ')');
    grupo.forEach((e) => {
      const posto = hasPosts() ? ' (' + stationText(e) + ')' : '';
      linhas.push('• ' + e.name + (e.fixo !== undefined ? ' 🔒' : '') + posto + ' — folgas: ' + offText(e));
    });
  });
  const fora = w.employees.filter((e) => foraSemana(e) && !saiuDaSemana(e)); /* build 275: quem saiu não aparece como férias */
  if (fora.length) {
    linhas.push('', '*Férias / atestado*');
    fora.forEach((e) => linhas.push('• ' + e.name + ' — ' + offText(e)));
  }
  if (w.employees.some((e) => e.fixo !== undefined || (e.folgaFixa && e.folgaFixa.length))) linhas.push('', '🔒 = turno ou folga fixos (não trocar sem falar com a gerência)');
  const dom = sundayWorkers();
  if (turnosDomingo() && dom.length) {
    linhas.push('', '*Domingo ' + short(date('domingo')).slice(0, 5) + '*');
    turnosDomingo().forEach((t, i) => {
      const g = dom.filter((e) => turnoDomDe(e.name) === i);
      if (g.length) linhas.push((t.nome || 'Turno') + ' · ' + t.ini + ' às ' + t.fim + (t.alm ? ' (almoço ' + t.alm + '–' + time(mins(t.alm) + ALM_FER) + ')' : '') + ': ' + g.map((e) => e.name).join(', '));
    });
  } else linhas.push('', '*Domingo ' + short(date('domingo')).slice(0, 5) + '*: ' + (dom.length ? dom.map((e) => e.name).join(', ') : 'ninguém escalado'));
  feriadosAbertosSemana().forEach((f) => {
    const ef = escFeriado(f.iso);
    if (!ef || !ef.ok) return;
    linhas.push('', '*Feriado · ' + f.h.name + ' ' + short(f.d).slice(0, 5) + '* (quem não está aqui não trabalha)');
    ef.turnos.forEach((t, i) => {
      const g = w.employees.filter((e) => ef.pessoas[e.name] === i);
      if (g.length) linhas.push((t.nome || 'Turno') + ' · ' + t.ini + ' às ' + t.fim + (t.alm ? ' (almoço ' + t.alm + '–' + time(mins(t.alm) + ALM_FER) + ')' : '') + ': ' + g.map((e) => e.name).join(', '));
    });
  });
  return linhas.join('\n');
}
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('#whatsButton')) return;
  /* mesmo bloqueio da impressão: com erro (ex.: mais de 6 dias seguidos) a escala não sai */
  if (issues().length) {
    renderWarning();
    document.getElementById('scheduleWarning').scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast('Erro: corrija os erros da semana antes de enviar a escala.');
    return;
  }
  let txt;
  try {
    txt = textoWhats();
  } catch (x) {
    toast('Não foi possível montar o texto da escala.');
    return;
  }
  const url = 'https://wa.me/?text=' + encodeURIComponent(txt);
  const j = window.open(url, '_blank', 'noopener');
  if (!j && navigator.clipboard)
    navigator.clipboard.writeText(txt).then(
      () => toast('O navegador bloqueou a abertura do WhatsApp. O texto da escala foi copiado: cole na conversa.', true),
      () => toast('O navegador bloqueou a abertura do WhatsApp.'),
    );
});

/* ===== Regras configuráveis (aba Regras): sábado, postos do setor e quem não folga junto ===== */
function renderRegras() {
  const el = document.getElementById('offRulesPanel');
  if (!el) return;
  const ativos = postKeys(),
    nso = noSameOff(),
    custom = (regras().custom || []).map((c) => c.k),
    todos = todosPostos(),
    dias = DAYS.filter((d) => d[0] !== 'domingo');
  const ocultos = regras().ocultos || [];
  const cards = todos
    .filter((k) => !ocultos.includes(k))
    .map((k) => {
      const on = ativos.includes(k),
        nome = escape(POST_NAMES[k] || k);
      return `<div class="posto-card ${on ? '' : 'off'}"><div class="posto-top"><h4 class="posto-nome">${nome}${custom.includes(k) ? ' <small>(criado por você)</small>' : ''}</h4><label class="posto-uso"><input type="checkbox" data-rule-post="${k}" ${on ? 'checked' : ''} aria-label="Posto ${nome} em uso" /> Em uso</label><button type="button" class="link-btn posto-excluir" data-rule-del="${k}" title="Excluir o posto ${nome}">Excluir</button></div>${
        on
          ? `<div class="posto-grid"><div class="posto-bloco"><span class="posto-rot">Mínimo no domingo</span>${postoMinimo(k)}</div><div class="posto-bloco"><span class="posto-rot">Folgas do posto</span><label class="posto-nso"><input type="checkbox" data-rule-nso="${k}" ${nso.includes(k) ? 'checked' : ''} aria-label="${nome} não folgam no mesmo dia" /> Não folgam no mesmo dia</label><label class="posto-nso"><input type="checkbox" data-rule-vazio="${k}" ${podeVazio(k) ? 'checked' : ''} aria-label="${nome} pode ficar sem ninguém no dia" /> Pode ficar sem ninguém no dia (folga junta)</label><span class="posto-rot sub">Evitar folga em</span><div class="rule-days">${dias
              .map((d) => `<label class="rule-day"><input type="checkbox" data-rule-avoid="${k}|${d[0]}" ${evitaDia(k, d[0]) ? 'checked' : ''} aria-label="${nome} evitar folga em ${d[0]}" />${d[1].replace('.', '')}</label>`)
              .join('')}</div></div></div>`
          : '<p class="helper">Posto fora de uso: some das listas até você reativar.</p>'
      }</div>`;
    })
    .join('');
  el.innerHTML = `<h3 class="regras-titulo">Postos de ${escape(SECTORS[state.selectedSector])}</h3>
    <div class="postos-grid">${cards}</div>
    <div class="rule-add"><input id="rulePostName" type="text" maxlength="30" placeholder="Novo posto (ex.: Balcão)" /><button type="button" class="button outline" id="rulePostAdd">Adicionar posto</button>${ocultos.length ? `<button type="button" class="link-btn" id="rulePostRestaura">Restaurar postos excluídos (${ocultos.map((k) => escape(POST_NAMES[k] || k)).join(', ')})</button>` : ''}</div>
    <div class="postos-semana"><p class="helper"><span class="escopo semana">só da Semana ${state.selectedWeek + 1}</span> <b>Mínimo no domingo</b>, <b>Pode ficar sem ninguém</b> e <b>Evitar folga em</b> valem só para esta semana. <b>Em uso</b> e <b>Não folgam no mesmo dia</b> valem para as 4 semanas.</p>${repPar('postos', 'Regras dos postos desta semana')}</div>
    <div class="regras-gerais"><p class="helper">O sábado vem marcado em cada posto; desmarque nos postos em que a folga de sábado pode ser usada. Soma-se ao “Movimento esperado por dia” da aba Gerar.</p>${ativos.length ? sundayMinResumo() : ''}</div>
    <p class="helper"><b>Evitar folga em</b> é uma preferência: se a equipe não permitir outra saída, o app ainda pode usar o dia. <b>Não folgam no mesmo dia</b> vale para o conjunto dos postos marcados (ex.: Fiscal e Recepção nunca folgam juntas), nas sugestões, na marcação manual e nos alertas. <b>Pode ficar sem ninguém no dia</b> libera o posto para todos folgarem juntos (ex.: Depósito, Vigia, Administrativo com folga fixa no mesmo dia): some o alerta de posto vazio e o Gerar/Sugerir folgas não separa mais essas folgas. Para a folga não mudar, use a folga fixa (cadeado) de cada pessoa. Desmarcar <b>Em uso</b> tira o posto das listas; quem estava nele passa para outro posto até você reativar.</p>`;
}
/* quadro "Dias seguidos de trabalho" (aba Regras, entre os postos e o horário de fechamento) */
function renderSeguidos() {
  const el = document.getElementById('seguidosPanel');
  if (!el) return;
  /* build 223/224: a escolha de dias seguidos é só do 5x2 — no setor em 6x1 o quadro some (lá o limite é 7 dias seguidos) */
  if (setorSo6x1()) {
    el.innerHTML = '';
    return;
  }
  const lim = escolhaSeguidos() === 6 ? 6 : 5,
    escolha = escolhaSeguidos(),
    nErros = compliance().filter((x) => /dias seguidos/.test(x.text)).length;
  el.innerHTML = `<label>Dias seguidos de trabalho</label><div class="seg-ops"><label class="seg-op"><input type="checkbox" data-max-seg="5" ${escolha === 5 ? 'checked' : ''} /> Até 5 dias (6º dia folga · padrão)</label><label class="seg-op"><input type="checkbox" data-max-seg="6" ${escolha === 6 ? 'checked' : ''} /> Até 6 dias (7º dia folga · mínimo da lei)</label></div>` +
    `<div class="seg-recalc"><button type="button" class="button secondary" data-recalc-seg>Recalcular as semanas</button><small>${nErros ? `<b>${nErros}</b> ${nErros === 1 ? 'pessoa passa' : 'pessoas passam'} de ${lim} dias seguidos em ${escape(SECTORS[state.selectedSector])}.` : `Nenhuma sequência acima de ${lim} dias em ${escape(SECTORS[state.selectedSector])}.`} Refaz as folgas das 4 semanas deste setor respeitando o limite. Dá para voltar com Desfazer.</small></div>` +
    `<p class="helper">Vale para as <b>semanas em 5x2</b> (cada semana conta pelo modelo dela): erros, Corrigir, Completar e ciclo novo. Semana em 6x1 tem limite de 7 dias seguidos (folga no domingo e, na semana seguinte, na segunda). A escala já montada não muda sozinha: use o botão acima se precisar.</p>`;
}
/* limite de dias seguidos de trabalho: 5 (padrão para todas as contas) ou 6 (mínimo da lei, só se a conta escolher).
   No setor em 6x1 o limite é sempre 6: com 1 folga por semana não dá para folgar a cada 5 dias. */
function escolhaSeguidos() {
  return state.settings && state.settings.maxSeguidos === 6 ? 6 : 5;
}
function setor6x1() {
  const s = sector();
  return !!(s && s.weeks && s.weeks.some((w) => w && w.model === '6x1'));
}
/* build 264: setor só com 6x1 (o quadro "Dias seguidos" some só nesse caso) */
function setorSo6x1() {
  const s = sector();
  return !!(s && s.weeks && s.weeks.length && s.weeks.every((w) => w && w.model === '6x1'));
}
/* build 224: no 6x1 o limite é 7 dias seguidos — folga no domingo, trabalha a semana, trabalha o domingo seguinte e folga na segunda
   (pedido da gerência em 04/12/2026; fica como alerta amarelo por causa da OJ 410 do TST). No 5x2 continua a escolha da Regras (5 ou 6). */
/* limite de uma sequência de dias (índices do ciclo): o maior entre as semanas que ela toca */
function limiteSequencia(ini, fim, nSem) {
  const a = Math.max(0, Math.min(nSem - 1, Math.floor(ini / 7))),
    b = Math.max(0, Math.min(nSem - 1, Math.floor(fim / 7)));
  let m = 0;
  for (let x = a; x <= b; x++) m = Math.max(m, maxSeguidos(x));
  return m || maxSeguidos();
}
/* build 264: o limite é da SEMANA, não do setor. Antes, bastava UMA semana em 6x1 para o setor inteiro passar a aceitar 7 dias
   seguidos e o quadro "Dias seguidos" sumir da aba Regras (por isso 6 dias seguidos no 5x2 não davam erro). */
function maxSeguidos(wi = state.selectedWeek) {
  const ws = (sector() || {}).weeks || [],
    w = ws[wi];
  if (w ? w.model === '6x1' : setorSo6x1()) return 7;
  return escolhaSeguidos() === 6 ? 6 : 5;
}
function regraDoSetor(s = state.selectedSector) {
  state.settings.rules = state.settings.rules || {};
  return (state.settings.rules[s] = state.settings.rules[s] || {});
}
document.addEventListener(
  'change',
  (e) => {
    const t = e.target;
    if (!t || !t.closest || !t.closest('#offRulesPanel')) return;
    if (t.dataset.spmIn) return; /* mínimo do domingo: tratado pelo ouvinte próprio */
    e.stopImmediatePropagation();
    if (t.id === 'ruleSat') state.settings.avoidSaturday = t.checked;
    else if (t.dataset.rulePost) {
      const r = regraDoSetor(),
        atual = new Set(postKeys());
      t.checked ? atual.add(t.dataset.rulePost) : atual.delete(t.dataset.rulePost);
      if (!atual.size) {
        toast('O setor precisa ter pelo menos um posto em uso.');
        render();
        return;
      }
      r.posts = todosPostos().filter((k) => atual.has(k));
    } else if (t.dataset.ruleAvoid) {
      const [k, dia] = t.dataset.ruleAvoid.split('|'),
        atual = new Set(diasEvitar(k)),
        rp = regrasPostoSemana();
      t.checked ? atual.add(dia) : atual.delete(dia);
      rp.avoidDays[k] = WD.filter((x) => atual.has(x));
    } else if (t.dataset.ruleNso) {
      const r = regraDoSetor(),
        atual = new Set(noSameOff());
      t.checked ? atual.add(t.dataset.ruleNso) : atual.delete(t.dataset.ruleNso);
      r.noSameOff = [...atual];
      if (t.checked && Array.isArray(r.podeVazio)) r.podeVazio = r.podeVazio.filter((x) => x !== t.dataset.ruleNso); /* as duas opções se excluem */
      if (t.checked) sector().weeks.forEach((w) => w.regrasPosto && Array.isArray(w.regrasPosto.podeVazio) && (w.regrasPosto.podeVazio = w.regrasPosto.podeVazio.filter((x) => x !== t.dataset.ruleNso)));
    } else if (t.dataset.ruleVazio) {
      const r = regraDoSetor(),
        k = t.dataset.ruleVazio,
        rp = regrasPostoSemana(),
        atual = new Set(rp.podeVazio);
      t.checked ? atual.add(k) : atual.delete(k);
      rp.podeVazio = [...atual];
      if (t.checked && noSameOff().includes(k)) r.noSameOff = noSameOff().filter((x) => x !== k);
    } else return;
    render();
  },
  true,
);
function adicionaPosto() {
  const inp = document.getElementById('rulePostName'),
    nome = String((inp && inp.value) || '')
      .trim()
      .replace(/\s+/g, ' ');
  if (!nome) {
    toast('Digite o nome do novo posto.');
    return;
  }
  const igual = todosPostos().find((k) => normTxt(POST_NAMES[k] || k) === normTxt(nome));
  if (igual) {
    const r0 = regraDoSetor();
    if ((r0.ocultos || []).includes(igual)) {
      r0.ocultos = r0.ocultos.filter((k) => k !== igual);
      r0.posts = [...postKeys(), igual];
      render();
      toast('Posto "' + (POST_NAMES[igual] || nome) + '" voltou para a lista.', true);
      return;
    }
    toast('Já existe um posto com esse nome neste setor.');
    return;
  }
  const r = regraDoSetor(),
    ativos = postKeys(),
    k = 'x_' + Date.now().toString(36);
  r.custom = [...(r.custom || []), { k, name: nome }];
  r.posts = [...ativos, k];
  POST_NAMES[k] = nome;
  render();
  toast('Posto "' + nome + '" criado. Escolha quem trabalha nele na tabela ou na ficha da colaboradora.', true);
}
/* excluir posto: quem está nele vai para o posto escolhido; posto criado some de vez, posto padrão fica escondido (dá para restaurar) */
async function excluiPosto(k) {
  const sel = state.selectedSector,
    nome = POST_NAMES[k] || k,
    r = regraDoSetor(),
    criado = (r.custom || []).some((c) => c.k === k),
    weeks = sector().weeks,
    ro = roster(),
    n0 = weeks[0].employees.length,
    quem = ro.slice(0, n0).map((x, i) => (x && x.station === k) || weeks.some((w) => w.employees[i] && w.employees[i].station === k)),
    nomes = ro.slice(0, n0).filter((_, i) => quem[i]).map((x) => formataNome(x.name)),
    outros = postKeys().filter((x) => x !== k);
  if (!outros.length && !nomes.length && todosPostos().filter((x) => x !== k && !(r.ocultos || []).includes(x)).length === 0) return toast('O setor precisa ter pelo menos um posto.');
  let destino = null;
  if (nomes.length) {
    const esc = await askEscolha(
      nomes.length + ' pessoa' + (nomes.length === 1 ? ' está' : 's estão') + ' no posto "' + nome + '" (' + nomes.slice(0, 6).join(', ') + (nomes.length > 6 ? '…' : '') + ').\n\nPara qual posto ' + (nomes.length === 1 ? 'ela vai' : 'elas vão') + '?',
      [...outros.map((x) => [x, POST_NAMES[x] || x]), ['__indef', 'Não definido (ajusto depois)']],
    );
    if (esc === null) return;
    destino = esc;
  } else if (!(await askConfirm('Excluir o posto "' + nome + '" de ' + SECTORS[sel] + '?' + (criado ? '' : '\n\nÉ um posto padrão do sistema: ele some da lista, e dá para trazer de volta em "Restaurar postos excluídos".')))) return;
  state.undo = { ...(state.undo || {}), [sel]: { at: new Date().toISOString(), weeks: clone(weeks), roster: clone(ro) } };
  if (destino === '__indef') destino = criaPosto(sel, 'Não definido');
  if (destino) {
    ro.forEach((x, i) => x && quem[i] && (x.station = destino));
    weeks.forEach((w) => w.employees.forEach((e, i) => quem[i] && e.station === k && (e.station = destino)));
  }
  const r2 = regraDoSetor();
  if (criado) r2.custom = (r2.custom || []).filter((c) => c.k !== k);
  else r2.ocultos = [...new Set([...(r2.ocultos || []), k])];
  r2.posts = postKeys().filter((x) => x !== k);
  if (destino && !r2.posts.includes(destino)) r2.posts.push(destino);
  if (r2.noSameOff) r2.noSameOff = r2.noSameOff.filter((x) => x !== k);
  if (r2.podeVazio) r2.podeVazio = r2.podeVazio.filter((x) => x !== k);
  if (r2.avoidDays) delete r2.avoidDays[k];
  const sec = sector();
  if (sec.sundayPostMin) delete sec.sundayPostMin[k];
  if (sec.postShifts) delete sec.postShifts[k];
  (sec.weeks || []).forEach((x) => x.postShifts && delete x.postShifts[k]);
  if (sec.posts) delete sec.posts[k];
  normalize();
  render();
  toast('Posto "' + nome + '" excluído' + (destino ? '; ' + nomes.length + ' pessoa(s) foram para ' + (POST_NAMES[destino] || destino) : '') + '. Dá para desfazer.', true);
}
document.addEventListener('click', (e) => {
  const del = e.target.closest && e.target.closest('[data-rule-del]');
  if (del) return void excluiPosto(del.dataset.ruleDel);
  if (e.target.closest && e.target.closest('#rulePostRestaura')) {
    const r = regraDoSetor(),
      volta = r.ocultos || [];
    r.ocultos = [];
    r.posts = [...postKeys(), ...volta.filter((k) => !postKeys().includes(k))];
    render();
    toast('Postos restaurados: ' + volta.map((k) => POST_NAMES[k] || k).join(', ') + '.', true);
    return;
  }
  if (e.target.closest && e.target.closest('#rulePostAdd')) adicionaPosto();
  if (e.target.closest && e.target.closest('#reordenarBtn')) {
    soltaOrdem();
    render();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'rulePostName') {
    e.preventDefault();
    adicionaPosto();
  }
});
afterRender.push(renderRegras);
afterRender.push(() => {
  if (!ppAberto) return;
  if (!porPosto() || !postKeys().includes(ppAberto)) return fechaPpModal();
  const ov = document.getElementById('ppModal'),
    foco = document.activeElement && ov && ov.contains(document.activeElement) ? [document.activeElement.dataset.shift, document.activeElement.dataset.field] : null;
  if (ov) ov.innerHTML = ppModalHtml(ppAberto);
  if (foco && foco[0] !== undefined) {
    const el = ov.querySelector(`[data-shift="${foco[0]}"][data-field="${foco[1]}"]`);
    if (el) el.focus();
  }
});
afterRender.push(renderSeguidos);
/* build 236/238: textos de ajuda longos em Regras ficam resumidos (2 linhas) com "Saiba mais".
   O botão só aparece quando há bastante texto escondido (mais de 3 linhas na largura atual);
   se o texto cabe em até 3 linhas, mostra inteiro e sem botão. Recalcula ao mudar o tamanho da tela. */
/* build 257: etiqueta ao lado do título de cada configuração dizendo se vale só para a semana aberta ou para as 4 semanas */
const ESCOPOS = [
  ['Quantidade de colaboradoras ativas', 'semana'],
  ['Modelo de escala', 'semana'],
  ['PDVs disponíveis', 'semana'],
  ['PDVs em funcionamento', 'semana'],
  ['Quantidade de turnos', 'semana'],
  ['Domingo com vários turnos', 'semana'],
  ['Domingos', 'todas'],
  ['Domingo', 'semana'],
  ['Modelo do rodízio', 'todas'],
  ['Rodízio de turnos dos postos', 'semana'],
  ['Usar números de PDV', 'todas'],
  ['PDVs de cada turno', 'semana'],
  ['Postos de', 'todas'],
  ['Dias seguidos de trabalho', 'setores'],
  ['Preferências do Gerar', 'todas'],
  ['Horário de funcionamento', 'todas'],
  ['Feriados e horários especiais', 'todas'],
];
function marcaEscopos() {
  const n = state.selectedWeek + 1,
    txt = { semana: 'só da Semana ' + n, todas: 'vale para as 4 semanas', setores: 'vale para todos os setores' },
    dica = {
      semana: 'Muda só a Semana ' + n + '. Para levar às outras semanas use os botões "Em todas as semanas" ou "Nesta e nas próximas".',
      todas: 'É uma regra do setor: vale igual para as 4 semanas.',
      setores: 'Regra geral da conta: vale para todos os setores.',
    };
  document.querySelectorAll('.config-tabs ~ * .setting-block > label:first-child, [data-panel] .setting-block > label:first-child, [data-panel] .pdv-plan > label:first-child').forEach((l) => {
    const t = (l.firstChild && l.firstChild.nodeType === 3 ? l.firstChild.textContent : l.textContent).trim();
    const hit = ESCOPOS.find(([pre]) => t.startsWith(pre));
    let tag = l.querySelector(':scope > .escopo');
    if (!hit) return tag && tag.remove();
    if (!tag) {
      tag = document.createElement('span');
      l.appendChild(tag);
    }
    const k = hit[1];
    if (tag.dataset.k !== k + n) {
      tag.className = 'escopo ' + k;
      tag.dataset.k = k + n;
      tag.textContent = txt[k];
      tag.title = dica[k];
    }
  });
}
{
  let ag = false;
  const roda = () => {
    if (ag) return;
    ag = true;
    requestAnimationFrame(() => {
      ag = false;
      marcaEscopos();
    });
  };
  document.querySelectorAll('[data-panel]').forEach((p) => typeof MutationObserver === 'function' && new MutationObserver(roda).observe(p, { childList: true, subtree: true }));
  afterRender.push(roda);
}
const ajudaAberta = new Set();
function resumeAjudas() {
  const painel = document.querySelector('[data-panel="rules"]');
  if (!painel || !painel.offsetParent) return; /* aba fechada: mede quando abrir */
  painel.querySelectorAll('p.helper').forEach((p) => {
    const txt = p.textContent.trim();
    if (txt.length < 130) return;
    const chave = txt.slice(0, 60);
    let bt = p.nextElementSibling && p.nextElementSibling.classList.contains('ajuda-mais') ? p.nextElementSibling : null;
    if (!bt) {
      bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'ajuda-mais';
      bt.addEventListener('click', () => {
        ajudaAberta.has(chave) ? ajudaAberta.delete(chave) : ajudaAberta.add(chave);
        resumeAjudas();
      });
      p.after(bt);
    }
    /* mede o texto inteiro */
    const tinha = p.classList.contains('ajuda-curta');
    if (tinha) p.classList.remove('ajuda-curta');
    const lh = parseFloat(getComputedStyle(p).lineHeight) || 16,
      linhas = Math.round(p.scrollHeight / lh),
      vale = linhas > 3,
      aberto = ajudaAberta.has(chave);
    if (vale && !aberto) p.classList.add('ajuda-curta');
    const rot = aberto ? 'Mostrar menos ▴' : 'Saiba mais ▾';
    if (bt.hidden !== !vale) bt.hidden = !vale;
    if (bt.textContent !== rot) bt.textContent = rot;
    bt.setAttribute('aria-expanded', aberto ? 'true' : 'false');
  });
}
{
  let agendado = false;
  const roda = () => { if (agendado) return; agendado = true; requestAnimationFrame(() => { agendado = false; resumeAjudas(); }); };
  const painelRegras = document.querySelector('[data-panel="rules"]');
  if (painelRegras && typeof MutationObserver === 'function') new MutationObserver(roda).observe(painelRegras, { childList: true, subtree: true });
  afterRender.push(roda);
  window.addEventListener('resize', roda);
  document.addEventListener('click', (e) => { if (e.target && e.target.closest && e.target.closest('[data-tab]')) roda(); });
}
/* "Recalcular as semanas": refaz as folgas das 4 semanas do setor aberto com o limite de dias seguidos atual (com Desfazer) */
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest && e.target.closest('[data-recalc-seg]');
  if (!b) return;
  const conta = () => compliance().filter((x) => /dias seguidos/.test(x.text)).length,
    antes = conta();
  if (!antes) return toast('Nada a recalcular: ninguém passa de ' + maxSeguidos() + ' dias seguidos em ' + SECTORS[state.selectedSector] + '.', true);
  confirmaAntes('Recalcular as folgas de quem passa de ' + maxSeguidos() + ' dias seguidos?\n\nAs folgas podem mudar.', () => recalcSeg(conta, antes));
});
function recalcSeg(conta, antes) {
  const sel = state.selectedSector,
    snap = { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) };
  corrigeTudo();
  state.undo = { ...(state.undo || {}), [sel]: snap };
  render();
  atualizaDesfazer();
  const depois = conta();
  toast(
    depois
      ? 'Recalculei as semanas: ' + (antes - depois) + ' de ' + antes + ' resolvidas. ' + depois + ' precisam de ajuste à mão (veja a caixinha de erros).'
      : 'Pronto: semanas recalculadas, ninguém passa de ' + maxSeguidos() + ' dias seguidos. Se não gostou, use Desfazer.',
    !depois,
  );
}
document.addEventListener(
  'change',
  (e) => {
    const t = e.target;
    if (!t || !t.dataset || !t.dataset.maxSeg) return;
    e.stopImmediatePropagation();
    /* as duas caixinhas funcionam como escolha única; desmarcar as duas volta para o padrão (5) */
    state.settings.maxSeguidos = t.checked ? +t.dataset.maxSeg : 5;
    render();
    toast('Dias seguidos: até ' + maxSeguidos() + ' (' + (maxSeguidos() === 5 ? 'o 6º dia é folga' : 'o 7º dia é folga') + '). Confira a caixinha de erros.', true);
  },
  true,
);
afterRender.push(() => {
  const n = document.querySelector('.dashboard .table-note');
  if (!n) return;
  let b = document.getElementById('ordemAviso');
  if (!ordemFixa) {
    if (b) b.remove();
    return;
  }
  if (!b) {
    b = document.createElement('p');
    b.id = 'ordemAviso';
    b.className = 'ordem-aviso';
    b.innerHTML = 'As linhas ficaram na mesma posição enquanto você edita. <button type="button" class="link-btn" id="reordenarBtn">Reordenar agora</button>';
    n.parentNode.insertBefore(b, n);
  }
});
try {
  render();
} catch (e) {}

/* Retorno em todo botão de ação: se a ação não mostrou nenhuma mensagem, mostra uma de confirmação (verde) */
(function () {
  const MSG = [
    ['[data-replicate="team"]', 'Equipe e modelo copiados para as outras semanas.'],
    ['[data-replicate="pdvs"]', 'Quantidade de PDVs copiada para as outras semanas.'],
    ['[data-replicate="all"]', 'Preenchimento completo copiado para as outras semanas.'],
    ['[data-replicate="shifts"][data-alvo="prox"]', 'Turnos levados para as próximas semanas (com o domingo: vários turnos ou horário único, igual a esta semana).'],
    ['[data-replicate="shifts"]', 'Turnos replicados nas outras semanas (com o domingo: vários turnos ou horário único, igual a esta semana).'],
    ['[data-replicate="postos"][data-alvo="prox"]', 'Regras dos postos (mínimo no domingo, pode ficar sem ninguém, evitar folga) levadas para as próximas semanas.'],
    ['[data-replicate="postos"]', 'Regras dos postos (mínimo no domingo, pode ficar sem ninguém, evitar folga) copiadas para as 4 semanas.'],
    ['[data-replicate="cfgEquipe"][data-alvo="prox"]', 'Quantidade, modelo e PDVs disponíveis levados para as próximas semanas.'],
    ['[data-replicate="cfgEquipe"]', 'Quantidade, modelo e PDVs disponíveis copiados para as 4 semanas.'],
    ['[data-suggest-off-all]', 'Folgas sugeridas nas 4 semanas.'],
    ['[data-suggest-off]', 'Folgas sugeridas para esta semana.'],
    ['[data-suggest-sundays]', 'Domingos alternados sugeridos nas 4 semanas.'],
    ['#applyPdvActive', 'PDVs em uso aplicados nas 4 semanas.'],
  ];
  let t0 = 0;
  document.addEventListener('click', () => (t0 = Date.now()), true); /* antes dos tratadores: se algum mostrar erro, não entra a confirmação verde */
  document.addEventListener('click', (e) => {
    const hit = MSG.find(([sel]) => e.target.closest && e.target.closest(sel));
    if (!hit) return;
    setTimeout(() => {
      if (toastEm < t0) toast(hit[1], true);
    }, 60);
  });
})();

/* ===== ajustes feitos direto na Análise de folgas e na Cobertura por hora ===== */
const errosAtuais = () => new Set(compliance().filter((x) => x.level === 'erro').map((x) => x.text));
function tentaVarias(opcoes, okMsg, semOpcaoMsg) {
  const antes = errosAtuais(),
    sec = sector(),
    snap = JSON.stringify(sec.weeks),
    ps = JSON.stringify(sec.postShifts || null),
    plano = null;
  let ultimo = '';
  const volta = () => {
    sec.weeks = JSON.parse(snap);
    const o = JSON.parse(ps);
    if (o) sec.postShifts = o;
    else delete sec.postShifts;
  };
  for (const op of opcoes.slice(0, 40)) {
    const r = op();
    if (r && r.erro) {
      ultimo = r.erro;
      volta();
      continue;
    }
    const novos = [...errosAtuais()].filter((t) => !antes.has(t));
    if (!novos.length) {
      render();
      toast(typeof okMsg === 'function' ? okMsg(r) : okMsg, true);
      return true;
    }
    ultimo = novos[0];
    volta();
  }
  render();
  toast('Erro: ' + (opcoes.length ? 'a mudança quebraria uma regra e não foi aplicada. ' + ultimo : semOpcaoMsg));
  return false;
}
/* mexe nas folgas da semana aberta: delta=+1 → mais uma pessoa do grupo trabalhando nesse dia; −1 → uma a menos */
function moveFolga(G, rotulo, dKey, delta, senao) {
  const w = week(),
    wi = state.selectedWeek,
    D = DAYS.find((d) => d[0] === dKey),
    dias = DAYS.filter((d) => d[0] !== 'domingo' && !diaFeriado(d[0], wi)),
    trab = (e, d) => worksOn(e, d[0], wi),
    cov = (d) => G.filter((e) => trab(e, d)).length,
    livre = (e, d) =>
      !noSameOff().includes(e.station) || !w.employees.some((o) => o !== e && noSameOff().includes(o.station) && !trab(o, d));
  if (!D || D[0] === 'domingo') return toast('Erro: o domingo se ajusta pela lista de quem trabalha no domingo, não por aqui.');
  if (closedDay(D[0], wi)) return toast('Erro: a loja está fechada nesse dia.');
  if (diaFeriado(D[0], wi)) return toast('Erro: ' + D[0] + ' é feriado com a loja fechada. Escolha outro dia.');
  const pares = [];
  if (delta > 0) {
    G.filter((e) => !trab(e, D) && e.offDays.includes(D[0]) && !travada(e, D[0])).forEach((e) =>
      dias.filter((y) => y !== D && trab(e, y) && cov(y) > 1 && livre(e, y)).forEach((y) => pares.push({ e, y, score: cov(y) - (evitaDia(e.station, y[0]) ? 100 : 0) })),
    );
    pares.sort((a, b) => b.score - a.score);
  } else {
    G.filter((e) => trab(e, D) && livre(e, D)).forEach((e) =>
      e.offDays.filter((x) => x !== D[0] && !travada(e, x)).forEach((x) => pares.push({ e, y: DAYS.find((d) => d[0] === x), score: cov(DAYS.find((d) => d[0] === x)) })),
    );
    pares.sort((a, b) => a.score - b.score);
    const so = G.filter((e) => trab(e, D)).length;
    if (so <= 1 && G.length > 1 && cov(D) <= 1) return toast('Erro: ' + rotulo + ' ficaria sem ninguém em ' + D[0] + '.');
  }
  /* build 258: sem folga para trazer, tenta trocar o turno de quem foi marcada em "Quem pode trocar de turno" */
  if (!pares.length && senao) return senao();
  if (!pares.length && delta > 0 && !G.some((e) => !trab(e, D)))
    return toast('Erro: todas (' + rotulo + ') já trabalham em ' + D[0] + ': não há folga nesse dia para trazer para cá.');
  if (!pares.length)
    return toast(
      delta > 0
        ? 'Erro: ninguém de folga em ' + D[0] + ' (' + rotulo + ') pode trocar de dia sem deixar o outro dia vazio ou repetir folga no mesmo posto.'
        : 'Erro: ninguém trabalhando em ' + D[0] + ' (' + rotulo + ') tem uma folga para trocar de dia.',
    );
  /* depois de desfazer uma tentativa, os objetos da semana são recriados: por isso cada tentativa busca a colaboradora de novo pelo número */
  const ops = pares.map((par) => () => {
    const idx = w.employees.indexOf(par.e),
      w2 = week(),
      e = w2.employees[idx];
    e.offDays = delta > 0 ? e.offDays.filter((x) => x !== D[0]).concat(par.y[0]) : e.offDays.filter((x) => x !== par.y[0]).concat(D[0]);
    e.offDays.sort((a, b) => DAYS.findIndex((d) => d[0] === a) - DAYS.findIndex((d) => d[0] === b));
    if (hasPdv()) assignPdvs(w2, wi, true);
    return { e, y: par.y };
  });
  tentaVarias(
    ops,
    (r) =>
      delta > 0
        ? 'Mais 1 em ' + D[0] + ' (' + rotulo + '): a folga de ' + r.e.name + ' passou de ' + D[0] + ' para ' + r.y[0] + '.'
        : 'Menos 1 em ' + D[0] + ' (' + rotulo + '): ' + r.e.name + ' folga em ' + D[0] + ' e passa a trabalhar em ' + r.y[0] + '.',
    'não encontrei troca possível.',
  );
}
/* ===== build 258: "Quem pode trocar de turno" (no Ajustar escala por aqui) =====
   O gerente marca as pessoas (ou um turno inteiro) que podem mudar de turno. No + da cobertura, se não houver folga para trazer,
   o app passa uma dessas pessoas para um turno que cobre o horário, só na semana aberta e sem quebrar regra (11h, restrição, 6h...).
   No + do rodízio por posto, o turno que cede gente é, de preferência, um turno com pessoas marcadas. */
function podeTrocarIds() {
  const l = sector().podeTrocar;
  return Array.isArray(l) ? l : [];
}
function trocaTurnoFaixa(dKey, ini, fim, post) {
  const w = week(),
    wi = state.selectedWeek,
    ids = podeTrocarIds(),
    a = mins(ini),
    b = mins(fim),
    cobre = (s) => s && mins(s.start) <= a && Math.min(mins(s.end), mins(fechaSem())) >= b && !(mins(s.lunchStart) < b && mins(s.lunchEnd) > a),
    alvo = w.shifts.map((s, q) => q).filter((q) => cobre(w.shifts[q])),
    noDia = (q) => w.employees.filter((e) => e.shift === q && worksOn(e, dKey, wi)).length;
  if (!alvo.length) return toast('Erro: nenhum turno cobre ' + ini + '–' + fim + ' inteiro (fora do almoço). Ajuste os turnos na aba Turnos.');
  const cand = w.employees
    .filter((e) => ids.includes(e.id) && (!post || e.station === post) && worksOn(e, dKey, wi) && !foraSemana(e, wi) && !alvo.includes(e.shift))
    .sort((x, y) => noDia(y.shift) - noDia(x.shift));
  if (!cand.length)
    return toast(
      'Erro: não há folga para trazer em ' + dKey + ' e nenhuma pessoa marcada em "Quem pode trocar de turno"' + (post ? ' (' + POST_NAMES[post] + ')' : '') + ' trabalha nesse dia em outro turno. Marque mais pessoas ou turnos.',
    );
  const ops = [];
  cand.forEach((c) =>
    alvo
      .filter((q) => !w.shifts[q].posto || w.shifts[q].posto === c.station)
      .forEach((q) =>
        ops.push(() => {
          const w2 = week(),
            e = w2.employees[w.employees.indexOf(c)],
            de = w2.shifts[e.shift].name;
          e.shift = q;
          if (hasPdv()) assignPdvs(w2, wi, true);
          return { e, de, para: w2.shifts[q].name };
        }),
      ),
  );
  return tentaVarias(ops, (r) => 'Mais 1 em ' + dKey + ' ' + ini + '–' + fim + ': ' + r.e.name + ' passou do ' + r.de + ' para o ' + r.para + ' nesta semana (Semana ' + (wi + 1) + '). Ela era marcada como "pode trocar de turno".', 'não encontrei troca possível.');
}
function podeTrocarPainel() {
  if (!modoAjuste) return '';
  const w = week(),
    ids = podeTrocarIds(),
    grupos = w.shifts
      .map((s, q) => ({ s, q, l: w.employees.filter((e) => e.shift === q && e.name && !foraSemana(e, state.selectedWeek)) }))
      .filter((g) => g.l.length);
  return `<details class="pt-box" ${ids.length ? '' : 'open'}><summary><b>Quem pode trocar de turno</b> <small>${ids.length ? ids.length + ' marcada' + (ids.length === 1 ? '' : 's') : 'ninguém marcado'}</small></summary><p class="helper">Marque quem pode mudar de turno (ou o turno inteiro). No <b>+</b> da cobertura, se não houver folga para trazer, o app passa uma dessas pessoas para um turno que cubra o horário, só nesta semana e sem quebrar regra. No <b>+</b> do rodízio por posto, o turno que cede gente é um turno com pessoas marcadas. Um "Gerar" refaz os turnos pelo rodízio.</p><div class="pt-grupos">${grupos
    .map(
      (g) =>
        `<div class="pt-grupo"><label class="pt-turno"><input type="checkbox" data-pt-turno="${g.q}" ${g.l.every((e) => ids.includes(e.id)) ? 'checked' : ''}/> <i class="shift-pill" style="background:${g.s.color}"></i><b>${escape((g.s.posto ? (POST_NAMES[g.s.posto] || g.s.posto) + ' · ' : '') + g.s.name)}</b> <small>${g.s.start}–${g.s.end}</small></label>${g.l
          .map((e) => `<label class="pt-pessoa"><input type="checkbox" data-pt-id="${e.id}" ${ids.includes(e.id) ? 'checked' : ''}/> ${escape(e.name)}${hasPosts() && POST_NAMES[e.station] ? ` <small>${escape(POST_NAMES[e.station])}</small>` : ''}</label>`)
          .join('')}</div>`,
    )
    .join('')}</div></details>`;
}
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (!t || !t.closest || !t.closest('.pt-box')) return;
  const sec = sector(),
    set = new Set(podeTrocarIds()),
    w = week();
  if (t.dataset.ptId) t.checked ? set.add(+t.dataset.ptId) : set.delete(+t.dataset.ptId);
  else if (t.dataset.ptTurno != null) w.employees.filter((e) => e.shift === +t.dataset.ptTurno).forEach((e) => (t.checked ? set.add(e.id) : set.delete(e.id)));
  else return;
  sec.podeTrocar = [...set].sort((a, b) => a - b);
  if (!sec.podeTrocar.length) delete sec.podeTrocar;
  save();
  renderBoard();
  const d = document.querySelector('.pt-box');
  if (d) d.open = true;
});
function moveTurno(k, i, delta) {
  /* o + e − mudam a REGRA do rodízio do posto (Rodízio por posto), não a contagem da semana: quem está de férias/atestado não entra na conta,
     e nas semanas com gente fora o app reparte a regra entre quem está trabalhando */
  const w = week(),
    wi0 = state.selectedWeek,
    regra = postShiftsCustom(k),
    cur = regra ? shiftCounts(k, w) : w.shifts.map((_, j) => w.employees.filter((e) => e.station === k && e.shift === j && !foraSemana(e, wi0)).length),
    lim = k === 'caixa' && hasPdv() ? activePdvs(w).length : 99,
    nome = (j) => w.shifts[j].name;
  let j;
  if (delta > 0) {
    if (cur[i] + 1 > lim)
      return toast('Erro: o ' + nome(i) + ' já tem ' + cur[i] + ' operadora' + (cur[i] === 1 ? '' : 's') + ' e só há ' + lim + ' PDV' + (lim === 1 ? '' : 's') + ' em uso: não cabe mais 1.');
    const doPosto = (x) => !w.shifts[x].posto || w.shifts[x].posto === k,
      ids = podeTrocarIds(),
      marc = (x) => w.employees.filter((e) => e.station === k && e.shift === x && ids.includes(e.id)).length,
      outros = cur.map((n, x) => [n, x]).filter(([n, x]) => x !== i && n > 0 && doPosto(x)).sort((a, b) => (marc(b[1]) > 0) - (marc(a[1]) > 0) || b[0] - a[0]);
    if (!outros.length) return toast('Erro: ' + (POST_NAMES[k] || k) + ' não tem ninguém em outro turno para passar para o ' + nome(i) + '.');
    j = outros[0][1];
  } else {
    if (cur[i] < 1) return toast('Erro: o ' + nome(i) + ' não tem ninguém de ' + (POST_NAMES[k] || k) + ' para tirar.');
    const dest = cur.map((n, x) => [n, x]).filter(([n, x]) => x !== i && n + 1 <= lim && (!w.shifts[x].posto || w.shifts[x].posto === k)).sort((a, b) => a[0] - b[0]);
    if (!dest.length) return toast('Erro: nenhum outro turno comporta mais 1 pessoa de ' + (POST_NAMES[k] || k) + ' (limite de ' + lim + ' por turno).');
    j = dest[0][1];
  }
  const novo = cur.slice();
  novo[i] += delta;
  novo[j] -= delta;
  tentaVarias(
    [
      () => {
        /* build 265: muda os números só desta semana e refaz o rodízio só nela */
        const s = sector(),
          wa = s.weeks[wi0];
        wa.postShifts = wa.postShifts || {};
        wa.postShifts[k] = w.shifts.some((x) => x.posto) ? w.shifts.map((x, q) => q).filter((q) => w.shifts[q].posto === k).map((q) => novo[q]) : novo;
        const antesW = clone(s.weeks);
        const r = applyPostPlan(true);
        if (r === false) return { erro: 'não foi possível refazer o rodízio.' };
        const nova = s.weeks[wi0];
        s.weeks = antesW;
        s.weeks[wi0] = nova;
        swapRestricted(nova);
        if (hasPdv()) assignPdvs(nova, wi0, true);
        return {};
      },
    ],
    delta > 0
      ? (POST_NAMES[k] || k) + ': +1 no ' + nome(i) + ' e −1 no ' + nome(j) + ' na Semana ' + (wi0 + 1) + '. As outras semanas não mudaram.'
      : (POST_NAMES[k] || k) + ': −1 no ' + nome(i) + ' e +1 no ' + nome(j) + ' na Semana ' + (wi0 + 1) + '. As outras semanas não mudaram.',
    'não encontrei troca possível.',
  );
}
document.addEventListener('click', (e) => {
  const t = e.target.closest && e.target.closest('[data-ajuste],[data-bpost],[data-bpasso],[data-oa]');
  if (!t) return;
  if (t.hasAttribute('data-bpasso')) {
    try { localStorage.setItem('bd_board_passo', t.dataset.bpasso); } catch (_) {}
    renderBoard();
    return;
  }
  if (t.hasAttribute('data-ajuste')) {
    modoAjuste = !modoAjuste;
    render();
    toast(modoAjuste ? 'Ajuste ligado: use + e − nas células das tabelas.' : 'Ajuste desligado.', true);
    return;
  }
  if (t.hasAttribute('data-bpost')) {
    boardPosto = t.dataset.bpost;
    render();
    return;
  }
  const dl = +t.dataset.dl,
    w = week();
  if (t.dataset.oa === 'turno') return moveTurno(t.dataset.post, +t.dataset.turno, dl);
  if (t.dataset.oa === 'dia' && /^(pt|t):/.test(t.dataset.g)) {
    /* rascunho: muda só a quantidade desejada (livre); a escala muda no Aplicar */
    const r = rascAtivo() || rascIniciar(),
      x = gruposFolga().find((q) => q.g === t.dataset.g);
    if (!x || !r.g[x.g]) return;
    const v = r.g[x.g].v;
    v[t.dataset.day] = Math.max(0, Math.min(x.mem.length, (v[t.dataset.day] || 0) + dl));
    render();
    return;
  }
  if (t.dataset.oa === 'dia') {
    /* nas células de folga, + = mais 1 folga = menos 1 pessoa trabalhando */
    const [tp, id, tn] = t.dataset.g.split(':');
    if (tp === 'pt')
      return moveFolga(w.employees.filter((x) => x.station === id && x.shift === +tn), (POST_NAMES[id] || id) + ' · ' + w.shifts[+tn].name, t.dataset.day, -dl);
    if (tp === 'p') return moveFolga(w.employees.filter((x) => x.station === id), POST_NAMES[id] || 'colaboradoras', t.dataset.day, -dl);
    return moveFolga(w.employees.filter((x) => x.shift === +id), w.shifts[+id].name, t.dataset.day, -dl);
  }
  if (t.dataset.oa === 'faixa') {
    const G = w.employees.filter((x) => (!t.dataset.post || x.station === t.dataset.post) && cobreFaixa(x, t.dataset.ini, t.dataset.fim)),
      troca = dl > 0 && podeTrocarIds().length ? () => trocaTurnoFaixa(t.dataset.day, t.dataset.ini, t.dataset.fim, t.dataset.post) : null;
    if (!G.length && troca) return troca();
    if (G.length) return moveFolga(G, (t.dataset.post ? POST_NAMES[t.dataset.post] + ' · ' : '') + t.dataset.ini + '–' + t.dataset.fim, t.dataset.day, dl, troca);
    if (!G.length) return toast('Erro: nenhuma colaboradora' + (t.dataset.post ? ' de ' + POST_NAMES[t.dataset.post] : '') + ' tem turno que cubra ' + t.dataset.ini + '–' + t.dataset.fim + '.');
    return moveFolga(G, (t.dataset.post ? POST_NAMES[t.dataset.post] + ' · ' : '') + t.dataset.ini + '–' + t.dataset.fim, t.dataset.day, dl);
  }
});

/* ===== migração: a semana passou a ir de domingo a sábado. Contas antigas (semana segunda a domingo) recomeçam a escala:
   mantém nomes, postos, turnos e restrições, e limpa domingos, folgas e ciclos guardados. A versão anterior continua no histórico de versões. ===== */
function migraSemanaDomingo() {
  state.settings = state.settings || {};
  if (state.settings.semanaDom) return false;
  state.settings.semanaDom = true;
  const antes = new Date((state.baseMonday || monday(new Date())) + 'T12:00:00');
  state.baseMonday = monday(antes); /* a segunda de antes passa a cair na semana que começa no domingo anterior */
  const sel = state.selectedSector;
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk];
    if (!sec || !sec.weeks) return;
    state.selectedSector = sk;
    delete sec.ciclos;
    delete sec.pdvSunday;
    sec.weeks.forEach((w) => {
      normalizeWeek(w);
      w.employees.forEach((e, i) => {
        e.sundayWork = false;
        e.offDays = offForEmp(w, e, i);
      });
    });
  });
  state.selectedSector = sel;
  state.selectedWeek = 0;
  state.notice = 'A semana agora vai de domingo a sábado. Os domingos e as folgas foram limpos: escolha quem trabalha no domingo da Semana 1 e use "Sugerir folgas" ou "Gerar".';
  return true;
}

/* só o administrador muda a data de início do ciclo; sem login (uso local/testes antigos) continua liberado */
function podeAlterarData() {
  return typeof window.souAdmin !== 'function' || !!window.souAdmin();
}
/* "Alterar a data": a janelinha fecha ao escolher a data ou ao clicar fora */
document.addEventListener('click', (ev) => {
  const d = document.querySelector('.ciclo-avancado[open]');
  if (d && !d.contains(ev.target)) d.open = false;
});
document.addEventListener('change', (ev) => {
  if (ev.target && ev.target.id === 'weekStart') {
    const d = ev.target.closest('.ciclo-avancado');
    if (d) d.open = false;
  }
});
