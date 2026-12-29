/* ciclo.js — ciclo de 4 semanas, backup, cadeado da semana e data da escala
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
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
const cicloTxt = (ini) => brData(ini) + ' a ' + brData(addDias(ini, 27));
function ciclosPanel() {
  const cs = sector().ciclos || [];
  return `<div class="setting-block ciclos-block"><label>Ciclo de 4 semanas</label><p class="helper">Ciclo atual: <b>${cicloTxt(state.baseMonday)}</b>. Ao chegar na Semana 4, avance para o próximo ciclo: equipe, turnos, postos e rodízio continuam, os domingos seguem a sequência (quem trabalhou no último domingo folga no primeiro do novo ciclo) e o ciclo atual fica guardado. Vale para todos os setores.</p>
  <button class="button secondary full" id="cicloAvancar" type="button">Avançar para o próximo ciclo (${cicloTxt(addDias(state.baseMonday, 28))})</button>
  ${cs.length ? `<p class="helper"><b>Ciclos anteriores</b> (${SECTORS[state.selectedSector]})</p><ul class="ciclos-lista">${cs.map((c) => `<li><span>${cicloTxt(c.inicio)}</span><button type="button" class="button outline" data-ciclo="${c.inicio}">Voltar a este ciclo</button></li>`).join('')}</ul>` : '<p class="helper">Nenhum ciclo anterior guardado ainda.</p>'}${alterarDataBox()}</div>`;
}
function avancaDomingos(velhas, novas, reais = velhas) {
  /* build 350: quem já saiu da escala, ou está de férias/atestado nesse domingo, não ocupa a vez (o domingo ficava com gente a menos).
     Vai pela data do ciclo novo: aqui o app ainda está com a data do ciclo que termina. */
  const fora = (i, wi) => {
    const d = addDias(state.baseMonday, 28 + 7 * wi);
    return ((roster()[i] || {}).aus || []).some((x) => x.de <= d && d <= x.ate);
  };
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
        .filter((i) => !works(ant, i) && !fora(i, wi) && !semDomingo(w.employees[i]) && !semDomingo((roster()[i] || {})))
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
  if (window.soVer() && !(sector().ciclos || []).some((c) => c.inicio === addDias(state.baseMonday, 28))) return toast('Esta loja ainda não montou o próximo ciclo.', 'aviso');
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
    toast('Não existe ciclo anterior a ' + cicloTxt(state.baseMonday) + ' guardado.' + (podeAlterarData() ? ' Para mudar a data de início do ciclo, use "Alterar a data" na aba Gerar.' : ' Se a data de início precisar mudar, fale com o administrador.'));
    return;
  }
  if (window.afdRealizado) window.afdRealizado.troca(alvo);
  else state.baseMonday = alvo;
  state.undo = {};
  state.selectedWeek = 0;
  render();
}
/* turnos das semanas abertas do setor girando a partir da última semana do ciclo anterior (âncora), conforme o modelo do rodízio.
   Usado ao avançar o ciclo e no botão "Continuar os turnos do ciclo anterior". Devolve false se não deu para aplicar. */
function giraDoCiclo(ancora, quieto = false) {
  const sec = sector(),
    comPostos = hasPosts() && (state.gen || {}).posts !== false && postKeys().some((k) => postShiftsCustom(k) || postCfg()[k].cedo + postCfg()[k].tarde > 0);
  if (comPostos) return applyPostPlan(true, { semana: ancora, quieto }) !== false;
  const per = RODIZIO[sec.rodizio] || 1;
  sec.weeks.forEach((w, wi) => {
    if (w.realizada || w.travada) return;
    const passo = Math.floor((wi + 4) / per) - Math.floor(3 / per),
      S = w.shifts.length;
    w.employees.forEach((e, i) => {
      const a = ancora && ancora.employees[i];
      if (!a || !ancora.shifts[a.shift] || e.fixo !== undefined) return;
      if (w.shifts.some((x) => x.posto)) {
        /* build 226: turnos por posto — gira só entre os turnos do posto da pessoa */
        const g = w.shifts.map((x, q) => q).filter((q) => w.shifts[q].posto === e.station),
          ga = ancora.shifts.map((x, q) => q).filter((q) => ancora.shifts[q].posto === e.station),
          r = Math.max(0, ga.indexOf(a.shift));
        if (g.length > 1) e.shift = g[(r + passo) % g.length];
      } else if (S > 1) e.shift = (a.shift + passo) % S;
    });
  });
  return true;
}
/* ===== build 324: "Continuar os turnos do ciclo anterior" (aba Turnos, só na Semana 1) =====
   O ciclo novo copia a última semana do anterior só quando é criado; o que muda depois no ciclo antigo não chega nele.
   Este botão traz os horários dos turnos da última semana do ciclo anterior e continua o rodízio dela nas 4 semanas do setor aberto.
   Não mexe em folgas nem domingos de quem já está no ciclo. Semana ou cadastro travado, do ponto ou que já passou fica como está. */
