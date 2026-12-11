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
      const emps = [...w.employees].sort((a, b) => a.shift - b.shift || a.name.localeCompare(b.name, 'pt-BR'));
      const linhas = emps
        .map((e) => {
          const s = w.shifts[e.shift] || {};
          const aus = ausente(e, 'segunda', wi);
          return `<tr><td>${esc(e.name)}${cadTurno(e)}</td><td>${esc(s.name || '')}</td><td>${s.start || ''}–${s.end || ''}</td><td>${esc(offText(e))}</td></tr>`;
        })
        .join('');
      let ciclo = '';
      try {
        ciclo = resumoCiclo()
          .map((c) => `<tr><td>${esc(c.name)}</td><td>${c.domT}</td><td>${c.domF}</td><td>${c.folgas}</td><td>${c.dias}</td><td>${hm(c.min)}</td></tr>`)
          .join('');
      } catch (e) {}
      const cob = w.shifts.map((s, i) => `${esc(s.name)} ${s.start}: ${w.employees.filter((e) => e.shift === i).length}`).join(' · ');
      return { n: w.employees.length, pend, linhas, ciclo, cob, modelo: w.model };
    });
    if (!r) return '';
    const tag = r.pend.erro ? `<span class="vg-tag erro">${r.pend.erro} erro(s)</span>` : '';
    const tag2 = r.pend['atenção'] ? `<span class="vg-tag aten">${r.pend['atenção']} atenção</span>` : '';
    const ok = !r.pend.erro && !r.pend['atenção'] ? '<span class="vg-tag ok">sem pendências</span>' : '';
    return `<section class="vg-bloco"><div class="vg-cab"><h3>${esc(SECTORS[k])}</h3><span class="vg-meta">${r.n} colaboradoras · ${r.modelo}</span>${tag}${tag2}${ok}<button type="button" class="button outline" data-vg-abrir="${k}">Abrir setor</button></div>
      <p class="helper">${r.cob}</p>
      <div class="afd-scroll"><table class="afd-tbl"><thead><tr><th>Colaboradora</th><th>Turno</th><th>Horário</th><th>Folgas</th></tr></thead><tbody>${r.linhas}</tbody></table></div>
      <details><summary>Análise individual do ciclo (4 semanas)</summary><div class="afd-scroll"><table class="afd-tbl"><thead><tr><th>Colaboradora</th><th>Dom. trab.</th><th>Dom. folga</th><th>Folgas</th><th>Dias</th><th>Horas</th></tr></thead><tbody>${r.ciclo}</tbody></table></div></details></section>`;
  }

  /* build 268/269: imprimir a semana de todos os setores numa folha só, no MESMO padrão da "Escala semanal"
     (cabeçalho com a logo, faixa azul do grupo, Entrada/Almoço/Saída e as folgas com data). Sem o domingo. */
  function linhasSetor(k) {
    return como(k, () => {
      sector();
      const w = week(),
        wi = state.selectedWeek,
        dias = DAYS.map((d) => d[0]).filter((d) => d !== 'domingo'),
        emps = [...w.employees].filter((e) => e.name && !foraSemana(e, wi)).sort((a, b) => a.shift - b.shift || a.name.localeCompare(b.name, 'pt-BR'));
      const chip = (e, d) => {
        const lab = DAYS.find((x) => x[0] === d)[1].replace('.', '') + ' ' + short(date(d, wi)).slice(0, 5);
        if (closedDay(d, wi)) return `<span class="pc fer">${lab}</span>`;
        if (ausente(e, d, wi)) return `<span class="pc aus">${lab}</span>`;
        if (e.offDays.includes(d)) return `<span class="pc off">${lab}</span>`;
        return `<span class="pc">${lab}</span>`;
      };
      const posto = (e) => (hasPosts() ? POST_NAMES[e.station] || '' : '');
      const rows = emps.map((e) => {
        const s = w.shifts[e.shift] || {};
        return `<tr><td class="n">${esc(typeof formataNome === 'function' ? formataNome(e.name) : e.name)}</td><td>${esc(posto(e))}</td><td>${s.start || ''}</td><td>${s.lunchStart && s.lunchEnd ? s.lunchStart + '–' + s.lunchEnd : '—'}</td><td>${s.end || ''}</td><td><div class="pcs">${dias.map((d) => chip(e, d)).join('')}</div></td></tr>`;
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
    const blocos = ks.map((k) => ({ k, ...linhasSetor(k) })).filter((b) => b.n);
    const ini = date('segunda', wi),
      fim = date('sábado', wi);
    state.selectedWeek = orig;
    /* divide os setores em 2 colunas com quantidade de linhas parecida (na ordem do menu) */
    const total = blocos.reduce((t, b) => t + b.n + 1, 0);
    let acc = 0,
      corte = blocos.length;
    for (let x = 0; x < blocos.length; x++) {
      if (acc + (blocos[x].n + 1) / 2 >= total / 2) {
        corte = x + (acc + blocos[x].n + 1 - total / 2 < total / 2 - acc ? 1 : 0);
        break;
      }
      acc += blocos[x].n + 1;
    }
    corte = Math.max(1, Math.min(blocos.length, corte));
    const linhasMax = Math.max(blocos.slice(0, corte).reduce((t, b) => t + b.n + 1, 0), blocos.slice(corte).reduce((t, b) => t + b.n + 1, 0)),
      r = Math.max(3.6, Math.min(7, 158 / Math.max(1, linhasMax))),
      f = Math.max(6.2, Math.min(9, r * 1.55));
    const tab = (lista) =>
      `<table><thead><tr><th>Colaboradora</th><th>Posto</th><th>Entrada</th><th>Almoço</th><th>Saída</th><th>Folgas com data (seg. a sáb.)</th></tr></thead><tbody>${lista.map((b) => b.html).join('')}</tbody></table>`;
    const head = (base.match(/<head>[\s\S]*?<\/head>/) || [''])[0].replace(/<title>[\s\S]*?<\/title>/, '<title>Escala semanal · Todos os setores</title>'),
      ti = base.indexOf('<div class="top">'),
      tf = ti < 0 ? -1 : base.indexOf('<div class="title"', ti),
      topo = ti >= 0 && tf > ti ? base.slice(ti, tf) : '<div class="top"></div>';
    const extra = `<style>.page.todos{--f:${f.toFixed(2)}pt;--r:${r.toFixed(2)}mm}.todos .cols{display:grid;grid-template-columns:1fr 1fr;gap:5mm;align-items:start}.todos td,.todos th{padding:0 1.6mm}.todos th{height:5.5mm}.todos .pc{font-size:calc(var(--f)*.68);padding:.25mm 0}.todos .title{margin:2mm 0 2mm}</style>`;
    const html = `<!doctype html><html lang="pt-BR">${head.replace('</head>', extra + '</head>')}<body><section class="page todos">${topo}<div class="title">Escala semanal · Todos os setores<br>${short(ini)} a ${short(fim)}</div><div class="cols">${tab(blocos.slice(0, corte))}${tab(blocos.slice(corte))}</div><div class="leg"><b>Cores:</b><span><i class="pc off"></i>Folga</span><span><i class="pc aus"></i>Férias / atestado</span><span><i class="pc fer"></i>Feriado · loja fechada</span><span>Horários do turno da semana.</span></div></section></body></html>`;
    window.__ultimaImpressao = html;
    const fr = document.createElement('iframe');
    fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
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
    if (semana === null) semana = state.selectedWeek;
    state.selectedWeek = semana;
    const ks = Object.keys(SECTORS);
    const tabs = [0, 1, 2, 3].map((i) => `<button type="button" class="period-tab ${i === semana ? 'active' : ''}" data-vg-sem="${i}">Semana ${i + 1}<small>${range(i)}</small></button>`).join('');
    const el = document.createElement('div');
    el.id = 'vgOv';
    el.className = 'afd-ov vg-ov';
    el.innerHTML = `<div class="afd-box vg-box" role="dialog" aria-label="Todos os setores"><div class="afd-top"><h3>Todos os setores</h3><button type="button" class="button outline" id="vgImprime" title="A semana escolhida, com todos os setores, numa folha A4 deitada">🖨 Imprimir todos numa folha</button><button type="button" class="button outline" id="vgFecha">Fechar</button></div><div class="period-tabs vg-tabs">${tabs}</div>${ks.map(bloco).join('')}</div>`;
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
  /* captura antes do app.js, que trataria "__todos" como se fosse um setor */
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
  window.visaoGeral = { abre, fecha, imprimeTodos };
})();
