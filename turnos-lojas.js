/* build 312: aba "Todos os turnos" do Painel ADM — os turnos de todas as lojas, separados por setor, com quem está em cada um.
   Só leitura: lê as escalas das contas, calcula com as mesmas regras do app e não grava nada. Imprime (ou salva em PDF) em A4 em pé. */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const KEY = 'bd_turnos_contas'; /* contas que o administrador marcou ou desmarcou à mão: { id: true/false } */
  const PESADOS = ['planos', 'realizado', 'ciclos', 'ponto', 'confDia']; /* histórico e ponto: não entram na conta dos turnos */
  const PARADA = 14; /* dias sem mudança para avisar que a escala pode estar desatualizada */
  const pl = (n, um, varios) => n + ' ' + (n === 1 ? um : varios);
  const f = { semana: '', setor: '', nomes: true };
  let contas = [],
    linhas = {},
    abertas = new Set(),
    caixa = null,
    vez = 0;

  const leEscolha = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) || {};
    } catch (e) {
      return {};
    }
  };
  const gravaEscolha = (o) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(o));
    } catch (e) {}
  };
  const cidade = (u) => (window.cidadeInfo && window.cidadeInfo(u.cidade)) || null;
  const nomeLoja = (u) => (cidade(u) ? cidade(u).nome : u.nome || u.email);
  /* padrão: uma conta por cidade, a que foi mexida por último. Conta sem cidade (ex.: demonstração) começa desmarcada. */
  function padrao(us) {
    const melhor = {};
    us.forEach((u) => {
      if (!cidade(u) || !u.setores_salvos) return;
      const m = melhor[u.cidade];
      if (!m || String(u.ultima_edicao || '') > String(m.ultima_edicao || '')) melhor[u.cidade] = u;
    });
    return new Set(Object.values(melhor).map((u) => u.id));
  }
  function marcadas() {
    const p = padrao(contas),
      e = leEscolha();
    return contas.filter((u) => (e[u.id] === undefined ? p.has(u.id) : e[u.id]));
  }

  /* roda fn com os dados de outra conta no lugar dos da tela e devolve tudo como estava. Tem que ser síncrono: assim o salvamento
     automático (sync.js) nunca enxerga os dados trocados. */
  function comoConta(u, fn, deixa = []) {
    const antes = { state, cidade: window.cidadeConta, postos: { ...POST_NAMES }, mudo: toastMudo };
    toastMudo = true;
    try {
      state = newState();
      state.roster = {};
      window.cidadeConta = u.cidade || null;
      (linhas[u.id] || []).forEach((l) => {
        const d = l.dados || {};
        if (l.setor === '_config') {
          if (d.baseMonday) state.baseMonday = d.baseMonday;
          state.settings = clone(d.settings || {});
        } else if (state.sectors[l.setor] !== undefined) {
          const leve = {};
          Object.keys(d).forEach((k) => (!PESADOS.includes(k) || deixa.includes(k)) && (leve[k] = d[k]));
          const s = clone(leve),
            rs = s._roster;
          delete s._roster;
          state.sectors[l.setor] = s;
          const em = (s.weeks && s.weeks[0] && s.weeks[0].employees) || [];
          state.roster[l.setor] = Array.isArray(rs) && rs.length ? rs : em.map((e) => ({ name: e.name, restricted: !!e.restricted, station: e.station }));
        }
      });
      state.settings = { ...DEFAULTS, ...state.settings };
      return fn();
    } finally {
      state = antes.state;
      window.cidadeConta = antes.cidade;
      Object.keys(POST_NAMES).forEach((k) => delete POST_NAMES[k]);
      Object.assign(POST_NAMES, antes.postos);
      toastMudo = antes.mudo;
    }
  }
  const baseDe = (u) => {
    const c = (linhas[u.id] || []).find((l) => l.setor === '_config');
    return monday((c && c.dados && c.dados.baseMonday) || cicloPadraoAtual());
  };
  const semanaEm = (base, n) => {
    const d = new Date(base + 'T12:00:00');
    d.setDate(d.getDate() + n * 7);
    return iso(d);
  };
  const indice = (u, semana) => Math.round((new Date(semana + 'T12:00:00') - new Date(baseDe(u) + 'T12:00:00')) / (7 * 864e5));
  const dataBr = (s) => s.split('-').reverse().join('/');
  const periodo = (s) => {
    const d = new Date(s + 'T12:00:00');
    d.setDate(d.getDate() + 6);
    return dataBr(s) + ' a ' + dataBr(iso(d));
  };

  function domingoDe(w, wi, ativos) {
    const h = holiday(date('domingo', wi));
    if (h && h.closed) return 'loja fechada (' + h.name + ')';
    const n = ativos.filter((e) => worksOn(e, 'domingo', wi)).length,
      ts = turnosDomingo(w),
      sd = w.sunday,
      faixa = (a, b, alm) => a + ' às ' + b + (alm ? ' (almoço ' + alm + ')' : ' (sem intervalo)');
    const txt = ts
      ? ts
          .map((t, i) => {
            const m = turnoFerMin(t);
            return (t.nome || 'Turno ' + (i + 1)) + ': ' + faixa(t.ini, t.fim, m.alm && time(m.alm[0]) + '–' + time(m.alm[1]));
          })
          .join(' · ')
      : faixa(sd.start, sd.end, sd.mode === 'dia' && sd.lunchStart + '–' + sd.lunchEnd);
    return txt + ' · ' + pl(n, 'pessoa', 'pessoas');
  }
  function resumoSetor(k, wi) {
    state.selectedSector = k;
    state.selectedWeek = wi;
    normalize();
    const w = sector().weeks[wi],
      pp = porPosto(sector(), w),
      ps = postKeys(),
      gente = w.employees.filter((e) => e && e.name && !saiuDaSemana(e, wi)),
      ativos = gente.filter((e) => !foraSemana(e, wi)),
      nomes = (l) => l.map((e) => formataNome(e.name)).sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const turnos = w.shifts
      .map((s, i) => {
        const p = ativos.filter((e) => e.shift === i),
          grupos = ps.map((x) => ({ posto: POST_NAMES[x] || x, nomes: nomes(p.filter((e) => e.station === x)) })).filter((g) => g.nomes.length);
        return { nome: s.name, posto: pp && s.posto ? POST_NAMES[s.posto] || s.posto : '', chave: pp ? s.posto : '', ini: s.start, almoco: s.lunchStart && s.lunchEnd ? s.lunchStart + '–' + s.lunchEnd : '—', fim: s.end, n: p.length, grupos };
      })
      .filter((t) => t.n || !t.chave || ativos.some((e) => e.station === t.chave)); /* posto sem ninguém: o turno dele não entra */
    return { k, turnos, pessoas: ativos.length, domingo: domingoDe(w, wi, ativos), ausentes: nomes(gente.filter((e) => foraSemana(e, wi))) };
  }
  function resumoConta(u, semana) {
    const wi = indice(u, semana);
    if (wi < 0 || wi > 3) return { u, fora: true, setores: [] };
    return comoConta(u, () => {
      if (!state.settings.semanaDom) migraSemanaDomingo();
      const tem = new Set((linhas[u.id] || []).filter((l) => l.dados && l.dados.weeks).map((l) => l.setor));
      const setores = Object.keys(SECTORS)
        .filter((k) => tem.has(k) && (!u.setor || u.papel === 'admin' || u.papel === 'admin_loja' || u.setor === k))
        .map((k) => resumoSetor(k, wi));
      const feriados = DAYS.map((d) => ({ d, h: holiday(date(d[0], wi)) }))
        .filter((x) => x.h)
        .map((x) => dataBr(iso(date(x.d[0], wi))).slice(0, 5) + ' ' + x.h.name + (x.h.closed ? ' (loja fechada)' : ''));
      return { u, setores, feriados };
    });
  }

  const qtdTurnos = (s) => pl(s.turnos.length, 'turno', 'turnos'),
    qtdPessoas = (n) => pl(n, 'pessoa', 'pessoas');
  function parada(u) {
    if (!u.ultima_edicao) return '';
    const t = new Date(u.ultima_edicao);
    return (Date.now() - t) / 864e5 > PARADA ? 'sem mudanças desde ' + t.toLocaleDateString('pt-BR') : '';
  }
  function setorHtml(u, s) {
    return `<section class="tl-setor" id="tl-${esc(u.id)}-${s.k}"><h4>${esc(SECTORS[s.k])} <small>${qtdTurnos(s)} · ${qtdPessoas(s.pessoas)}</small></h4>
      <table class="tl-tab"><thead><tr><th>Turno</th><th>Entrada</th><th>Almoço</th><th>Saída</th><th>Pessoas</th>${f.nomes ? '<th>Quem</th>' : ''}</tr></thead><tbody>${s.turnos
        .map(
          (t) =>
            `<tr><td class="tl-n"><b>${esc(t.nome)}</b>${t.posto ? `<small>${esc(t.posto)}</small>` : ''}</td><td data-r="Entrada"><b>${esc(t.ini)}</b></td><td data-r="Almoço">${esc(t.almoco)}</td><td data-r="Saída"><b>${esc(t.fim)}</b></td><td data-r="Pessoas">${t.n}</td>${
              f.nomes ? `<td class="tl-q">${t.grupos.map((g) => `<p>${t.posto ? '' : `<b>${esc(g.posto)}:</b> `}${g.nomes.map(esc).join(', ')}</p>`).join('') || '<p class="tl-z">Ninguém nesta semana</p>'}</td>` : ''
            }</tr>`,
        )
        .join('')}</tbody></table>
      <p class="tl-pe"><b>Domingo:</b> ${esc(s.domingo)}</p>${s.ausentes.length ? `<p class="tl-pe"><b>Ausente a semana toda:</b> ${f.nomes ? s.ausentes.map(esc).join(', ') : s.ausentes.length}</p>` : ''}</section>`;
  }
  function lojaHtml(r) {
    const u = r.u,
      ss = r.setores.filter((s) => !f.setor || s.k === f.setor),
      velha = parada(u);
    return `<details class="tl-loja" data-tl-loja="${esc(u.id)}" ${abertas.has(u.id) ? 'open' : ''}><summary><b>${esc(nomeLoja(u))}</b><small>Conta de ${esc(u.nome || u.email)}</small>${velha ? `<span class="adm-tag red">${esc(velha)}</span>` : ''}</summary>
      <div class="tl-corpo">${r.erro ? `<p class="adm-vazio">Não consegui montar esta loja: ${esc(r.erro)}</p>` : r.fora ? '<p class="adm-vazio">Esta semana está fora do ciclo aberto nesta conta.</p>' : `${r.feriados.length ? `<p class="tl-pe"><b>Feriado na semana:</b> ${esc(r.feriados.join(' · '))}</p>` : ''}${ss.map((s) => setorHtml(u, s)).join('') || '<p class="adm-vazio">Sem escala salva.</p>'}`}
      <button type="button" class="button outline tl-abrir" data-abrir="${esc(u.id)}">Abrir dados desta conta</button></div></details>`;
  }
  function quadro(rs) {
    const ks = Object.keys(SECTORS).filter((k) => !f.setor || k === f.setor);
    return `<div class="tl-rola"><table class="tl-quadro"><thead><tr><th>Loja</th>${ks.map((k) => `<th>${esc(SECTORS[k])}</th>`).join('')}<th>Total</th></tr></thead><tbody>${rs
      .map((r) => {
        const ss = ks.map((k) => r.setores.find((s) => s.k === k));
        return `<tr><th>${esc(nomeLoja(r.u))}<small>${esc(r.u.nome || r.u.email)}</small></th>${ss
          .map((s) => `<td>${s ? `<button type="button" data-tl-ir="${esc(r.u.id)}" data-k="${s.k}"><b>${qtdTurnos(s)}</b><small>${qtdPessoas(s.pessoas)}</small></button>` : '—'}</td>`)
          .join('')}<td><b>${ss.reduce((n, s) => n + (s ? s.pessoas : 0), 0)}</b></td></tr>`;
      })
      .join('')}</tbody></table></div>`;
  }
  function semanas(us) {
    const hoje = monday(new Date()),
      l = new Set([hoje]);
    us.forEach((u) => [0, 1, 2, 3].forEach((n) => l.add(semanaEm(baseDe(u), n))));
    return [...l].sort().map((s) => ({ s, txt: periodo(s) + (s === hoje ? ' (atual)' : '') }));
  }
  function desenha() {
    const us = marcadas(),
      op = semanas(us);
    if (!op.some((o) => o.s === f.semana)) f.semana = monday(new Date());
    const rs = us.map((u) => {
      try {
        return resumoConta(u, f.semana);
      } catch (e) {
        return { u, erro: e.message, setores: [] };
      }
    });
    const ids = new Set(us.map((u) => u.id));
    caixa.innerHTML = `<div class="tl" id="tlFolha"><div class="tl-print"><h2>Turnos por loja e setor</h2></div>
      <p class="tl-sub">Semana de ${periodo(f.semana)} · gerado em ${new Date().toLocaleDateString('pt-BR')}</p>
      <div class="adm-filtros"><select id="tlSemana" aria-label="Semana">${op.map((o) => `<option value="${o.s}" ${o.s === f.semana ? 'selected' : ''}>${o.txt}</option>`).join('')}</select>
        <select id="tlSetor" aria-label="Setor"><option value="">Todos os setores</option>${Object.keys(SECTORS)
          .map((k) => `<option value="${k}" ${k === f.setor ? 'selected' : ''}>${esc(SECTORS[k])}</option>`)
          .join('')}</select>
        <label class="adm-chk"><input type="checkbox" id="tlNomes" ${f.nomes ? 'checked' : ''}> Mostrar nomes</label>
        <button type="button" class="button" id="tlImprimir" ${rs.length ? '' : 'disabled'}>🖨️ Imprimir ou salvar PDF</button></div>
      <details class="tl-contas" ${abertas.has('_contas') ? 'open' : ''}><summary>Contas no relatório: ${us.length} de ${contas.length}</summary><div>${contas
        .map((u) => `<label class="adm-chk"><input type="checkbox" data-tl-conta="${esc(u.id)}" ${ids.has(u.id) ? 'checked' : ''}> <span><b>${esc(nomeLoja(u))}</b>${cidade(u) ? ' · ' + esc(u.nome || u.email) : ''}${parada(u) ? ` <small>(${esc(parada(u))})</small>` : ''}</span></label>`)
        .join('')}</div><p class="adm-ajuda">Cidade com mais de uma conta: vale a que foi mexida por último, até você marcar outra.</p></details>
      ${rs.length ? quadro(rs) + rs.map(lojaHtml).join('') : '<p class="adm-vazio">Nenhuma conta marcada.</p>'}
      <p class="adm-ajuda">Os horários valem de segunda a sábado; o domingo aparece embaixo de cada setor. Quem está ausente a semana toda não entra na contagem. Esta tela é só para consulta.</p></div>`;
    liga();
  }
  function liga() {
    const q = (s) => caixa.querySelector(s);
    q('#tlSemana').onchange = (e) => ((f.semana = e.target.value), desenha());
    q('#tlSetor').onchange = (e) => ((f.setor = e.target.value), desenha());
    q('#tlNomes').onchange = (e) => ((f.nomes = e.target.checked), desenha());
    q('#tlImprimir').onclick = imprime;
    q('.tl-contas').ontoggle = (e) => (e.target.open ? abertas.add('_contas') : abertas.delete('_contas'));
    caixa.querySelectorAll('[data-tl-conta]').forEach(
      (c) =>
        (c.onchange = () => {
          gravaEscolha({ ...leEscolha(), [c.dataset.tlConta]: c.checked });
          desenha();
        }),
    );
    caixa.querySelectorAll('[data-tl-loja]').forEach((d) => (d.ontoggle = () => !document.body.classList.contains('imprimindo-turnos') && (d.open ? abertas.add(d.dataset.tlLoja) : abertas.delete(d.dataset.tlLoja))));
    caixa.querySelectorAll('[data-tl-ir]').forEach(
      (b) =>
        (b.onclick = () => {
          const s = document.getElementById('tl-' + b.dataset.tlIr + '-' + b.dataset.k);
          if (!s) return;
          s.closest('details').open = true;
          s.scrollIntoView({ block: 'start', behavior: 'smooth' });
        }),
    );
  }

  /* folha A4 em pé: quadro geral e depois cada loja começando em página própria */
  let desfaz = null;
  function imprime() {
    if (desfaz) desfaz();
    const st = document.createElement('style'),
      titulo = document.title,
      fechadas = [...caixa.querySelectorAll('.tl-loja:not([open])')];
    st.id = 'tlPrintPage';
    st.textContent = '@page{size:A4 portrait;margin:10mm}';
    document.head.appendChild(st);
    document.body.classList.add('imprimindo-turnos');
    document.title = 'turnos-por-loja-' + f.semana; /* nome sugerido do PDF */
    fechadas.forEach((d) => (d.open = true));
    desfaz = () => {
      desfaz = null;
      window.removeEventListener('afterprint', fim);
      fechadas.forEach((d) => (d.open = false));
      document.title = titulo;
      st.remove();
      /* o "toggle" das lojas chega depois: só então volta a lembrar quais estão abertas */
      setTimeout(() => desfaz || document.body.classList.remove('imprimindo-turnos'), 100);
    };
    const fim = () => desfaz && desfaz();
    window.addEventListener('afterprint', fim);
    window.print();
    /* no celular o print() volta antes de a folha ficar pronta, por isso a espera longa quando não vem o "afterprint" */
    setTimeout(fim, 60000);
  }

  /* chamada pelo admin.js: box = onde desenhar, lista = contas, ativa() = a aba ainda está aberta? */
  async function mostra(box, sb, lista, ativa) {
    const minha = ++vez;
    caixa = box;
    contas = lista.filter((u) => !u.bloqueado).sort((a, b) => (cidade(a) ? 0 : 1) - (cidade(b) ? 0 : 1) || nomeLoja(a).localeCompare(nomeLoja(b), 'pt-BR') || String(a.nome).localeCompare(String(b.nome), 'pt-BR'));
    box.innerHTML = '<p class="adm-vazio">Carregando os turnos das lojas…</p>';
    try {
      const { data, error } = await sb
        .from('escalas')
        .select('*')
        .in(
          'dono',
          contas.map((u) => u.id),
        );
      if (error) throw error;
      if (minha !== vez || !ativa()) return;
      linhas = {};
      (data || []).forEach((l) => (linhas[l.dono] = linhas[l.dono] || []).push(l));
      desenha();
    } catch (e) {
      if (minha === vez && ativa()) box.innerHTML = '<p class="adm-vazio">Não foi possível carregar os turnos: ' + esc(e.message) + '</p>';
    }
  }
  /* ===== build 339: "Como está cada loja" (aba Resumo do Painel ADM). Só leitura.
     hoje: o ciclo que tem o dia de hoje; prox: o seguinte. erros: nas semanas desses dois ciclos que ainda não acabaram. ===== */
  function situacaoConta(u) {
    const hoje = iso(new Date()),
      base = baseDe(u),
      iniHoje = addDias(base, 28 * Math.floor(Math.round((new Date(hoje + 'T12:00:00') - new Date(base + 'T12:00:00')) / 864e5) / 28)),
      iniProx = addDias(iniHoje, 28),
      deVerdade = (l) => (l || []).some((x) => x && x.name && !/^colaboradora \d+$/i.test(x.name)),
      emUso = (linhas[u.id] || []).filter((l) => SECTORS[l.setor] && l.dados && l.dados.weeks && l.dados.weeks.length && (deVerdade(l.dados._roster) || l.dados.weeks.some((w) => deVerdade(w.employees)))),
      semanas = (d, ini) => (ini === base ? d.weeks : ((d.ciclos || []).find((c) => c.inicio === ini) || {}).semanas || (d.planos && d.planos[ini]) || null);
    if (!emUso.length) return { vazia: true };
    const deHoje = emUso.map((l) => semanas(l.dados, iniHoje)).filter(Boolean),
      travas = deHoje.flat().map((w) => !!(w && w.travada)),
      faltam = emUso.filter((l) => !semanas(l.dados, iniProx)).map((l) => SECTORS[l.setor]);
    const erros = comoConta(
      u,
      () => {
        if (!state.settings.semanaDom) migraSemanaDomingo();
        let n = 0;
        [iniHoje, iniProx].forEach((ini) =>
          noCicloDe(ini, () => {
            emUso.forEach((l) => {
              if (ini !== base && !((l.dados.ciclos || []).some((c) => c.inicio === ini))) return;
              state.selectedSector = l.setor;
              state.selectedWeek = 0;
              normalize();
              n += errosUnicos(errosPorSemana().map((e, wi) => (iso(date('sábado', wi)) < hoje ? [] : e))).flat().length;
            });
          }),
        );
        return n;
      },
      ['ciclos'],
    );
    return {
      hoje: !deHoje.length ? 'sem' : travas.every(Boolean) ? 'fechado' : travas.some(Boolean) ? 'parte' : 'aberto',
      setores: emUso.length,
      faltam,
      dias: Math.round((new Date(iniProx + 'T12:00:00') - new Date(hoje + 'T12:00:00')) / 864e5),
      erros,
    };
  }
  /* carrega as escalas e entrega a situação de cada conta, uma por vez, para a tela não travar */
  async function situacao(sb, lista, ativa, entrega) {
    const minha = ++vez,
      { data, error } = await sb.from('escalas').select('*').in('dono', lista.map((u) => u.id));
    if (error) throw error;
    if (minha !== vez || !ativa()) return;
    linhas = {};
    (data || []).forEach((l) => (linhas[l.dono] = linhas[l.dono] || []).push(l));
    for (const u of lista) {
      await new Promise((r) => setTimeout(r, 0));
      if (minha !== vez || !ativa()) return;
      let s;
      try {
        s = situacaoConta(u);
      } catch (e) {
        console.warn(e);
        s = { falhou: true };
      }
      entrega(u, s);
    }
  }
  window.turnosLojas = { mostra, situacao };
})();