function cicloAnteriorGuardado() {
  const sec = sector(),
    ini = addDias(state.baseMonday, -28),
    c = (sec.ciclos || []).find((x) => x.inicio === ini),
    ws = (c && c.semanas) || (sec.planos && sec.planos[ini]);
  return ws && ws.length ? { inicio: ini, ultima: ws[ws.length - 1] } : null;
}
const semanaFechada = (w, wi) => !!(w.travada || w.realizada || cadTravado(w) || iso(date('sábado', wi)) < iso(new Date()));
/* última semana do ciclo anterior no formato de hoje: mesma ordem de pessoas do cadastro e turnos gerais ou por posto, como o setor usa agora */
function ultimaSemanaAlinhada(ultima) {
  const src = clone(ultima),
    r = roster(),
    pp = hasPosts() && !!sector().turnoPorPosto;
  normalizeWeek(src);
  converteSemanaPosto(src, pp);
  sortShifts(src);
  const nomes = src.employees.map((e) => e.name),
    cad = r.map((x) => x.name),
    total = Math.max(src.employees.length, ...sector().weeks.map((w) => w.employees.length)),
    lista = [];
  for (let i = 0; i < total; i++) {
    /* acha pelo nome; se só o nome mudou no cadastro, vale a mesma posição */
    let k = nomes[i] === cad[i] ? i : nomes.indexOf(cad[i]);
    if (k < 0 && i < nomes.length && !cad.includes(nomes[i])) k = i;
    const e = k >= 0 ? src.employees[k] : null;
    lista.push(e ? { ...clone(e), id: i + 1, name: cad[i], station: hasPosts() ? stationOk(r[i].station, i + 1) : e.station } : null);
  }
  src.employees = lista.filter(Boolean);
  if (pp) postoDoTurnoOk(src);
  let n = 0;
  /* quem não estava na última semana entra no fim da fila do rodízio (turno 99 = não tinha) */
  src.employees = lista.map((e, i) => (e ? src.employees[n++] : { id: i + 1, name: cad[i], station: r[i].station, shift: 99, offDays: [], ausente: true }));
  src.activeCount = src.employees.length;
  return src;
}
/* calcula sem gravar: devolve as 4 semanas novas, quem falta neste ciclo e quais semanas não mudam (ou null se não deu).
   incluir = põe junto quem estava na última semana do ciclo anterior e falta aqui (só se o gerente marcar na janela) */
