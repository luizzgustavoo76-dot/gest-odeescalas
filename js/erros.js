/* erros.js — erros e conformidade CLT/EC 141/CCT, botão Corrigir
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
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
  /* build 264/297: o limite é o da aba Regras (5 ou 6 dias seguidos) */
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
  const n = Math.max(...sector().weeks.map((w) => w.employees.length)); /* build 337: inclui quem entrou depois da Semana 1 */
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
  return naTela('erros|' + state.selectedSector, errosPorSemana0).map((l) => l.slice());
}
function errosPorSemana0() {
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
    pb = document.querySelector('.imp-menu-w');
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
document.addEventListener('click', (ev) => {
  if (!ev.target.closest || !ev.target.closest('[data-clt-ver]')) return;
  ev.stopImmediatePropagation();
  errPainelAberto = true;
  renderErrChip();
});
function issuesTotal() {
  return errosUnicos(errosPorSemana()).reduce((t, l) => t + l.length, 0);
}
document.addEventListener('keydown', (ev) => {
  if (ev.key !== 'Escape' || !errPainelAberto || document.querySelector('.ask-overlay')) return;
  errPainelAberto = false;
  renderErrChip();
});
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
function compliance() {
  return naTela('clt|' + state.selectedSector + '|' + state.selectedWeek, compliance0).slice();
}
function compliance0() {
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
  /* build 337: quem entrou depois da Semana 1 também é conferida (antes ficava fora dos dias seguidos e dos domingos) */
  const n = Math.max(...weeks.map((w) => w.employees.length));
  for (let i = 0; i < n; i++) {
    const emps = weeks.map((w) => w.employees[i]),
      name = emps.find(Boolean).name,
      flags = emps.map((e, wi) => !!e && !!e.sundayWork && !ausente(e, 'domingo', wi));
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
    emps.forEach((e, wi) => DAYS.forEach((d) => seq.push(!!e && worksOn(e, d[0], wi))));
    seq.forEach((v, di) => {
      if (v) {
        if (!run) startDay = di;
        run++;
      }
      /* limite das semanas por onde a sequência passa (a maior) */
      const limFim = limiteSequencia(startDay, v ? di : di - 1, emps.length);
      /* build 354: sequência que acabou no ciclo anterior (folga já no 1º dia) não é erro deste ciclo: saía "semanas NaN" */
      if ((!v || di === seq.length - 1) && run > limFim && (v ? di : di - 1) >= 0) {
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
              : 'no máximo 6 dias seguidos: o descanso de 24h deve ocorrer ao menos a cada 6 dias (art. 67 da CLT).'),
          ws,
          'sequencia:' + i,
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
    days = 5,
    list = compliance(),
    outrosErros = Math.max(0, issuesTotal() - list.filter((x) => x.level === 'erro').length),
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
  const abertos = [...document.querySelectorAll('#compliancePanel .findings details[open], #pontosAtencao details[open]')].map((d) => d.dataset.nivel),
    dobra = (nivel, rot, html) => (html ? `<details class="erros-dobra ${nivel}" data-nivel="${nivel}"${abertos.includes(nivel) ? ' open' : ''}><summary>${rot}</summary>${html}</details>` : ''),
    conta = (n, um, varios) => n + ' ' + (n === 1 ? um : varios),
    cartoes = (l) =>
      l
        .map(
          (x) =>
            `<article class="finding ${x.level === 'atenção' ? 'atencao' : x.level}"><span class="finding-level">${label[x.level]}</span><p>${escape(x.text)}</p>${fixBtn(x.fix && { k: x.fix, wi: x.weeks[0] }, x.text)}</article>`,
        )
        .join('');
  const deNivel = (n) => sorted.filter((x) => x.level === n);
  /* os pontos de atenção ficam entre a Configuração da semana e a Prévia; aqui embaixo seguem os erros de lei e as informações */
  const atencao = deNivel('atenção'),
    pa = document.getElementById('pontosAtencao');
  pa.hidden = !atencao.length;
  pa.innerHTML = dobra('atencao', conta(atencao.length, 'ponto de atenção', 'pontos de atenção') + ' nas 4 semanas', atencao.length ? `<div class="pa-lista">${cartoes(atencao)}</div>` : '');
  const items = sorted.length > atencao.length
    ? dobra('erro', conta(errors, 'erro de lei', 'erros de lei'), cartoes(deNivel('erro'))) +
      dobra('info', conta(deNivel('info').length, 'informação', 'informações') + ' sobre feriados e CCT', cartoes(deNivel('info')))
    : `<p class="empty-alert">${atencao.length ? 'Nenhum erro de lei. Os pontos de atenção estão em cima da prévia da escala.' : 'Nenhuma pendência encontrada nas quatro semanas deste setor.'}</p>`;
  document.getElementById('compliancePanel').innerHTML =
    `<div class="section-heading"><div><p class="eyebrow">CONFORMIDADE TRABALHISTA</p><h2>CLT, EC 141/2026 e ${cctIvai() ? 'CCT de Ivaiporã e Região (São Pedro do Ivaí)' : cctCia() ? 'CCT de Cianorte e Região (Terra Boa)' : 'CCT de Campo Mourão'}</h2><p>${phase}</p></div><span class="tag ${errors ? 'tag-error' : 'tag-ok'}">${errors ? errors + ' erro' + (errors === 1 ? '' : 's') + ' de lei' : 'Sem erros de lei'}</span></div>
  <div class="legal-cards"><div><strong>${hm(dur * days)}</strong><span>Jornada semanal do modelo ${w.model} (limite ${limit}h)</span></div><div><strong>${hm(dur)}</strong><span>Jornada diária${dur > 480 ? ' — acima de 8h, exige compensação em norma coletiva (art. 59 da CLT)' : ''}</span></div><div><strong>${neededOff()}</strong><span>Dia${neededOff() === 1 ? '' : 's'} de folga por semana neste modelo</span></div><div><strong>${hm(dur + EXTRA_MAX)}</strong><span>Jornada máxima por dia com até 1h30 de hora extra (limite legal: 10h)</span></div></div>
  ${state.notice ? `<p class="notice-line">${escape(state.notice)}</p>` : ''}
  ${outrosErros ? `<p class="clt-outros">⚠ A escala ainda tem <b>${outrosErros} erro${outrosErros === 1 ? '' : 's'} de montagem</b> nas 4 semanas (folgas, domingos, PDVs), que não são de lei. <button type="button" class="link-btn" data-clt-ver="1">Ver os erros</button></p>` : ''}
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
