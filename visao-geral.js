/* Visão geral: todas as setores de uma vez (escala da semana, pendências e resumo do ciclo de cada setor).
   Abre pela opção "Todos os setores" do seletor de setor. Clicar em "Abrir setor" ou trocar o setor aqui muda o setor ativo. */
(function () {
  const sel = document.getElementById('sectorSelect');
  if (!sel) return;
  const OPT = '__todos';
  const o = document.createElement('option');
  o.value = OPT;
  o.textContent = '★ Todos os setores (visão geral)';
  sel.insertBefore(o, sel.firstChild);
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let semana = null;

  /* roda fn com o setor k como ativo e volta ao setor de antes */
  function como(k, fn) {
    const orig = state.selectedSector;
    state.selectedSector = k;
    try {
      return fn();
    } catch (e) {
      return null;
    } finally {
      state.selectedSector = orig;
    }
  }

  function bloco(k) {
    const r = como(k, () => {
      sector();
      const w = week(),
        wi = state.selectedWeek;
      let pend = { erro: 0, atenção: 0 };
      try {
        compliance().forEach((x) => {
          if (pend[x.level] !== undefined) pend[x.level]++;
        });
      } catch (e) {}
      const emps = [...w.employees].filter((e) => !(typeof saiuDaSemana === 'function' && saiuDaSemana(e, wi))).sort((a, b) => a.shift - b.shift || a.name.localeCompare(b.name, 'pt-BR'));
      const linhas = emps
        .map((e) => {
          const s = w.shifts[e.shift] || {};
          const aus = ausente(e, 'segunda', wi);
          return `<tr><td class="vg-nome">${esc(e.name)}${cadTurno(e)}</td><td>${esc(s.name || '')}</td><td>${s.start || ''}–${s.end || ''}</td><td>${esc(offText(e))}</td></tr>`;
        })
        .join('');
      let ciclo = '';
      try {
        ciclo = resumoCiclo()
          .map((c) => `<tr><td>${esc(c.name)}</td><td>${c.domT}</td><td>${c.domF}</td><td>${c.folgas}</td><td>${c.dias}</td><td>${hm(c.min)}</td></tr>`)
          .join('');
      } catch (e) {}
      const cob = w.shifts.map((s, i) => `${esc(s.name)} ${s.start}: ${emps.filter((e) => e.shift === i).length}`).join(' · ');
      return { n: emps.length, pend, linhas, ciclo, cob, modelo: w.model };
    });
    if (!r) return '';
    const tag = r.pend.erro ? `<span class="vg-tag erro">${r.pend.erro} erro${r.pend.erro === 1 ? '' : 's'} de lei</span>` : '';
    const tag2 = r.pend['atenção'] ? `<span class="vg-tag aten">${r.pend['atenção']} atenção</span>` : '';
    const ok = !r.pend.erro && !r.pend['atenção'] ? '<span class="vg-tag ok">sem pendências</span>' : '';
    return `<section class="vg-bloco"><div class="vg-cab"><h3>${esc(SECTORS[k])}</h3><span class="vg-meta">${r.n} colaboradora${r.n === 1 ? '' : 's'} · ${r.modelo}</span>${tag}${tag2}${ok}<button type="button" class="button outline" data-vg-abrir="${k}">Abrir setor</button></div>
      <p class="helper">${r.cob}</p>
      <div class="afd-scroll"><table class="afd-tbl vg-escala"><thead><tr><th>Colaboradora</th><th>Turno</th><th>Horário</th><th>Folgas</th></tr></thead><tbody>${r.linhas}</tbody></table></div>
      <details><summary>Análise individual do ciclo (4 semanas)</summary><div class="afd-scroll"><table class="afd-tbl"><thead><tr><th>Colaboradora</th><th>Dom. trab.</th><th>Dom. folga</th><th>Folgas</th><th>Dias</th><th>Horas</th></tr></thead><tbody>${r.ciclo}</tbody></table></div></details></section>`;
  }

  /* build 268/269: imprimir a semana de todos os setores numa folha só, no MESMO padrão da "Escala semanal"
     (cabeçalho com a logo, faixa azul do grupo, Entrada/Almoço/Saída e as folgas com data). Build 281: as folgas com data incluem o domingo (trabalhado ou de folga), igual à Escala semanal. */
  function linhasSetor(k) {
    return como(k, () => {
      sector();
      const w = week(),
        wi = state.selectedWeek,
        emps = [...w.employees].filter((e) => e.name && !foraSemana(e, wi)).sort((a, b) => a.shift - b.shift || a.name.localeCompare(b.name, 'pt-BR'));
      const posto = (e) => (hasPosts() ? POST_NAMES[e.station] || '' : '');
      const rows = emps.map((e) => {
        const s = w.shifts[e.shift] || {};
        return `<tr><td class="n">${esc(typeof formataNome === 'function' ? formataNome(e.name) : e.name)}</td><td>${esc(posto(e))}</td><td>${s.start || ''}</td><td>${s.lunchStart && s.lunchEnd ? s.lunchStart + '–' + s.lunchEnd : '—'}</td><td>${s.end || ''}</td><td>${chipsPrint(e)}</td></tr>`;
      });
      return { n: emps.length, html: `<tr class="grp"><td colspan="6">${esc(SECTORS[k])} · ${emps.length} pessoa${emps.length === 1 ? '' : 's'}</td></tr>` + rows.join('') };
    }) || { n: 0, html: '' };
  }
  async function imprimeTodos() {
    const ks = Object.keys(SECTORS),
      wi = semana === null ? state.selectedWeek : semana,
      orig = state.selectedWeek;
    state.selectedWeek = wi;
    let base = '';
    try {
      base = await buildPrintHtml(false);
    } catch (e) {}
    /* build 344: setor que a loja não usa (só "Colaboradora 1", sem nome) não vai para o papel */
    const emUso = ks.filter((k) => {
      const l = ((state.sectors[k] && state.sectors[k].weeks[wi]) || {}).employees || [];
      return l.length > 1 || l.some((e) => e.name && !/^colaboradora \d+$/i.test(e.name));
    });
    const blocos = (emUso.length ? emUso : ks).map((k) => ({ k, ...linhasSetor(k) })).filter((b) => b.n);
    const ini = date('domingo', wi),
      fim = date('sábado', wi);
    state.selectedWeek = orig;
    /* build 270: uma coluna só, na largura da folha, um setor embaixo do outro; se não couber, continua na folha seguinte
       (o cabeçalho da tabela se repete e a faixa do setor não fica sozinha no fim da folha) */
    const tab = (lista) =>
      `<table><thead><tr><th style="width:24%">Colaboradora</th><th style="width:11%">Posto</th><th style="width:7%">Entrada</th><th style="width:11%">Almoço</th><th style="width:7%">Saída</th><th>Folgas com data</th></tr></thead><tbody>${lista.map((b) => b.html).join('')}</tbody></table>`;
    const head = (base.match(/<head>[\s\S]*?<\/head>/) || [''])[0].replace(/<title>[\s\S]*?<\/title>/, '<title>Escala semanal · Todos os setores' + (typeof cidadeNome === 'function' && cidadeNome() ? ' · ' + cidadeNome() : '') + '</title>'),
      ti = base.indexOf('<div class="top">'),
      tf = ti < 0 ? -1 : base.indexOf('<div class="title"', ti),
      topo = ti >= 0 && tf > ti ? base.slice(ti, tf) : '<div class="top"></div>';
    const extra = `<style>.page.todos{--f:10pt;--r:6.6mm}.todos thead{display:table-header-group}.todos tr{break-inside:avoid;page-break-inside:avoid}.todos tr.grp{break-after:avoid;page-break-after:avoid}.todos tr.grp td{font-size:9pt;padding:1.4mm 2mm}.todos .pc{font-size:calc(var(--f)*.7);padding:.5mm 0}.todos .title{margin:3mm 0 3mm}</style>`;
    const html = `<!doctype html><html lang="pt-BR">${head.replace('</head>', extra + '</head>')}<body><section class="page todos">${topo}<div class="title">Escala semanal · Todos os setores${typeof cidadeNome === 'function' && cidadeNome() ? ' · ' + cidadeNome() : ''}<br>${short(ini)} a ${short(fim)}</div>${tab(blocos)}<div class="leg"><b>Cores:</b><span><i class="pc off"></i>Folga</span><span><i class="pc dom-work"></i>Domingo trabalhado</span><span><i class="pc aus"></i>Férias / atestado</span><span><i class="pc fer"></i>Feriado · loja fechada</span><span><i class="pc fer-ab"></i>Feriado comum</span><span>Horários do turno da semana.</span></div></section></body></html>`;
    window.__ultimaImpressao = html;
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
    document.body.appendChild(fr);
    fr.contentDocument.open();
    fr.contentDocument.write(html);
    fr.contentDocument.close();
    setTimeout(() => {
      try {
        fr.contentWindow.focus();
        fr.contentWindow.print();
      } catch (e) {}
      setTimeout(() => fr.remove(), 60000);
    }, 400);
  }
  function fecha() {
    const x = document.getElementById('vgOv');
    if (x) x.remove();
  }
  function abre() {
    fecha();
    const naTela = state.selectedWeek;
    if (semana === null) semana = naTela;
    state.selectedWeek = semana;
    const ks = Object.keys(SECTORS);
    const tabs = [0, 1, 2, 3].map((i) => `<button type="button" class="period-tab ${i === semana ? 'active' : ''}" data-vg-sem="${i}">Semana ${i + 1}<small>${range(i)}</small></button>`).join('');
    const el = document.createElement('div');
    el.id = 'vgOv';
    el.className = 'afd-ov vg-ov';
    el.innerHTML = `<div class="afd-box vg-box" role="dialog" aria-label="Todos os setores"><div class="afd-top"><h3>Todos os setores</h3><button type="button" class="button outline" id="vgImprime" title="A semana escolhida, com todos os setores, em folha A4 deitada, um setor embaixo do outro">🖨 Imprimir todos os setores</button><button type="button" class="button outline" id="vgFecha">Fechar</button></div><div class="period-tabs vg-tabs">${tabs}</div>${ks.map(bloco).join('')}</div>`;
    /* build 337: a semana da tela atrás não muda (ao fechar, a tela mostrava uma semana e as edições iam para outra) */
    state.selectedWeek = naTela;
    document.body.appendChild(el);
    el.addEventListener('click', (ev) => {
      const t = ev.target;
      if (t === el || t.id === 'vgFecha') return fecha();
      if (t.closest && t.closest('#vgImprime')) return imprimeTodos();
      const s = t.closest && t.closest('[data-vg-sem]');
      if (s) {
        semana = +s.dataset.vgSem;
        return abre();
      }
      const a = t.closest && t.closest('[data-vg-abrir]');
      if (a) {
        state.selectedSector = a.dataset.vgAbrir;
        state.selectedWeek = semana;
        fecha();
        render();
        window.scrollTo(0, 0);
      }
    });
  }
  /* captura antes dos arquivos js/ do app, que trataria "__todos" como se fosse um setor */
  document.addEventListener(
    'change',
    (ev) => {
      if (ev.target.id !== 'sectorSelect' || ev.target.value !== OPT) return;
      ev.stopImmediatePropagation();
      ev.target.value = state.selectedSector;
      semana = null;
      abre();
    },
    true,
  );
  /* build 346: Esc fecha, como nas outras janelas */
  document.addEventListener('keydown', (ev) => {
    if (ev.key === 'Escape' && document.getElementById('vgOv') && !document.querySelector('.ask-overlay')) fecha();
  });
  window.visaoGeral = { abre, fecha, imprimeTodos };
})();
