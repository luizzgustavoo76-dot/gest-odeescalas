/* gerar.js — gerar a escala automaticamente e consertos automáticos
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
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
  marcaMudanca();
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
      (er ? (auto ? (er === 1 ? 'Sobrou 1 erro' : 'Sobraram ' + er + ' erros') + ' para corrigir à mão: toque em "erros" no topo.' : er + ' para corrigir na caixinha de erros.') : 'Sem erros nas 4 semanas.'),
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
  </div><div class="gen-col">${ciclosPanel()}<p class="helper">As opções desta aba (o que o Gerar faz e o movimento por dia) valem para todos os ciclos: o ciclo novo já usa as mesmas do anterior.</p></div>`;
}
