/* avisos.js — avisos amarelos em cima da escala da semana (build 339, pedidos do Luiz em 27/12/2026)
   1) "Mudou depois de impressa": ao baixar ou imprimir a escala, guarda um resumo do que foi para o papel; se a semana mudar depois, diz o quê.
   2) "Virada do ciclo": na Semana 1, domingo seguido e descanso de 11h contra a última semana do ciclo anterior.
   Só mostram: nada aqui muda a escala nem impede de imprimir. */
const semanaPassou = (wi) => iso(date('sábado', wi)) < iso(new Date());

/* ===== o que foi para o papel: sector().impressoes = { 'AAAA-MM-DD' (domingo da semana): { em, por, g: [pessoas] } } ===== */
function resumoPapel(wi) {
  const w = sector().weeks[wi];
  return w.employees
    .map((e, i) => {
      if (!e || !e.name || saiuDaSemana(e, wi)) return null;
      if (foraSemana(e, wi)) return { i, n: e.name, fora: 1 };
      const s = w.shifts[e.shift] || {},
        p = e.sundayWork ? sundayPlan(w, e) : null,
        x = { i, n: e.name, t: s.name || '', h: (s.start || '') + ' às ' + (s.end || ''), f: DAYS.map((d) => d[0]).filter((d) => d !== 'domingo' && e.offDays.includes(d)), d: p ? time(p.st) + ' às ' + time(p.en) : '' };
      if (hasPosts()) x.p = e.station;
      if (hasPdv() && e.station === 'caixa' && e.pdv) x.v = e.pdv;
      return x;
    })
    .filter(Boolean);
}
/* chamada pelos botões de impressão, com as semanas que saíram no papel */
function marcaImpressa(semanas) {
  if (window.soVer()) return; /* build 363: o RH imprime sem deixar marca na loja */
  const sec = sector(),
    imp = (sec.impressoes = sec.impressoes || {}),
    hoje = iso(new Date());
  /* semana que já acabou não precisa mais de aviso: não fica guardada */
  Object.keys(imp).forEach((k) => addDias(k, 6) < hoje && delete imp[k]);
  semanas.forEach((wi) => {
    if (!semanaPassou(wi)) imp[iso(date('domingo', wi))] = { em: new Date().toISOString(), por: window.nomeDaConta ? window.nomeDaConta() : '', g: resumoPapel(wi) };
  });
  if (!Object.keys(imp).length) delete sec.impressoes;
  save();
  renderAvisosSemana();
}
/* lista em português do que mudou na semana wi desde a impressão; null se não foi impressa */
function mudouDepoisDeImpressa(wi) {
  const imp = (sector().impressoes || {})[iso(date('domingo', wi))];
  if (!imp || semanaPassou(wi)) return null;
  const agora = resumoPapel(wi),
    antes = imp.g || [],
    out = [],
    dia = (d) => d + ' ' + short(date(d, wi)).slice(0, 5),
    dias = (l) => (l.length ? l.map(dia).join(' e ') : 'nenhuma'),
    posto = (k) => POST_NAMES[k] || 'sem posto',
    visto = new Set();
  antes.forEach((a) => {
    let b = agora.find((x) => x.n === a.n);
    if (!b) {
      /* mesma linha com nome novo, e ninguém com o nome antigo: só trocaram o nome */
      const c = agora.find((x) => x.i === a.i && !antes.some((y) => y.n === x.n));
      if (!c) return out.push(a.n + ': saiu da escala');
      out.push(a.n + ': agora está como ' + c.n);
      b = c;
    }
    visto.add(b.n);
    if (a.fora || b.fora) return; /* férias e atestado têm lugar próprio na ficha */
    if (a.f.join() !== b.f.join()) out.push(b.n + ': folga era ' + dias(a.f) + ', agora é ' + dias(b.f));
    if (a.h !== b.h) out.push(b.n + ': era ' + a.t + ' (' + a.h + '), agora é ' + b.t + ' (' + b.h + ')');
    if (a.d !== b.d) out.push(b.n + ': domingo ' + dia('domingo').slice(8) + (!a.d ? ' era folga, agora trabalha (' + b.d + ')' : !b.d ? ' trabalhava, agora é folga' : ' era ' + a.d + ', agora é ' + b.d));
    if (a.p !== b.p) out.push(b.n + ': era ' + posto(a.p) + ', agora é ' + posto(b.p));
    else if (a.v !== b.v && a.v && b.v) out.push(b.n + ': era PDV ' + pdvN(a.v) + ', agora é PDV ' + pdvN(b.v));
  });
  agora.forEach((b) => !visto.has(b.n) && out.push(b.n + ': entrou na escala'));
  return out;
}

