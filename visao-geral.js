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

  /* build 268: imprimir a semana de todos os setores numa folha só (A4 deitada, setores em 2 colunas) */
  function folhaSetor(k) {
    return como(k, () => {
      sector();
      const w = week(),
        wi = state.selectedWeek,
        dias = DAYS.map((d) => d[0]),
        emps = [...w.employees].filter((e) => e.name && !foraSemana(e, wi)).sort((a, b) => a.shift - b.shift || a.name.localeCompare(b.name, 'pt-BR'));
      const cel = (e, d) => {
        if (closedDay(d, wi)) return '<td class="f-fe">—</td>';
        if (ausente(e, d, wi)) return '<td class="f-au">Fér</td>';
        const trab = d === 'domingo' ? e.sundayWork : !e.offDays.includes(d);
        return trab ? '<td>✓</td>' : '<td class="f-fo">F</td>';
      };
      const linhas = emps
        .map((e) => {
          const s = w.shifts[e.shift] || {};
          return `<tr><td class="f-n">${esc(formataNome ? formataNome(e.name) : e.name)}</td><td class="f-t">${esc((s.name || '').replace(' turno', 'º').replace('ºº', 'º'))} ${s.start || ''}–${s.end || ''}</td>${dias.map((d) => cel(e, d)).join('')}</tr>`;
        })
        .join('');
      const tot = dias.map((d) => (closedDay(d, wi) ? '—' : emps.filter((e) => !ausente(e, d, wi) && (d === 'domingo' ? e.sundayWork : !e.offDays.includes(d))).length));
      return `<section class="f-set"><h2>${esc(SECTORS[k])} <small>${emps.length} pessoas · ${w.model}</small></h2><table><thead><tr><th class="f-n">Nome</th><th class="f-t">Turno</th>${DAYS.map((d) => `<th>${d[1].replace('.', '')}<br>${short(date(d[0], wi)).slice(0, 5)}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody><tfoot><tr><td colspan="2">Trabalhando</td>${tot.map((n) => `<td>${n}</td>`).join('')}</tr></tfoot></table></section>`;
    }) || '';
  }
  async function imprimeTodos() {
    const ks = Object.keys(SECTORS),
      wi = semana === null ? state.selectedWeek : semana,
      orig = state.selectedWeek;
    state.selectedWeek = wi;
    let logo = '';
    try {
      logo = typeof logoWebData === 'function' ? await logoWebData() : '';
    } catch (e) {}
    const corpo = ks.map(folhaSetor).join('');
    const tit = 'Escala de todos os setores · Semana ' + (wi + 1) + ' (' + range(wi) + ')';
    state.selectedWeek = orig;
    const css = `@page{size:A4 landscape;margin:7mm}*{box-sizing:border-box}body{margin:0;font:7.6pt/1.2 Arial,Helvetica,sans-serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.f-top{display:flex;align-items:center;gap:10px;border-bottom:2px solid #173766;padding-bottom:4px;margin-bottom:5px}.f-top img{height:26px}.f-top h1{font-size:12pt;margin:0;color:#173766}.f-top p{margin:0;color:#555}
.f-cols{column-count:2;column-gap:7mm}.f-set{break-inside:avoid;margin:0 0 5px}.f-set h2{font-size:9pt;margin:0 0 2px;color:#173766}.f-set h2 small{font-weight:400;color:#666;font-size:7pt}
table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #c9d2e0;padding:1px 2px;text-align:center;white-space:nowrap;overflow:hidden}th{background:#eef2f8;color:#173766;font-size:6.8pt}
.f-n{width:31%;text-align:left}.f-t{width:21%;text-align:left;font-size:6.8pt}td.f-fo{background:#fde68a;font-weight:700}td.f-au{background:#e0e7ff}td.f-fe{background:#f3f4f6;color:#999}tfoot td{font-weight:700;background:#f8fafc}
.f-leg{margin-top:3px;font-size:6.8pt;color:#555}`;
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(tit)}</title><style>${css}</style></head><body><div class="f-top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${esc(tit)}</h1><p>Impresso em ${new Date().toLocaleString('pt-BR')}</p></div></div><div class="f-cols">${corpo}</div><p class="f-leg">✓ trabalha · <b>F</b> folga · Fér férias/atestado · — loja fechada. Horário = turno da semana (o domingo tem o horário do domingo).</p></body></html>`;
    window.__ultimaImpressao = html;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    document.body.appendChild(f);
    f.contentDocument.open();
    f.contentDocument.write(html);
    f.contentDocument.close();
    setTimeout(() => {
      try {
        f.contentWindow.focus();
        f.contentWindow.print();
      } catch (e) {}
      setTimeout(() => f.remove(), 60000);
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
