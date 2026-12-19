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