function calculaContinuacao(incluir = false, quieto = false) {
  const ant = cicloAnteriorGuardado();
  if (!ant) return null;
  const sec = sector(),
    originais = sec.weeks,
    antes = clone(sec.weeks),
    anc = ultimaSemanaAlinhada(ant.ultima),
    fechadas = sec.weeks.map((w, wi) => semanaFechada(w, wi)),
    entraram = new Set(),
    /* quem falta: não oferece quem saiu da escala nem quem já aparece aqui com o mesmo nome */
    chaveNome = (n) => String(n || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase(),
    aqui = new Set(antes.flatMap((w) => w.employees.map((e) => chaveNome(e.name)))),
    saiu = (i) => ((roster()[i] || {}).aus || []).some((x) => x.tipo === 'saiu' && x.ate >= iso(date('domingo', 0))),
    menor = Math.min(...antes.filter((w, wi) => !fechadas[wi]).map((w) => w.employees.length)),
    faltam = anc.employees.map((e, i) => i).filter((i) => i >= menor && !anc.employees[i].ausente && !saiu(i) && !aqui.has(chaveNome(anc.employees[i].name)));
  let novas = null;
  /* a conta é feita numa cópia; as semanas da escala voltam a ser as mesmas (a tela pode estar no meio do desenho) */
  sec.weeks = clone(originais);
  try {
    sec.weeks.forEach((w, wi) => {
      if (fechadas[wi]) return;
      ['shiftsGeral', 'shiftsPostoSalvo', 'postShifts', 'rotation', 'autoAlmoco', 'autoSaida', 'almocoLivre', 'pdvPlan'].forEach((c) => {
        if (anc[c] === undefined) delete w[c];
        else w[c] = clone(anc[c]);
      });
      delete w.ppFixo;
      const turnoAntes = w.employees.map((e) => w.shifts[e.shift]);
      w.shifts = clone(anc.shifts);
      if (hasPdv()) w.pdvCount = Math.max(w.pdvCount || 1, anc.pdvCount || 1);
      /* só entra quem dá para pôr sem buraco na lista (a posição da pessoa é a do cadastro) */
      while (incluir && faltam.includes(w.employees.length)) {
        const i = w.employees.length,
          e = { ...clone(anc.employees[i]), sundayWork: false, offDays: [] };
        w.employees.push(e);
        w.activeCount = w.employees.length;
        e.offDays = offForEmp(w, e, i);
        if (!saiuDaSemana(e, wi)) entraram.add(i);
      }
      w.employees.forEach((e, i) => {
        const a = anc.employees[i],
          t = turnoAntes[i];
        if (a && !a.ausente) return void (e.shift = a.shift);
        /* não estava na última semana: fica no turno mais perto do que tinha */
        const ops = w.shifts.map((s, q) => q).filter((q) => !w.shifts[q].posto || w.shifts[q].posto === e.station);
        if (t && ops.length) e.shift = ops.sort((x, y) => Math.abs(mins(w.shifts[x].start) - mins(t.start)) - Math.abs(mins(w.shifts[y].start) - mins(t.start)))[0];
      });
    });
    if (giraDoCiclo(anc, quieto)) {
      sec.weeks.forEach((w, wi) => {
        if (fechadas[wi]) return;
        if (hasPdv() && (state.gen || {}).pdv !== false) assignPdvs(w, wi, true);
      });
      novas = sec.weeks.map((w, wi) => (fechadas[wi] ? antes[wi] : w));
    }
  } finally {
    sec.weeks = originais;
  }
  return novas && { ant, antes, novas, fechadas, entraram: [...entraram], faltam: faltam.filter((i, n) => i === menor + n).map((i) => ({ i, name: anc.employees[i].name })) };
}
const turnosTxt = (w) => {
  const hora = (l) => l.map((s) => s.start + '–' + s.end).join(', ');
  if (!w.shifts.some((s) => s.posto)) return [['Turnos', hora(w.shifts)]];
  return postKeys()
    .filter((p) => w.employees.some((e) => e.station === p))
    .map((p) => [POST_NAMES[p] || p, hora(w.shifts.filter((s) => s.posto === p))]);
};
/* build 331: os botões que puxam do ciclo anterior só aparecem quando têm o que mudar.
   Turnos e rodízio: compara a escala de agora com o que o botão faria (horários dos postos em uso e turno de cada pessoa, nas semanas abertas).
   A conta fica guardada e só é refeita quando a escala, o cadastro, as regras ou o ciclo anterior mudam. */
let contCache = { chave: '', muda: false };
function continuacaoMudaAlgo(ant) {
  const sec = sector();
  if (semanaFechada(sec.weeks[0], 0)) return false;
  const { ciclos, planos, ponto, realizado, confDia, ...leve } = sec,
    chave = JSON.stringify([state.selectedSector, state.baseMonday, iso(new Date()), leve, ant.ultima, roster(), state.settings, state.gen]);
  if (contCache.chave === chave) return contCache.muda;
  const c = calculaContinuacao(false, true);
  let muda = true;
  if (c) {
    const hora = (s) => (s ? [s.start, s.lunchStart, s.lunchEnd, s.end].join('/') : ''),
      foto = (w, wi) => {
        const fora = sec.weeks[wi].employees.map((e) => foraSemana(e, wi)),
          postos = new Set(w.employees.filter((e, i) => !fora[i]).map((e) => e.station));
        return JSON.stringify([w.shifts.filter((s) => !s.posto || postos.has(s.posto)).map((s) => (s.posto || '') + hora(s)).sort(), w.employees.map((e, i) => (fora[i] ? '' : hora(w.shifts[e.shift])))]);
      };
    muda = c.novas.some((w, wi) => !c.fechadas[wi] && foto(w, wi) !== foto(c.antes[wi], wi));
  }
  contCache = { chave, muda };
  return muda;
}
function continuaTurnosBtn() {
  if (state.selectedWeek !== 0) return '';
  const ant = cicloAnteriorGuardado();
  if (!ant || !continuacaoMudaAlgo(ant)) return '';
  return `<div class="rep-par cont-ciclo"><span class="rep-rot">Ciclo anterior (${cicloTxt(ant.inicio)}):</span><button type="button" class="button secondary" id="continuaTurnos" title="Traz os horários da última semana do ciclo anterior e continua o rodízio nas 4 semanas. Mostra tudo antes de aplicar.">⟲ Continuar os turnos do ciclo anterior</button></div>`;
}
async function continuaTurnosDoCiclo() {
  const w0 = week();
  if (w0.travada) return alertaTravada([1], 'continuar os turnos do ciclo anterior');
  if (cadTravado(w0)) return avisaCadTravado();
  if (semanaFechada(w0, 0)) return toast('A Semana 1 já aconteceu, então os turnos dela não mudam. Para as próximas, ajuste os turnos na semana aberta e use "Nesta e nas próximas".');
  let c = calculaContinuacao();
  if (!c) return;
  const corpo = () => {
  const nome = (e) => escape(formataNome(e.name)),
    ini = (w, e) => (e && w.shifts[e.shift] ? w.shifts[e.shift].start : '–'),
    antesT = turnosTxt(c.antes[0]),
    fixas = c.fechadas.map((f, k) => (f ? k + 1 : 0)).filter(Boolean),
    modelo = { semanal: 'troca toda semana', quinzenal: 'troca a cada 2 semanas', mensal: 'troca a cada ciclo', nenhum: 'sem rodízio, cada pessoa fica no turno em que terminou' }[rodizioPeriodo()],
    horas = turnosTxt(c.novas[0])
      .map(([p, h]) => {
        const a = (antesT.find((x) => x[0] === p) || [])[1];
        return `<li><b>${escape(p)}:</b> ${h}${a === h ? ' <small>(igual)</small>' : a ? ` <small>(era ${a})</small>` : ''}</li>`;
      })
      .join(''),
    linhas = c.novas[0].employees
      .map((e, i) => ({ e, i }))
      .filter(({ e, i }) => !c.novas.every((w, k) => ['saiu', 'entra'].includes((((roster()[i] || {}).aus || []).find((x) => x.de <= iso(date('domingo', k)) && x.ate >= iso(date('sábado', k))) || {}).tipo)))
      .map(
        ({ e, i }) =>
          `<tr><td>${nome(e)}${c.entraram.includes(i) ? ' <em>entra</em>' : ''}</td>${c.novas
            .map((w, k) => {
              const d = ini(w, w.employees[i]),
                a = ini(c.antes[k], c.antes[k].employees[i]);
              return `<td class="${d !== a ? 'mudou' : ''}">${d}</td>`;
            })
            .join('')}</tr>`,
      )
      .join('');
  return `<div class="ask-box cont-box" role="dialog" aria-modal="true"><h3>Tem certeza? Continuar os turnos do ciclo ${cicloTxt(c.ant.inicio)}</h3>
      <p>Vale para as 4 semanas deste ciclo, só em ${escape(SECTORS[state.selectedSector])}. Folgas e domingos de quem já está na escala não mudam.${fixas.length ? ' Semana ' + fixas.join(', ') + ' está travada ou já passou e fica como está.' : ''}</p>
      <b>Horários dos turnos</b><ul>${horas}</ul>
      ${c.faltam.length ? `<label class="cont-entra"><input type="checkbox" id="contIncluir" ${c.entraram.length ? 'checked' : ''}/> <span><b>Incluir também quem falta neste ciclo:</b> ${c.faltam.map(nome).join(', ')} (da última semana do ciclo anterior). Só ${c.faltam.length === 1 ? 'essa pessoa recebe' : 'essas pessoas recebem'} folgas sugeridas, sem domingo; as folgas das outras não mudam.</span></label>` : ''}
      <b>Entrada de cada pessoa</b> <small>(rodízio: ${modelo}; em destaque o que muda)</small>
      <div class="cont-tab"><table><thead><tr><th>Pessoa</th>${c.novas.map((w, k) => `<th>Sem. ${k + 1}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody></table></div>
      <div class="ask-actions"><button type="button" class="button outline" data-a="0">Cancelar</button><button type="button" class="button" data-a="1">Aplicar nas 4 semanas</button></div></div>`;
  };
  const ok = await new Promise((res) => {
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    ov.innerHTML = corpo();
    /* marcar ou desmarcar "incluir quem falta" refaz a conta e a prévia; nada é gravado ainda */
    ov.addEventListener('change', (e) => {
      if (e.target.id !== 'contIncluir') return;
      const n = calculaContinuacao(e.target.checked);
      if (n) c = n;
      ov.innerHTML = corpo();
      ov.querySelector('#contIncluir').focus({ preventScroll: true });
    });
    const done = (v) => {
      ov.remove();
      document.removeEventListener('keydown', esc);
      res(v);
    };
    const esc = (e) => e.key === 'Escape' && done(false);
    document.addEventListener('keydown', esc);
    ov.addEventListener('click', (e) => {
      const b = e.target.closest('[data-a]');
      if (b) done(b.dataset.a === '1');
      else if (e.target === ov) done(false);
    });
    document.body.appendChild(ov);
    ov.querySelector('[data-a="1"]').focus({ preventScroll: true });
  });
  if (!ok) return toast('Nada foi alterado.', true);
  /* a escala pode ter sido atualizada pela nuvem com a janela aberta: só grava se ainda é a que foi mostrada */
  if (estavel(sector().weeks) !== estavel(c.antes)) return toast('A escala mudou enquanto a janela estava aberta. Nada foi alterado: clique de novo para conferir.');
  snapDesfazer();
  sector().weeks = c.novas;
  render();
  const n = issuesTotal();
  toast('Turnos do ciclo anterior continuados nas 4 semanas. Folgas e domingos não mudaram.' + (n ? ' Há ' + n + ' aviso' + (n === 1 ? '' : 's') + ' para conferir.' : '') + ' Para voltar, use Desfazer.', true);
}
/* build 324: o mesmo na aba Regras — regras dos postos que são de cada semana (mínimo no domingo, pode ficar sem ninguém, evitar folga em).
   As outras regras são da conta ou do setor e já passam de um ciclo para o outro. Só muda a regra: a escala montada não é refeita. */
function copiaRegrasBtn() {
  if (state.selectedWeek !== 0) return '';
  const ant = cicloAnteriorGuardado();
  if (!ant || !postKeys().length || !regrasDoCicloAnterior(ant).mudas.length) return '';
  return `<div class="rep-par cont-ciclo"><span class="rep-rot">Ciclo anterior (${cicloTxt(ant.inicio)}):</span><button type="button" class="button secondary" id="copiaRegrasCiclo" title="Traz as regras dos postos da última semana do ciclo anterior para as 4 semanas. Mostra tudo antes de aplicar.">⟲ Copiar as regras do ciclo anterior</button></div>`;
}
/* o que mudaria nas regras dos postos das semanas abertas (build 331: também decide se o botão aparece) */
function regrasDoCicloAnterior(ant) {
  const src = ant.ultima,
    abertas = sector().weeks.map((w, wi) => wi).filter((wi) => !semanaFechada(sector().weeks[wi], wi)),
    fechadas = sector().weeks.map((w, wi) => wi).filter((wi) => !abertas.includes(wi)),
    dias = (l) => (l.length ? l.join(', ') : 'nenhum dia'),
    campos = [
      ['mínimo no domingo', (k, w) => String(sundayPostMin(k, w))],
      ['pode ficar sem ninguém', (k, w) => (podeVazio(k, w) ? 'sim' : 'não')],
      ['evitar folga em', (k, w) => dias(diasEvitar(k, w))],
    ],
    mudas = [];
  postKeys().forEach((k) =>
    campos.forEach(([nome, le]) => {
      const novo = le(k, src),
        dif = abertas.filter((wi) => le(k, sector().weeks[wi]) !== novo);
      if (dif.length) mudas.push('• ' + (POST_NAMES[k] || k) + ', ' + nome + ': ' + novo + ' (era ' + [...new Set(dif.map((wi) => le(k, sector().weeks[wi])))].join(' / ') + ')');
    }),
  );
  return { src, abertas, fechadas, mudas };
}
async function copiaRegrasDoCiclo() {
  const ant = cicloAnteriorGuardado();
  if (!ant) return;
  const { src, abertas, fechadas, mudas } = regrasDoCicloAnterior(ant);
  if (!abertas.length) return toast('Todas as semanas deste ciclo estão travadas 🔒 ou já aconteceram: nada foi alterado.');
  if (!mudas.length) return toast('As regras dos postos já estão iguais às do ciclo anterior.', true);
  const ok = await askConfirm(
    'Tem certeza? Copiar as regras dos postos do ciclo ' + cicloTxt(ant.inicio) + ' para as 4 semanas deste ciclo, em ' + SECTORS[state.selectedSector] + '?\n\n' + mudas.join('\n') +
      '\n\nA escala já montada não muda (turnos, folgas e domingos ficam como estão).' + (fechadas.length ? ' Semana ' + fechadas.map((x) => x + 1).join(', ') + ' está travada ou já passou e fica como está.' : '') + ' Dá para voltar com Desfazer.',
  );
  if (!ok) return toast('Nada foi alterado.', true);
  snapDesfazer();
  abertas.forEach((wi) => {
    const w = sector().weeks[wi];
    if (!w || semanaFechada(w, wi)) return;
    ['sundayPostMin', 'regrasPosto'].forEach((c) => {
      if (src[c]) w[c] = clone(src[c]);
      else delete w[c];
    });
  });
  render();
  toast('Regras dos postos do ciclo anterior copiadas. A escala montada não mudou.', true);
}
document.addEventListener('click', (ev) => {
  if (!ev.target.closest) return;
  if (ev.target.closest('#continuaTurnos')) continuaTurnosDoCiclo();
  else if (ev.target.closest('#copiaRegrasCiclo')) copiaRegrasDoCiclo();
});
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
  state.undo = {}; /* build 337: o "desfazer em lote" guardado era do outro ciclo */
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
    giraDoCiclo(ancora);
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
  if (sobras.length) {
    /* diz quantos em cada setor: o "erros" do topo é só do setor aberto, e o total não batia com ele */
    const porSetor = {};
    sobras.forEach((t) => {
      const s = t.split(' — ')[0];
      porSetor[s] = (porSetor[s] || 0) + 1;
    });
    msg.push('Falta corrigir à mão: ' + Object.entries(porSetor).map(([s, q]) => s + ' ' + q).join(', ') + '. Abra o setor e toque em "erros" no topo.');
  } else msg.push('Sem erros.');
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
/* build 337: roda fn com o ciclo que tem o dia isoD no lugar do que está na tela (numa cópia: nada é gravado nem muda).
   fn recebe o início desse ciclo. Sem ciclo guardado com esse dia, devolve null. fn precisa ser síncrona. */
function noCicloDe(isoD, fn) {
  const dentro = (ini) => ini <= isoD && isoD < addDias(ini, 28);
  if (dentro(state.baseMonday)) return fn(state.baseMonday);
  const ini = [...new Set(Object.values(state.sectors).flatMap((s) => ((s && s.ciclos) || []).map((c) => c.inicio)))].find(dentro);
  if (!ini) return null;
  const antes = { sectors: state.sectors, base: state.baseMonday, setor: state.selectedSector, semana: state.selectedWeek };
  try {
    state.sectors = {};
    Object.keys(antes.sectors).forEach((k) => {
      const s = antes.sectors[k],
        c = ((s && s.ciclos) || []).find((x) => x.inicio === ini);
      state.sectors[k] = c ? { ...s, weeks: clone(c.semanas), ciclos: s.ciclos.filter((x) => x !== c) } : { ...s, weeks: s && s.weeks ? s.weeks.map((w) => ({ ...clone(w), activeCount: 1, employees: [] })) : s && s.weeks, ciclos: [] };
    });
    state.baseMonday = ini;
    return fn(ini);
  } finally {
    state.sectors = antes.sectors;
    state.baseMonday = antes.base;
    state.selectedSector = antes.setor;
    state.selectedWeek = antes.semana;
  }
}
/* build 337: cada ciclo guardado tem o próprio posto, restrição, folga fixa e turno fixo. Ao abrir, a ficha volta a ser a dele
   (antes valia a do ciclo que estava na tela, e abrir o ciclo antigo mudava folga, turno e posto de quem teve a ficha alterada). */
function fichaDoCiclo(sk) {
  const r = state.roster && state.roster[sk],
    weeks = state.sectors[sk].weeks;
  if (!r) return;
  r.forEach((x, i) => {
    const w = [...weeks].reverse().find((y) => y.employees && y.employees[i]),
      e = w && w.employees[i];
    if (!x || !e) return;
    if (e.station) x.station = e.station;
    x.restricted = !!e.restricted;
    if (Array.isArray(e.folgaFixa) && e.folgaFixa.length) x.folgaFixa = e.folgaFixa.slice();
    else delete x.folgaFixa;
    if (Number.isInteger(e.fixo)) x.fixo = e.fixo;
    else delete x.fixo;
  });
}
/* build 354: o ciclo seguinte pode ter sido criado antes de alguém entrar, sair ou marcar férias, e ele abre como foi guardado.
   Só avisa (em todos os setores): quem não está nele e quem tem domingo marcado mas está fora. A escala não muda. */
function avisoEquipeMudou(ini, anterior) {
  if (ini <= anterior) return '';
  const hoje = iso(new Date()),
    fora = (r, dia) => ((r && r.aus) || []).find((x) => x.de <= dia && dia <= x.ate),
    faltam = [],
    domingos = [],
    noCiclo = new Set();
  const ate = (l) => l.slice(0, 5).join('; ') + (l.length > 5 ? '; e mais ' + (l.length - 5) : '');
  Object.keys(state.sectors).forEach((sk) => ((state.sectors[sk] || {}).weeks || []).forEach((w) => w.employees.forEach((e) => noCiclo.add(chavePessoa(e.name)))));
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk],
      r = (state.roster && state.roster[sk]) || [],
      antes = ((sec && sec.ciclos) || []).find((c) => c.inicio === anterior),
      ult = antes && antes.semanas[antes.semanas.length - 1];
    if (!ult) return;
    ult.employees.forEach((e, i) => {
      if (!/^colaboradora( \d+)?$/i.test(e.name || '') && !noCiclo.has(chavePessoa(e.name)) && !fora(r[i], ini)) faltam.push(e.name + ' (' + SECTORS[sk] + ')');
    });
    const por = new Map();
    sec.weeks.forEach((w, wi) => {
      const dia = addDias(ini, 7 * wi);
      if (dia < hoje) return;
      w.employees.forEach((e, i) => e.sundayWork && fora(r[i], dia) && por.set(i, { nome: e.name, dias: [...(por.has(i) ? por.get(i).dias : []), brData(dia).slice(0, 5)] }));
    });
    por.forEach((p) => domingos.push(p.nome + ' (' + SECTORS[sk] + '), ' + p.dias.join(' e ')));
  });
  if (!faltam.length && !domingos.length) return '';
  return (
    '⚠️ A equipe mudou depois que este ciclo foi criado.' +
    (faltam.length ? '\n\nNão está' + (faltam.length > 1 ? 'o' : '') + ' neste ciclo: ' + ate(faltam) + '. Para incluir, ' + (hoje >= addDias(anterior, 21) ? 'use "Puxar quem falta"' : 'adicione a pessoa') + ' na aba Equipe, na Semana 1.' : '') +
    (domingos.length ? '\n\nDomingo marcado para quem não vai estar: ' + ate(domingos) + '.' : '') +
    '\n\nNada foi mudado na escala.'
  );
}
function voltaCiclo(ini) {
  if (window.afdRealizado) window.afdRealizado.restauraTodos();
  const atual = state.baseMonday,
    semEle = []; /* build 343: setor em uso que não tem esse ciclo guardado: avisa, porque a escala dele não é dessa data */
  Object.keys(state.sectors).forEach((sk) => {
    const sec = state.sectors[sk],
      lista = (sec && sec.ciclos) || [],
      i = lista.findIndex((c) => c.inicio === ini);
    if (i < 0) {
      const nomes = ((state.roster && state.roster[sk]) || []).slice(0, Math.max(0, ...((sec && sec.weeks) || []).map((w) => w.employees.length)));
      if (nomes.some((r) => r && r.name && !/^colaboradora \d+$/i.test(r.name))) semEle.push(SECTORS[sk]);
      return;
    }
    const alvo = lista[i];
    lista.splice(i, 1);
    lista.unshift({ inicio: atual, guardado: new Date().toISOString(), semanas: JSON.parse(JSON.stringify(sec.weeks)) });
    sec.weeks = alvo.semanas;
    sec.ciclos = lista.slice(0, 6);
    fichaDoCiclo(sk);
  });
  state.baseMonday = ini;
  state.undo = {};
  if (window.afdRealizado) window.afdRealizado.aplicaTodos();
  state.selectedWeek = 0;
  state.notice = 'Ciclo ' + cicloTxt(ini) + ' aberto. O ciclo que estava na tela ficou guardado.';
  render();
  toast('Ciclo ' + cicloTxt(ini) + ' aberto.', true);
  const mudou = avisoEquipeMudou(ini, atual);
  if (semEle.length) avisaBalao('⚠️ ' + semEle.join(', ') + (semEle.length > 1 ? ' não têm' : ' não tem') + ' o ciclo ' + cicloTxt(ini) + ' guardado.\n\nO que aparece ali é a escala do ciclo ' + cicloTxt(atual) + ', com as datas erradas. Não mude nem imprima esse setor aqui: volte antes ao ciclo ' + cicloTxt(atual) + '.' + (mudou ? '\n\n' + mudou : ''));
  else if (mudou && !window.soVer()) avisaBalao(mudou);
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
/* build 295: compara sem depender da ordem das chaves (o banco devolve os objetos com as chaves em outra ordem,
   e isso fazia aparecer "Semana travada: nada foi alterado" sem ninguém ter mexido) */
const estavel = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.keys(x).sort().reduce((o, c) => ((o[c] = x[c]), o), {}) : x));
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
      antes = estavel(fotoSemana(w));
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
    if (estavel(fotoSemana(w)) !== antes) mexeu.push(wi + 1);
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
/* build 332: "Alterar a data" saiu do topo e fica na aba Gerar, no bloco do ciclo, só para o administrador
   (ele usa "Ver como" para mudar na conta de um gerente) */
const alterarDataBox = () =>
  `<details class="ciclo-avancado" ${podeAlterarData() ? '' : 'hidden'}><summary>Alterar a data</summary><label for="weekStart">Domingo de referência (início da semana)</label><input id="weekStart" type="date" value="${monday(state.baseMonday)}" /><small>A semana vai de domingo a sábado; a data é sempre ajustada para o domingo.</small></details>`;

/* ===== build 332: "Fechar ciclo" (topo, ao lado das datas) =====
   Põe o cadeado nas 4 semanas de todos os setores de uma vez. Não muda turno, folga, domingo nem PDV.
   A semana que o fechamento travou leva a marca travada.ciclo: reabrir solta só essas, e a que o gerente já tinha travado continua travada. */
const setoresDoCiclo = () => (window.SETOR_TRAVADO ? [window.SETOR_TRAVADO] : Object.keys(SECTORS));
const semanasDoCiclo = () => setoresDoCiclo().flatMap((k) => ((state.sectors[k] || {}).weeks || []).map((w, wi) => ({ k, w, wi })));
function cicloFechado() {
  return setoresDoCiclo().every((k) => {
    const ws = (state.sectors[k] || {}).weeks || [];
    return ws.length > 0 && ws.every((w) => w.travada);
  });
}
function mostraFecharCiclo() {
  const b = document.getElementById('fecharCicloBtn');
  if (!b) return;
  const f = cicloFechado(),
    txt = f ? 'Ciclo fechado' : 'Fechar ciclo';
  b.classList.toggle('on', f);
  b.innerHTML = `<span aria-hidden="true">${f ? '🔒' : '🔓'}</span><span class="tx-ciclo"> ${txt}</span>`;
  b.setAttribute('aria-label', f ? 'Ciclo fechado. Reabrir' : txt);
  b.title = f ? 'As 4 semanas estão travadas em todos os setores. Toque para reabrir.' : 'Trava as 4 semanas de todos os setores de uma vez. Não muda nada na escala.';
}
function fechaCiclo() {
  const sel = state.selectedSector;
  try {
    setoresDoCiclo().forEach((k) => {
      state.selectedSector = k;
      /* deixa o setor como ele aparece ao ser aberto, para o cadeado guardar exatamente o que o gerente vê */
      normalize();
      restauraTravadas();
      sector().weeks.forEach((w, wi) => {
        if (w.travada) return;
        if (w.realizada && !semanaReal(wi) && window.afdRealizado) window.afdRealizado.restauraPlano(w);
        w.travada = { em: new Date().toISOString(), foto: fotoSemana(w), ciclo: true };
      });
    });
  } finally {
    state.selectedSector = sel;
  }
}
async function alternaCiclo() {
  const base = state.baseMonday,
    um = setoresDoCiclo().length === 1,
    onde = um ? 'de ' + SECTORS[setoresDoCiclo()[0]] : 'de todos os setores',
    mudou = () => state.baseMonday !== base && (toast('O ciclo da tela mudou enquanto a pergunta estava aberta. Nada foi alterado.'), true);
  if (cicloFechado()) {
    const minhas = semanasDoCiclo().filter((x) => !x.w.travada.ciclo),
      ficam = minhas.length < semanasDoCiclo().length ? minhas : [];
    const r = await askEscolha(
      'Tem certeza? Reabrir o ciclo ' + cicloTxt(base) + '?\n\nAs semanas ' + onde + ' voltam a poder ser mudadas. A escala fica como está.' +
        (ficam.length ? '\n\nContinuam travadas, porque já estavam antes de fechar: ' + ficam.map((x) => SECTORS[x.k] + ' semana ' + (x.wi + 1)).join(', ') + '.' : '') +
        '\n\nPara mudar só uma semana, use o cadeado dela.',
      [['manter', 'Manter fechado'], ['reabrir', 'Reabrir ciclo']],
    );
    if (r !== 'reabrir' || mudou()) return;
    const todas = semanasDoCiclo(),
      doCiclo = todas.filter((x) => x.w.travada && x.w.travada.ciclo);
    (doCiclo.length ? doCiclo : todas).forEach((x) => delete x.w.travada);
    render();
    toast('Ciclo ' + cicloTxt(base) + ' reaberto. A escala não mudou.', true);
    return;
  }
  const hoje = iso(new Date()),
    faltam = [0, 1, 2, 3].filter((wi) => iso(date('sábado', wi)) >= hoje).map((wi) => wi + 1);
  const ok = await askConfirm(
    'Tem certeza? Fechar o ciclo ' + cicloTxt(base) + '?\n\nTrava as 4 semanas ' + onde + '. Nada muda na escala, e a conferência do ponto continua funcionando.' +
      (faltam.length ? '\n\nAtenção: ' + (faltam.length === 1 ? 'a Semana ' + faltam[0] + ' ainda não terminou' : 'as Semanas ' + faltam.join(', ') + ' ainda não terminaram') + '. Se precisar trocar alguma folga, é só reabrir.' : ''),
  );
  if (!ok || mudou()) return;
  fechaCiclo();
  render();
  toast('Ciclo ' + cicloTxt(base) + ' fechado 🔒: as 4 semanas ' + onde + ' estão travadas. A escala não mudou.', true);
}
document.addEventListener('click', (ev) => {
  if (ev.target.closest && ev.target.closest('#fecharCicloBtn')) alternaCiclo();
});
/* build 326: "Puxar quem falta" (aba Equipe, Semana 1). Mostra quem estava em alguma semana dos ciclos guardados deste setor
   e não está em nenhum setor no ciclo aberto (build 327: sem os nomes do relógio). Ninguém entra sozinho:
   só quem o gerente marcar, com folgas sugeridas só para essa pessoa (as das outras não mudam) e domingo "não trabalha". */
const chavePessoa = (n) =>
  String(n || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .replace(/[^A-Z ]/g, ' ')
    .split(/\s+/)
    .filter((p) => p && !/^(DE|DA|DO|DAS|DOS|E)$/.test(p))
    .join(' ');
function quemFaltaNoCiclo() {
  const sel = state.selectedSector,
    sec = sector(),
    hoje = iso(new Date()),
    noAberto = new Set(),
    ignora = new Set(sec.puxaIgnora || []),
    achados = new Map();
  Object.keys(state.sectors || {}).forEach((k) => ((state.sectors[k] || {}).weeks || []).forEach((w) => (w.employees || []).forEach((e) => noAberto.add(chavePessoa(e.name)))));
  const junta = (nome, posto, quando, de) => {
    const k = chavePessoa(nome);
    if (!k || noAberto.has(k) || ignora.has(k) || /^COLABORADORA \d+$/.test(k)) return;
    const a = achados.get(k);
    if (!a) return void achados.set(k, { k, nome: formataNome(nome), posto, quando, de });
    if (quando > a.quando) Object.assign(a, { quando, de, posto: posto || a.posto });
    if (!a.posto && posto) a.posto = posto;
  };
  /* ciclos guardados deste setor (só semanas que já começaram) */
  const ciclos = [...(sec.ciclos || []).map((c) => [c.inicio, c.semanas]), ...Object.entries(sec.planos || {})];
  ciclos.forEach(([ini, sem]) =>
    (sem || []).forEach((w, wi) => {
      const dia = addDias(ini, 7 * wi);
      if (!w || dia > hoje) return;
      (w.employees || []).forEach((e) => !e.ausente && junta(e.name, e.station, dia, 'escala de ' + brData(dia)));
    }),
  );
  /* build 327: o relógio não entra mais aqui. Ele não diz o setor da pessoa, e na Frente de Caixa apareciam pessoas de outros setores
     ou que já saíram. Só aparece quem esteve numa escala anterior deste setor. */
  const postos = hasPosts() ? postKeys() : [];
  return [...achados.values()]
    .map((a) => ({ ...a, posto: postos.includes(a.posto) ? a.posto : postos[0] }))
    .sort((x, y) => (y.quando > x.quando ? 1 : y.quando < x.quando ? -1 : x.nome.localeCompare(y.nome, 'pt-BR')));
}
function puxaQuemFaltaBtn() {
  if (state.selectedWeek !== 0 || !sector().weeks.some((w, wi) => !semanaFechada(w, wi))) return '';
  /* build 331: ninguém faltando, o botão some; se só restaram ignorados, fica um link para voltar a mostrar */
  if (!quemFaltaNoCiclo().length) {
    const n = (sector().puxaIgnora || []).length;
    return n ? `<p class="helper"><button type="button" class="link-btn" id="puxaQuemFalta">Ver ignorados do ciclo anterior (${n})</button></p>` : '';
  }
  return `<div class="rep-par cont-ciclo"><span class="rep-rot">Cadastro do ciclo anterior:</span><button type="button" class="button secondary" id="puxaQuemFalta" title="Mostra quem estava nas escalas anteriores deste setor e não está na escala agora. Só entra quem você marcar.">⟲ Puxar quem falta</button></div>`;
}
async function puxaQuemFalta() {
  const lista = quemFaltaNoCiclo(),
    sel = state.selectedSector,
    abertas = sector().weeks.map((w, wi) => wi).filter((wi) => !semanaFechada(sector().weeks[wi], wi));
  const nIgn = (sector().puxaIgnora || []).length;
  if (!lista.length && !nIgn) return toast('Não falta ninguém: todos das escalas anteriores deste setor já estão em algum setor.', true);
  if (!abertas.length) return toast('Todas as semanas deste ciclo estão travadas 🔒 ou já aconteceram: ninguém pode entrar.');
  const postos = hasPosts() ? postKeys() : [];
  const marcados = await new Promise((res) => {
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    ov.innerHTML = `<div class="ask-box cont-box" role="dialog" aria-modal="true" aria-label="Puxar quem falta"><h3>Quem falta em ${escape(SECTORS[sel])}?</h3>
      <p>Estas pessoas estavam numa escala anterior deste setor e não estão em nenhum setor agora. Marque só quem continua trabalhando aqui.</p>
      <div class="cont-tab">${lista
        .map(
          (p, i) =>
            `<label class="cont-entra"><input type="checkbox" data-pq="${i}" /> <span><b>${escape(p.nome)}</b><br /><small>${escape(p.de)}</small></span>${
              postos.length ? `<select data-pqp="${i}" aria-label="Posto de ${escape(p.nome)}">${postos.map((k) => `<option value="${k}" ${k === p.posto ? 'selected' : ''}>${escape(POST_NAMES[k] || k)}</option>`).join('')}</select>` : ''
            }<button type="button" class="button outline" data-pqi="${i}" title="Tira da lista deste setor. Não muda a escala.">Ignorar</button></label>`,
        )
        .join('')}${lista.length ? '' : '<p>Ninguém para puxar.</p>'}</div>
      ${nIgn ? `<p><button type="button" class="button outline" data-pqv="1">Voltar a mostrar os ignorados (${nIgn})</button></p>` : ''}
      <p><small>Entra da Semana ${abertas[0] + 1} em diante, com folgas sugeridas só para ela e domingo como "não trabalha". As folgas das outras pessoas não mudam. Dá para desfazer em "Gerar".</small></p>
      <div class="ask-actions"><button type="button" class="button outline" data-a="0">Cancelar</button><button type="button" class="button" data-a="1">Puxar marcados</button></div></div>`;
    const done = (v) => {
      ov.remove();
      document.removeEventListener('keydown', escK);
      res(v);
    };
    const escK = (e) => e.key === 'Escape' && done(null);
    document.addEventListener('keydown', escK);
    ov.addEventListener('click', (e) => {
      /* build 327: Ignorar tira a pessoa da lista deste setor (fica guardado só no setor; a escala não muda) */
      const ig = e.target.closest('[data-pqi]');
      if (ig) {
        e.preventDefault();
        const p = lista[+ig.dataset.pqi],
          s = sector();
        s.puxaIgnora = [...new Set([...(s.puxaIgnora || []), p.k])];
        ig.closest('label').remove();
        save();
        return toast(p.nome + ' não aparece mais nesta lista. Dá para voltar em "Voltar a mostrar os ignorados".');
      }
      if (e.target.closest('[data-pqv]')) {
        delete sector().puxaIgnora;
        save();
        return done('reabrir');
      }
      const b = e.target.closest('[data-a]');
      if (b && b.dataset.a === '1') {
        const m = [...ov.querySelectorAll('[data-pq]:checked')].map((c) => {
          const i = +c.dataset.pq,
            s = ov.querySelector(`[data-pqp="${i}"]`);
          return { ...lista[i], posto: s ? s.value : lista[i].posto };
        });
        if (!m.length) return toast('Marque quem vai entrar, ou clique em Cancelar.');
        done(m);
      } else if (b || e.target === ov) done(null);
    });
    document.body.appendChild(ov);
  });
  if (marcados === 'reabrir') return puxaQuemFalta();
  if (!marcados || !marcados.length) {
    if ((sector().puxaIgnora || []).length !== nIgn) render(); /* ignorou alguém: o botão pode ter que sumir */
    return toast('Ninguém foi incluído.', true);
  }
  const volta = state.selectedWeek;
  state.selectedWeek = abertas[0];
  const undo0 = { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) };
  try {
    marcados.forEach((p) => addEmployee(p.posto, p.nome, false));
  } finally {
    state.selectedWeek = volta;
  }
  /* um Desfazer só para todas que entraram */
  state.undo = { ...(state.undo || {}), [sel]: undo0 };
  render();
  toast(marcados.length + (marcados.length === 1 ? ' pessoa incluída: ' : ' pessoas incluídas: ') + marcados.map((p) => p.nome).join(', ') + '. Confira as folgas e o domingo delas.', true);
}
/* build 326: na aba Rodízio, o mesmo "continuar do ciclo anterior" da aba Turnos (traz horários e o rodízio da última semana) */
function continuaRodizioBtn() {
  return continuaTurnosBtn().replace('id="continuaTurnos"', 'id="continuaRodizio"').replace('⟲ Continuar os turnos do ciclo anterior', '⟲ Continuar o rodízio do ciclo anterior');
}
document.addEventListener('click', (ev) => {
  if (!ev.target.closest) return;
  if (ev.target.closest('#puxaQuemFalta')) puxaQuemFalta();
  else if (ev.target.closest('#continuaRodizio')) continuaTurnosDoCiclo();
});