/* ===== virada do ciclo ===== */
function avisosVirada() {
  const ant = cicloAnteriorGuardado(),
    w = sector().weeks[0];
  if (!ant || !w || semanaPassou(0)) return [];
  const u = ultimaSemanaAlinhada(ant.ultima),
    r = roster(),
    dom = date('domingo', -1),
    sab = date('sábado', -1),
    fechado = (d) => !!holiday(d)?.closed || !!feriadoAberto(d),
    fora = (i, d) => ((r[i] && r[i].aus) || []).some((x) => x.de <= iso(d) && iso(d) <= x.ate),
    out = [];
  if (closedDay('domingo', 0)) return out;
  w.employees.forEach((e, i) => {
    if (!e.sundayWork || ausente(e, 'domingo', 0) || saiuDaSemana(e, 0)) return;
    const a = u.employees.find((x) => x.name === e.name);
    if (!a) return;
    if (a.sundayWork && !fechado(dom) && !fora(i, dom))
      out.push(e.name + ': trabalha no domingo ' + short(dom).slice(0, 5) + ' e de novo no domingo ' + short(date('domingo', 0)).slice(0, 5));
    const s = u.shifts[a.shift];
    if (!s || !s.end || a.offDays.includes('sábado') || fechado(sab) || fora(i, sab)) return;
    const sai = mins(s.end),
      entra = sundayPlan(w, e).st,
      desc = 1440 - sai + entra;
    if (desc < 660)
      out.push(e.name + ': sai às ' + time(sai) + ' no sábado ' + short(sab).slice(0, 5) + ' e entra às ' + time(entra) + ' no domingo ' + short(date('domingo', 0)).slice(0, 5) + ', só ' + Math.floor(desc / 60) + 'h' + pad(desc % 60) + ' de descanso (o mínimo é 11h)');
  });
  return out;
}

/* ===== desenho ===== */
function linhasAviso(l) {
  const M = 8;
  return l.slice(0, M).map((t) => '<p>• ' + escape(t) + '</p>').join('') + (l.length > M ? '<p>• e mais ' + (l.length - M) + '</p>' : '');
}
function renderAvisosSemana() {
  const tabs = document.getElementById('periodTabs');
  if (!tabs) return;
  let el = document.getElementById('avisosSemana');
  if (!el) {
    el = document.createElement('div');
    el.id = 'avisosSemana';
    tabs.after(el);
  }
  const wi = state.selectedWeek,
    mud = sector().weeks.map((_, k) => mudouDepoisDeImpressa(k) || []),
    outras = mud.map((l, k) => (l.length && k !== wi ? k : -1)).filter((k) => k >= 0),
    vir = wi === 0 ? avisosVirada() : [];
  let h = '';
  if (mud[wi] && mud[wi].length) {
    const imp = sector().impressoes[iso(date('domingo', wi))],
      em = new Date(imp.em);
    h += `<div class="dif-semana" id="avisoImpressa"><p><b>🖨 Esta semana mudou depois de impressa</b> (impressa em ${pad(em.getDate())}/${pad(em.getMonth() + 1)}, ${pad(em.getHours())}:${pad(em.getMinutes())}${imp.por ? ', por ' + escape(imp.por) : ''})</p>${linhasAviso(mud[wi])}<div class="dif-acoes"><button type="button" class="button outline" data-imp-nova>Imprimir de novo</button><button type="button" class="button outline" data-imp-ok>Já avisei a equipe</button></div></div>`;
  }
  if (outras.length)
    h += `<div class="dif-semana" id="avisoImpressaOutras"><p><b>🖨 ${mud[wi] && mud[wi].length ? 'Também mudou' : 'Mudou'} depois de impressa:</b> ${outras.map((k) => `<button type="button" class="link-btn" data-week="${k}">Semana ${k + 1}</button>`).join(' · ')}</p></div>`;
  if (vir.length)
    h += `<div class="dif-semana" id="avisoVirada"><p><b>Virada do ciclo: confira com a última semana do ciclo anterior</b></p>${linhasAviso(vir)}<p class="helper">É um aviso: não impede de imprimir e nada muda sozinho.</p></div>`;
  if (el.innerHTML !== h) el.innerHTML = h;
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('[data-imp-nova],[data-imp-ok]');
  if (!t) return;
  if (t.dataset.impNova !== undefined) return printFile();
  marcaImpressa([state.selectedWeek]);
  toast('Certo: o aviso só volta se a semana mudar de novo. A escala não mudou.', true);
});
afterRender.push(renderAvisosSemana);
