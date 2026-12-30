/* turnos.js — turnos: por posto, rodízio, retorno e quem pode trocar de turno
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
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
  /* build 351: menos PDVs trocava o PDV de quem estava no último, também na semana travada */
  if (week().travada) {
    alertaTravada([state.selectedWeek + 1], 'mudar a quantidade de PDVs');
    return render();
  }
  week().pdvCount = Math.min(30, Math.max(1, +n || 1));
  render();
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
  if (porPosto()) return toast('Com "Turnos por posto" ligado, o rodízio é feito por posto: use os botões do quadro "Rodízio de turnos dos postos".', 'aviso');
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
    if (x.tipo === 'saiu' || x.tipo === 'entra') continue; /* build 319: entrar/sair da escala não é férias */
    const v = new Date(new Date(x.ate + 'T12:00:00').getTime() + 864e5);
    if (ymd(v) >= de && ymd(v) <= ate) return { chave: e.name + '|' + x.ate, ate: x.ate, tipo: x.tipo || 'férias', dia: v, umDia: x.de === x.ate, mesmaSemana: x.de >= de };
  }
  return null;
}
/* turno escolhido para a volta (pergunta do pop-up); sem resposta, o padrão é o 2º turno */
const turnoDaVolta = (w, e, wi) => {
  const r = retornoDaSemana(w, e, wi),
    t = r && sector().retornoTurno && sector().retornoTurno[r.chave];
  return typeof t === 'number' && t < w.shifts.length ? t : r && r.mesmaSemana ? e.shift : 1; /* build 349: faltou e voltou na mesma semana: fica no turno dela */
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
  const out = [],
    rs = (state.roster && state.roster[state.selectedSector]) || [];
  /* build 319: não pergunta de quem saiu da escala, de ausência de um dia só nem de semana travada (nada muda nela) */
  const saiuDeVez = (i) => ((rs[i] && rs[i].aus) || []).some((x) => x.tipo === 'saiu' && x.ate >= '9999');
  sec.weeks.forEach((w, wi) =>
    !w.travada && !w.realizada && w.employees.forEach((e, i) => {
      const r = retornoDaSemana(w, e, wi);
      if (r && (r.umDia || r.mesmaSemana || saiuDeVez(i))) return;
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
        tipo = /atest/i.test(r.tipo) ? 'atestado' : /afast|outro/i.test(r.tipo) ? 'afastamento' : /falta/i.test(r.tipo) ? 'falta' : 'férias',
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
      if (!(ext && ext.quieto)) toast(m);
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
    /* build 345: posto sem ninguém na semana não ocupa um quadro inteiro; os quadros ficam numa linha que abre ao tocar */
    semGente = keys.filter((k) => !w.employees.some((e) => e.station === k && !saiuDaSemana(e))),
    quadros = (ks) => ks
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
      .join(''),
    cards = quadros(keys.filter((k) => !semGente.includes(k)));
  return `<div class="setting-block rotation-block post-plan"><label>Rodízio de turnos dos postos</label><p class="helper">O posto de cada colaboradora é o da ficha e não muda; no posto Operadora Caixa, o PDV é escolhido no painel "PDVs de cada turno" (aba Regras). Em cada turno, informe quantas colaboradoras de cada posto trabalham nele; elas passam para outro turno ${{ quinzenal: 'a cada 2 semanas', mensal: 'a cada ciclo (as 4 semanas ficam iguais; a troca acontece ao avançar o ciclo)' }[sector().rodizio] || 'a cada semana'}. Sem alteração, o sistema divide automaticamente entre cedo e tarde.</p>
  <div class="pp-grid">${cards}</div>${semGente.length ? `<details class="pp-sem"><summary>Sem ninguém nesta semana: <b>${semGente.map((k) => escape(POST_NAMES[k])).join(', ')}</b></summary><div class="pp-grid">${quadros(semGente)}</div></details>` : ''}
  <p class="helper">Dica: a soma de cada quadro deve ser igual ao número de colaboradoras daquele posto nesta semana. Quem tem restrição de horário fica nos turnos cedo.</p>
  <div class="pp-acoes"><span class="rep-rot">Aplicar o rodízio da Semana ${state.selectedWeek + 1}:</span><button class="button outline" id="applyPostsSemana" type="button">Só nesta semana</button><button class="button outline" id="applyPostsProx" type="button" ${state.selectedWeek >= sector().weeks.length - 1 ? 'disabled' : ''}>↪ Nesta e nas próximas</button><button class="button secondary" id="applyPosts" type="button">⇉ Em todas as semanas</button><button class="button link" id="clearPosts" type="button">Limpar escolha (automático)</button></div>
  <p class="helper">Os números acima valem só para a Semana ${state.selectedWeek + 1}. "Nesta e nas próximas" e "Em todas as semanas" levam esses números junto. Muda o turno de quem está em algum posto; as demais não são alteradas.</p></div>`;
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
/* build 310: o quadro abre/fecha só quando o gerente clica; começa recolhido e não abre sozinho depois de mudar folga ou cobertura */
let ptAberto = false;
document.addEventListener('toggle', (ev) => { if (ev.target && ev.target.classList && ev.target.classList.contains('pt-box')) ptAberto = ev.target.open; }, true);
function podeTrocarPainel() {
  if (!modoAjuste) return '';
  const w = week(),
    ids = podeTrocarIds(),
    grupos = w.shifts
      .map((s, q) => ({ s, q, l: w.employees.filter((e) => e.shift === q && e.name && !foraSemana(e, state.selectedWeek)) }))
      .filter((g) => g.l.length);
  return `<details class="pt-box" ${ptAberto ? 'open' : ''}><summary><b>Quem pode trocar de turno</b> <small>${ids.length ? ids.length + ' marcada' + (ids.length === 1 ? '' : 's') : 'ninguém marcado'}</small></summary><p class="helper">Marque quem pode mudar de turno (ou o turno inteiro). No <b>+</b> da cobertura, se não houver folga para trazer, o app passa uma dessas pessoas para um turno que cubra o horário, só nesta semana e sem quebrar regra. No <b>+</b> do rodízio por posto, o turno que cede gente é um turno com pessoas marcadas. Um "Gerar" refaz os turnos pelo rodízio.</p><div class="pt-grupos">${grupos
    .map(
      (g) =>
        `<div class="pt-grupo"><label class="pt-turno"><input type="checkbox" data-pt-turno="${g.q}" ${g.l.every((e) => ids.includes(e.id)) ? 'checked' : ''}/> <i class="shift-pill" style="background:${g.s.color}"></i><b>${escape((g.s.posto ? (POST_NAMES[g.s.posto] || g.s.posto) + ' · ' : '') + g.s.name)}</b> <small>${g.s.start}–${g.s.end}</small></label>${g.l
          .map((e) => `<label class="pt-pessoa"><input type="checkbox" data-pt-id="${e.id}" ${ids.includes(e.id) ? 'checked' : ''}/> <span>${escape(e.name)}${marcaFerias(e)}</span>${hasPosts() && POST_NAMES[e.station] ? ` <small>${escape(POST_NAMES[e.station])}</small>` : ''}</label>`)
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
  ptAberto = true;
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
    /* build 310: + e − só anotam no rascunho da cobertura; a escala muda no "Aplicar alterações" */
    const troca = dl > 0 && podeTrocarIds().length ? () => trocaTurnoFaixa(t.dataset.day, t.dataset.ini, t.dataset.fim, t.dataset.post) : null;
    return cobRascClique(t.dataset.day, t.dataset.ini, t.dataset.fim, t.dataset.post, dl, troca);
  }
});
