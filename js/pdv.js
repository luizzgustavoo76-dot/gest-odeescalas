/* pdv.js — PDVs (plano, domingo, em funcionamento)
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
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
/* antes de mudar os PDVs de domingo do setor, cada semana travada guarda os que valiam para ela */
function guardaPdvDomingoTravadas() {
  const sec = sector();
  [...sec.weeks, ...(sec.ciclos || []).flatMap((c) => c.semanas || [])].forEach((w) => {
    if (w && w.travada && !w.travada.pdvSunday) w.travada.pdvSunday = [...(sec.pdvSunday || [])];
  });
}
function sundayPdvList() {
  const w = week(),
    act = activePdvs(w);
  /* build 337: semana travada fica com os PDVs de domingo que tinha (guardados no cadeado quando a escolha muda) */
  return ((w.travada && w.travada.pdvSunday) || sector().pdvSunday || []).filter((n) => act.includes(n)).sort((a, b) => a - b);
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
  if (week().travada) {
    render();
    return alertaTravada([state.selectedWeek + 1], 'mudar os PDVs de domingo');
  }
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
  guardaPdvDomingoTravadas();
  sec.pdvSunday = [...cur].sort((a, b) => a - b);
  render();
});
document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest('#clearPdvSunday')) {
    if (week().travada) return alertaTravada([state.selectedWeek + 1], 'mudar os PDVs de domingo');
    guardaPdvDomingoTravadas();
    sector().pdvSunday = [];
    render();
    toast('PDVs de domingo voltaram ao automático.');
  }
});
