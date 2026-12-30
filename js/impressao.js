/* impressao.js — impressão e WhatsApp
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* ===== baixar a escala (semana + domingo) em arquivo para imprimir ===== */
/* ===== impressão: UM só documento (mesmo HTML/CSS) usado pelos dois botões; tela = papel ===== */
/* build 340: o verde cheio é "loja fechada" ou, quando a loja abre em horário especial, "escala do feriado" (a folha dizia fechada nos dois) */
function legendaFeriado() {
  const aberto = DAYS.some((d) => feriadoAberto(date(d[0]))),
    fechado = DAYS.some((d) => closedDay(d[0]) && !feriadoAberto(date(d[0])));
  const txt = !aberto ? 'Feriado · loja fechada' : fechado ? 'Feriado · loja fechada ou com escala própria' : 'Feriado · loja aberta com escala própria';
  return `<span><i class="pc fer"></i>${txt}</span>`;
}
async function buildPrintHtml(autoPrint) {
  const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]),
    name = SECTORS[state.selectedSector],
    posts = hasPosts();
  let logo = '';
  try {
    const r = await fetch('logo.png'),
      b = await r.blob();
    logo = await new Promise((ok) => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.onerror = () => ok('');
      f.readAsDataURL(b);
    });
  } catch (e) {}
  const year = (h) => h.replace(/(\d{1,2}\/\d{1,2})\/\d{2}(?!\d)/g, '$1');
  /* build 364: a marca "(férias)" é só da tela; no papel as férias já saem na coluna das folgas */
  const nomeSemMarca = (td) => { const c = td.cloneNode(true); c.querySelectorAll('.fer-marca').forEach((x) => x.remove()); return c.textContent.trim(); };
  const cells = (tr, drop) => [...tr.children].filter((c, k) => !drop.includes(k));
  /* semana: colaboradora, posto, entrada, almoço, saída, folgas (sem Turno e sem Limite c/ extras) */
  const nRows = week().employees.length;
  const wrowsRaw = [...document.querySelectorAll('#scheduleTable tbody tr:not(.grp)')].map((tr) => {
    const c = [...tr.children];
    c.splice(c.length - 1, 1);
    c.splice(1, 1);
    const cells2 = c.map((td, k) => {
      const v = td.dataset.print !== undefined ? td.dataset.print : td.innerHTML;
      if (k === c.length - 1 && td.dataset.ei !== undefined && week().employees[+td.dataset.ei]) return chipsPrint(week().employees[+td.dataset.ei], nRows > 14);
      return k === c.length - 1 ? year(v) : k === 0 ? (tr.classList.contains('aus-row') ? '<span style="color:#b91c1c">' + esc(nomeSemMarca(td)) + '</span>' : esc(nomeSemMarca(td))) : v;
    });
    const last = c[c.length - 1];
    cells2.ei = last && last.dataset.ei !== undefined ? +last.dataset.ei : -1;
    return cells2;
  });
  /* ordem da impressão: 1º por posto (todo mundo do posto junto), 2º por horário de entrada, depois nome; cada posto com uma faixa de título */
  const postOrder = (k) => {
    const i = postKeys().indexOf(k);
    return i < 0 ? 99 : i;
  };
  const ordena = (rows, wk) => {
    const emps = week().employees,
      key = (r) => {
        const e = emps[r.ei];
        if (!e) return [99, 9999, ''];
        const s = week().shifts[e.shift];
        /* quem está de férias/atestado a semana inteira fica no fim do próprio posto */
        return [(posts ? postOrder(e.station) : 0) * 2 + (foraSemana(e) ? 1 : 0), s ? mins(s.start) * 2000 + mins(s.lunchStart || '00:00') : 9999 * 2000, e.name];
      };
    const out = [...rows].sort((x, y) => {
      const p = key(x),
        q = key(y);
      return p[0] - q[0] || p[1] - q[1] || String(p[2]).localeCompare(String(q[2]), 'pt-BR');
    });
    if (!posts) return out;
    const res = [];
    let atual = null;
    out.forEach((r) => {
      const e = emps[r.ei],
        k = e ? e.station : null;
      if (k !== atual) {
        atual = k;
        const n = out.filter((x) => emps[x.ei] && emps[x.ei].station === k && !foraSemana(emps[x.ei])).length;
        res.push({ grupo: (k && POST_NAMES[k] ? POST_NAMES[k] : 'Sem posto') + ' · ' + n + (n === 1 ? ' pessoa' : ' pessoas') });
      }
      res.push(r);
    });
    return res;
  };
  const wrows = ordena(wrowsRaw);
  const whead = ['Colaboradora', posts ? 'Posto' : null, 'Entrada', 'Almoço', 'Saída', 'Folgas com data'].filter(
    Boolean,
  );
  const srowsN = sundayWorkers().length;
  const srowsRaw = [...document.querySelectorAll('#sundaySchedule tbody tr')]
    .map((tr) => {
      const c = [...tr.children].filter((td) => !td.classList.contains('sun-rem')); // o botão Remover não vai para o papel
      if (c.length < 3) return null;
      c.splice(1, 1);
      const row = c.map((td, k) => (k === 0 ? esc(td.textContent.trim()) : td.innerHTML)),
        ee = week().employees[+tr.dataset.ei];
      row.push(ee ? chipsPrint(ee, srowsN > 14) : '');
      row.ei = ee ? week().employees.indexOf(ee) : -1;
      return row;
    })
    .filter(Boolean);
  let srows = ordena(srowsRaw);
  let shead = ['Colaboradora', posts ? 'Posto' : null, 'Entrada', 'Intervalo', 'Saída', 'Folgas com data'].filter(Boolean);
  /* coluna Intervalo só aparece se alguém tiver intervalo no domingo */
  const ii = shead.indexOf('Intervalo'),
    semInt = srows.every((r) => r.grupo || !String(r[ii] || '').replace(/<[^>]*>/g, '').replace(/[—\-\s]/g, ''));
  if (semInt) {
    shead = shead.filter((_, k) => k !== ii);
    srows = srows.map((r) => {
      if (r.grupo) return r;
      const n = r.filter((_, k) => k !== ii);
      n.ei = r.ei;
      return n;
    });
  }
  /* domingo com vários turnos: coluna Turno com o nome do turno de cada pessoa */
  const dtp = turnosDomingo();
  if (dtp && dtp.length) {
    shead.splice(1, 0, 'Turno');
    srows = srows.map((r) => {
      if (r.grupo) return r;
      const ee = week().employees[r.ei],
        t = ee ? dtp[turnoDomDe(ee.name)] : null,
        n = r.slice();
      n.splice(1, 0, t ? esc(t.nome) : '—');
      n.ei = r.ei;
      return n;
    });
  }
  const wm = printMetrics(wrows.length, 126, 11, 14),
    smFit = printMetrics(srows.length + 1, 150, 11, 14),
    /* o domingo usa o mesmo tamanho de letra e de linha da semana (só diminui se tiver mais gente que a semana) */
    sm = smFit.font < wm.font ? smFit : wm;
  const wid = posts ? [17, 21, 8, 12, 8, 34] : [24, 10, 15, 10, 41],
    sid0 = semInt ? (posts ? [17, 21, 8, 8, 46] : [24, 15, 10, 51]) : wid,
    sid = dtp && dtp.length ? [sid0[0] - 3, 12, ...sid0.slice(1, -1), sid0[sid0.length - 1] - 9] : sid0;
  const table = (head, rows, m, widths, cls) =>
    `<table class="${cls}" style="--f:${m.font}pt;--r:${m.row}mm"><thead><tr>${head.map((h, k) => `<th style="width:${widths[k] || 'auto'}%">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => (r.grupo ? `<tr class="grp"><td colspan="${head.length}">${esc(r.grupo)}</td></tr>` : `<tr>${r.map((v, k) => `<td${k === 0 ? ' class="n"' : ''}>${v}</td>`).join('')}</tr>`)).join('') || `<tr><td colspan="${head.length}">Nenhuma colaboradora programada para este domingo.</td></tr>`}</tbody></table>`;
  const img = logo ? `<img src="${logo}" alt="">` : '';
  const css = `@page{size:A4 landscape;margin:8mm}tr.grp td{background:#173766;color:#fff;font-weight:700;font-size:calc(var(--f) * .85);text-transform:uppercase;letter-spacing:.4px;padding:1mm 2mm;height:auto}*{box-sizing:border-box}html{background:#e9ecef}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111}.page{width:281mm;margin:0 auto 6mm;background:#fff;padding:0;break-after:page}.page:last-child{break-after:auto;margin-bottom:0}.top{display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:10px;border-bottom:2px solid #f7c82c;padding:0 0 3mm;margin:0 0 3mm}.top img{height:11mm}.brand{display:flex;align-items:center;gap:8px}.brand b{display:block;color:#ba2025;font-size:15px;line-height:1.1}.brand small{display:block;color:#173766;font-size:8px;letter-spacing:.6px;font-weight:bold;margin-top:3px}.brand .s{color:#173766;font-size:15px}.mid{grid-column:2;text-align:center;font-weight:bold;font-size:15px}.title{text-align:center;color:#173766;font-weight:bold;font-size:15px;line-height:1.5;margin:6mm 0 3mm}table{width:100%;border-collapse:collapse;white-space:nowrap}th{background:#f3f5f8;color:#173766;text-align:left;font-size:calc(var(--f)*.75);text-transform:uppercase;letter-spacing:.3px;height:8mm;padding:0 8px}td{height:var(--r);font-size:var(--f);padding:0 8px;border-bottom:1px solid #d9dde3;vertical-align:middle}td.n{font-weight:bold}.swap-note{font-weight:bold;color:#b00020}.pcs{display:flex;gap:.8mm}.pc{flex:1;text-align:center;border:.25mm solid #c5ccd6;border-radius:1mm;font-size:calc(var(--f)*.6);padding:.4mm 0;line-height:1.15;color:#444}.pc.off,.pc.dom-off{background:#ba2025;border-color:#ba2025;color:#fff;font-weight:bold}.pc.dom-work{background:#f7c82c;border-color:#e0ad00;color:#111;font-weight:bold}.pc.aus{background:#f3e8ff;border-color:#c4a5ea;color:#4c1d95}.pc.fer{background:#1f8a4c;border-color:#1f8a4c;color:#fff;font-weight:bold}.pc.fer-ab{border:.5mm solid #1f8a4c}.pc{-webkit-print-color-adjust:exact;print-color-adjust:exact}.pc:not(.off):not(.dom-off):not(.dom-work):not(.aus):not(.fer):not(.fer-ab){border:.5mm solid #173766;color:#111;font-weight:bold}.pc.fer-ab{background:#e3f4ea;border:.5mm solid #1f8a4c;color:#14532d;font-weight:bold}.shift-pill{display:none}.leg{display:flex;flex-wrap:wrap;gap:3mm;align-items:center;font-size:8pt;color:#333;margin:2.5mm 0 0}.leg span{display:inline-flex;align-items:center;gap:1.2mm}.leg .pc{display:inline-block;flex:none;width:6mm;height:3mm;padding:0}@media print{html{background:#fff}.page{margin:0}}`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Escala ${esc(comCidade(name))} · ${periodoArquivo(addDias(state.baseMonday, 7 * state.selectedWeek), addDias(state.baseMonday, 7 * state.selectedWeek + 6)).replace(/-a-/, ' a ').replace(/-/g, '/')}</title><style>${css}</style></head><body><section class="page"><div class="top"><div class="brand">${img}<div><b>Gestão de Escalas</b><small>GRUPO SÃO LUIZ</small></div></div></div><div class="title">Escala semanal · ${esc(comCidade(name))}<br>${esc(range())}</div>${table(whead, wrows, wm, wid, 'wk')}<div class="leg"><b>Cores:</b><span><i class="pc off"></i>Folga</span><span><i class="pc dom-work"></i>Domingo trabalhado</span><span><i class="pc aus"></i>Férias / atestado</span>${legendaFeriado()}<span><i class="pc fer-ab"></i>Feriado comum</span>${week().employees.some((e) => e.fixo !== undefined || (e.folgaFixa && e.folgaFixa.length)) ? '<span>🔒 = folga fixa ou turno fixo (a gerência não deve trocar)</span>' : ''}${DAYS.map((d) => {
      const he = !closedDay(d[0]) && horarioEspecial(date(d[0]));
      return he ? `<span><b>${esc(d[1].replace('.', ''))} ${short(date(d[0])).slice(0, 5)}</b> · ${esc(he.nome)}: loja ${esc(he.txt)} (quem tem turno até depois sai no fechamento)</span>` : '';
    }).join('')}</div></section><section class="page"><div class="top"><div class="brand">${img}<span class="s"><b style="color:#173766">${esc(comCidade(name))}</b></span></div><div class="mid">Escala de domingo · ${short(date('domingo'))}</div></div>${table(shead, srows, sm, sid, 'sun')}</section>${feriadoPrintPages(img, esc, name)}${autoPrint ? "<script>addEventListener('load',()=>setTimeout(()=>print(),400))<\/script>" : ''}</body></html>`;
}
/* build 356: celular e tablet. O arquivo .html baixado não imprime no iPhone (abre só para ver), então ali a folha vai direto para a impressão. */
const imprimeDireto = () => matchMedia('(max-width:760px)').matches || matchMedia('(pointer:coarse)').matches || !!navigator.standalone;
/* manda um HTML pronto para a impressora; semanas = as que ficam marcadas como impressas */
function imprimeHtml(html, semanas) {
  window.__ultimaImpressao = html;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  f.onload = () =>
    setTimeout(() => {
      try {
        f.contentWindow.focus();
        f.contentWindow.print();
        marcaImpressa(semanas);
      } catch (e) {
        toast('Não deu para imprimir aqui. Tente de novo no botão Imprimir.');
      }
      setTimeout(() => f.remove(), 120000);
    }, 400);
  f.srcdoc = html;
  document.body.appendChild(f);
}
async function printFile() {
  if (ordemFixa) {
    soltaOrdem();
    render();
  }
  if (issues().length) {
    const n = issues().length;
    renderWarning();
    mostraErrosSemana();
    toast('Parei: a Semana ' + (state.selectedWeek + 1) + ' tem ' + n + ' erro' + (n === 1 ? '' : 's') + '. ' + (window.soVer() ? 'A loja precisa corrigir antes de imprimir.' : 'Corrija aqui e tente de novo.'));
    return;
  }
  if (imprimeDireto()) return imprimeHtml(await buildPrintHtml(false), [state.selectedWeek]);
  const html = await buildPrintHtml(true),
    ini = addDias(state.baseMonday, 7 * state.selectedWeek),
    /* nome com o período da semana: escala-frente-caixa_06-12-2026-a-12-12-2026.html */
    fname = 'escala-' + state.selectedSector + '_' + periodoArquivo(ini, addDias(ini, 6)) + '.html';
  try {
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) {
      await d.save({ filename: fname, data: html });
      marcaImpressa([state.selectedWeek]);
      toast('Abra o arquivo baixado: ele já abre a impressão.', true);
      return;
    }
  } catch (e) {
    if (e && e.code === 'declined') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = fname;
  a.click();
  marcaImpressa([state.selectedWeek]);
}
async function printNow() {
  if (ordemFixa) {
    soltaOrdem();
    render();
  }
  if (issues().length) {
    const n = issues().length;
    renderWarning();
    mostraErrosSemana();
    toast('Parei: a Semana ' + (state.selectedWeek + 1) + ' tem ' + n + ' erro' + (n === 1 ? '' : 's') + '. ' + (window.soVer() ? 'A loja precisa corrigir antes de imprimir.' : 'Corrija aqui e tente de novo.'));
    return;
  }
  imprimeHtml(await buildPrintHtml(false), [state.selectedWeek]);
}
/* ===== build 258: botões de impressão nos quadros (sempre só o setor selecionado) =====
   Cobertura por horário: "Imprimir cobertura" (com os PDVs abertos) e "Folhas por dia" (domingo a sábado, uma folha por dia).
   Quantidade de folgas: "Imprimir folgas" (quem folga em cada dia). O "Baixar para imprimir" do topo continua igual. */
/* deixa o CSS de uma folha valendo só dentro de .xf (para juntar com a escala da semana no mesmo arquivo) */
const escopaXf = (css) =>
  css
    .replace(/@page\{[^}]*\}/g, '')
    .replace(/(^|\})\s*([^@{}][^{}]*)\{/g, (m, a, sel) => a + sel.split(',').map((x) => (/^(body|html)$/.test(x.trim()) ? '.xf' : '.xf ' + x.trim())).join(',') + '{');
const XF_CSS = () =>
  `@page dia{size:A4 portrait;margin:12mm}
.xf{font:12.5px/1.35 Arial,Helvetica,sans-serif;color:#111;break-before:page;page-break-before:always;-webkit-print-color-adjust:exact;print-color-adjust:exact}
body>.xf:first-child{break-before:auto;page-break-before:auto}.xf.pg-dia{page:dia}
${escopaXf(FOLHA_DIA_CSS)}
.xf table.xf-folgas td{font-size:12px;font-weight:bold}.xf table.xf-folgas td:first-child{white-space:nowrap;font-weight:700;width:14%}.xf .xf-n{width:9%;text-align:center}
.xf table.xf-cob{table-layout:fixed}.xf table.xf-cob th,.xf table.xf-cob td{text-align:center;border:1px solid #475569;padding:3px 2px;font-size:11px;font-weight:700}
.xf table.xf-cob td:first-child,.xf table.xf-cob th:first-child{width:11%;font-weight:600}.xf table.xf-cob th{text-transform:none;font-size:10px;color:#173766}
.xf table.xf-cob small{display:block;font-size:8.5px;font-weight:700;color:#222;line-height:1.15}.xf table.xf-cob .cov-pdv{color:#173766}
.xf .coverage-high{background:#dcfce7}.xf .coverage-low{background:#fee2e2}.xf .coverage-mid{background:#fff}.xf .coverage-none{background:#f3f4f6;color:#9ca3af}
.xf .xf-nota{font-size:10px;color:#555;margin:6px 0 0}`;
/* build 287: cidade da conta (Painel ADM) nos títulos das impressões; conta sem cidade fica sem */
function cidadeNome() {
  const c = typeof window !== 'undefined' && window.cidadeInfo ? window.cidadeInfo(window.cidadeConta) : null;
  return c ? c.nome : '';
}
const comCidade = (t) => (cidadeNome() ? t + ' · ' + cidadeNome() : t);
function xfTopo(logo, titulo, sub) {
  return `<div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${comCidade(titulo)}</h1><p>${sub}</p></div></div>`;
}
function folhaFolgasHtml(logo) {
  const wi = state.selectedWeek,
    esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  /* setor com um posto só: repetir o posto em cada nome não diz nada */
  const comPosto = hasPosts() && new Set(sector().weeks[wi].employees.map((e) => e.station)).size > 1;
  /* build 355: a coluna de férias/atestado só entra quando tem alguém */
  const comAus = DAYS.some((d) => (pessoasDoDia(wi, d[0]).aus || []).length);
  const linhas = DAYS.map((d) => {
    const p = pessoasDoDia(wi, d[0]),
      dt = date(d[0], wi),
      nomes = (l) => l.map((x) => esc(x.e.name) + (x.fixa ? ' 🔒' : '') + (comPosto && POST_NAMES[x.e.station] ? ' <small>(' + esc(POST_NAMES[x.e.station]) + ')</small>' : '')).join(', ') || '—';
    if (p.fechado) return `<tr><td>${d[1].replace('.', '')} ${short(dt).slice(0, 5)}</td><td class="xf-n">—</td><td${comAus ? ' colspan="2"' : ''}>Loja fechada: ${esc(p.fechado)}</td></tr>`;
    return `<tr><td>${d[1].replace('.', '')} ${short(dt).slice(0, 5)}</td><td class="xf-n">${p.ferAberto ? '—' : p.trab.length}</td><td>${p.ferAberto ? 'Feriado: veja a escala do feriado' : nomes(p.folga)}</td>${comAus ? `<td>${nomes(p.aus)}</td>` : ''}</tr>`;
  }).join('');
  return `${xfTopo(logo, 'Folgas da semana', esc(SECTORS[state.selectedSector] || '') + ' · ' + short(date('domingo', wi)) + ' a ' + short(date('sábado', wi)))}<table class="xf-folgas"><thead><tr><th>Dia</th><th class="xf-n">Trabalham</th><th>De folga</th>${comAus ? '<th>Férias / atestado</th>' : ''}</tr></thead><tbody>${linhas}</tbody></table><p class="rod">🔒 = folga fixa · Impresso em ${new Date().toLocaleString('pt-BR')}</p>`;
}
function folhaCoberturaHtml(logo) {
  const wi = state.selectedWeek;
  renderBoard();
  const t = document.getElementById('coverageBoard');
  if (!t) return '';
  const c = t.cloneNode(true);
  c.querySelectorAll('.oa-ctl,button').forEach((x) => x.remove());
  c.querySelectorAll('[title]').forEach((x) => x.removeAttribute('title'));
  c.removeAttribute('id');
  c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
  c.className = 'xf-cob';
  const posto = boardPosto ? POST_NAMES[boardPosto] : 'Todos os postos',
    passo = (BOARD_PASSOS.find((p) => p[0] === boardPasso()) || [0, ''])[1];
  return `${xfTopo(logo, 'Cobertura por horário', escape(SECTORS[state.selectedSector] || '') + ' · ' + short(date('domingo', wi)) + ' a ' + short(date('sábado', wi)) + ' · ' + escape(posto) + ' · intervalo de ' + passo)}${c.outerHTML}<p class="xf-nota">Número = quantas pessoas trabalham na maior parte da faixa (fora do almoço). Linha pequena = outro número dentro da faixa e o horário. ${hasPdv() && (!boardPosto || boardPosto === 'caixa') ? '"PDV" = PDVs abertos na faixa (operadoras que trabalham pelo menos metade dela). ' : ''}Verde = mais gente, vermelho = menos.</p><p class="rod">Impresso em ${new Date().toLocaleString('pt-BR')}</p>`;
}
async function imprimeFolhas(op) {
  const ini = addDias(state.baseMonday, 7 * state.selectedWeek),
    titulo = (op.cob ? 'Cobertura' : op.dias ? 'Folhas por dia' : 'Folgas') + ' ' + (SECTORS[state.selectedSector] || '') + ' ' + periodoArquivo(ini, addDias(ini, 6)),
    logo = await logoWebData();
  let extra = '';
  /* build 262: cada folha numa página só (dia: A4 em pé; folgas e cobertura: A4 deitado) */
  if (op.dias) extra += DAYS.map((d) => `<section class="xf pg-dia fit" data-w="186" data-h="273">${folhaDiaHtml(d[0], logo)}</section>`).join('');
  if (op.folgas) extra += `<section class="xf fit" data-w="281" data-h="194" data-max="1.8">${folhaFolgasHtml(logo)}</section>`;
  if (op.cob) extra += `<section class="xf fit" data-w="281" data-h="194" data-max="1.8">${folhaCoberturaHtml(logo)}</section>`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${escape(titulo)}</title><style>@page{size:A4 landscape;margin:8mm}*{box-sizing:border-box}body{margin:0}${XF_CSS()}</style></head><body>${extra}${ENCAIXA_JS}</body></html>`;
  window.__ultimaImpressao = html;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(html);
  d.close();
  setTimeout(() => {
    try {
      f.contentWindow.focus();
      f.contentWindow.print();
    } catch (_) {
      toast('Não deu para imprimir aqui.');
    }
    setTimeout(() => f.remove(), 60000);
  }, 400);
}
document.addEventListener('click', (ev) => {
  const b = ev.target.closest && ev.target.closest('[data-imprime]');
  if (!b) return;
  const k = b.dataset.imprime;
  imprimeFolhas({ [k]: true });
});
document.getElementById('printFileButton').addEventListener('click', printFile);
/* build 198: as 4 semanas do ciclo num arquivo só (cada semana com a página da semana e a do domingo, na ordem) */
async function printFile4() {
  if (ordemFixa) {
    soltaOrdem();
    render();
  }
  const keep = state.selectedWeek,
    n = (sector().weeks || []).length || 4,
    ruim = errosPorSemana().findIndex((l) => l.length);
  if (ruim >= 0) {
    state.selectedWeek = ruim;
    render();
    renderWarning();
    mostraErrosSemana();
    toast('A Semana ' + (ruim + 1) + ' tem erro. ' + (window.soVer() ? 'A loja precisa corrigir antes de imprimir as 4 semanas.' : 'Corrija antes de baixar as 4 semanas.'));
    return;
  }
  let head = '';
  const partes = [];
  try {
    for (let wi = 0; wi < n; wi++) {
      state.selectedWeek = wi;
      render();
      const h = await buildPrintHtml(false),
        a = h.indexOf('<body>') + 6,
        b = h.lastIndexOf('</body>');
      if (!head) head = h.slice(0, a);
      partes.push(h.slice(a, b));
    }
  } finally {
    state.selectedWeek = keep;
    render();
  }
  const ini = state.baseMonday,
    fim = addDias(ini, 7 * n - 1),
    per = periodoArquivo(ini, fim);
  head = head.replace(/<title>[^<]*<\/title>/, '<title>Escala ' + comCidade(SECTORS[state.selectedSector]).replace(/[&<>]/g, '') + ' · 4 semanas · ' + per.replace(/-a-/, ' a ').replace(/-/g, '/') + '</title>');
  if (imprimeDireto())
    return imprimeHtml(
      head + partes.join('') + '</body></html>',
      sector().weeks.map((_, i) => i),
    );
  const html = head + partes.join('') + "<script>addEventListener('load',()=>setTimeout(()=>print(),400))<\/script></body></html>",
    fname = 'escala-' + state.selectedSector + '_4-semanas_' + per + '.html';
  try {
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) {
      await d.save({ filename: fname, data: html });
      marcaImpressa(sector().weeks.map((_, i) => i));
      toast('Abra o arquivo baixado: ele já abre a impressão das 4 semanas.', true);
      return;
    }
  } catch (e) {
    if (e && e.code === 'declined') return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
  a.download = fname;
  a.click();
  marcaImpressa(sector().weeks.map((_, i) => i));
}
document.getElementById('print4Button').addEventListener('click', printFile4);

/* troca de operadora no mesmo PDV: "até 17:20" / "após 17:20" (aparece só na impressão) */
function swapNote(e) {
  if (e.station !== 'caixa' || foraSemana(e)) return '';
  const w = week(),
    g = w.employees
      .filter((o) => o.station === 'caixa' && o.pdv === e.pdv && w.shifts[o.shift] && !foraSemana(o))
      .sort((a, b) => mins(w.shifts[a.shift].end) - mins(w.shifts[b.shift].end) || a.id - b.id);
  if (g.length < 2 || new Set(g.map((o) => o.shift)).size < 2) return '';
  const i = g.indexOf(e),
    part = [];
  if (i > 0) part.push('após ' + w.shifts[g[i - 1].shift].end);
  return part.length ? ` <small class="swap-note">(${part.join(' · ')})</small>` : '';
}

/* impressão adaptável: a letra e a altura das linhas crescem para ocupar a folha toda */
function printMetrics(n, area, maxRow, maxFont) {
  const row = Math.min(maxRow, area / Math.max(1, n)),
    font = Math.min(maxFont, Math.max(7, row * 1.15));
  return { row: +row.toFixed(2), font: +font.toFixed(2) };
}
window.addEventListener('beforeprint', () => {
  try {
    const wk = printMetrics(week().employees.length, 126, 11, 14),
      sd = printMetrics(sundayWorkers().length + 1, 150, 11, 14),
      r = document.documentElement.style;
    r.setProperty('--pf', wk.font + 'pt');
    r.setProperty('--pr', wk.row + 'mm');
    r.setProperty('--sf', sd.font + 'pt');
    r.setProperty('--sr', sd.row + 'mm');
  } catch (e) {}
});
window.addEventListener('afterprint', () => {
  ['--pf', '--pr', '--sf', '--sr'].forEach((k) => document.documentElement.style.removeProperty(k));
});

/* ===== Enviar a escala da semana por WhatsApp (texto) ===== */
function textoWhats() {
  const w = week(),
    linhas = ['*Escala · ' + SECTORS[state.selectedSector] + '*', 'Semana ' + (state.selectedWeek + 1) + ' · ' + range()];
  w.shifts.forEach((s, si) => {
    const grupo = w.employees.filter((e) => e.shift === si && !foraSemana(e));
    if (!grupo.length) return;
    linhas.push('', '*' + (s.posto ? (POST_NAMES[s.posto] || s.posto) + ' · ' : '') + s.name + '* · ' + s.start + ' às ' + s.end + ' (almoço ' + s.lunchStart + '–' + s.lunchEnd + ')');
    grupo.forEach((e) => {
      const posto = hasPosts() ? ' (' + stationText(e) + ')' : '';
      linhas.push('• ' + e.name + (e.fixo !== undefined ? ' 🔒' : '') + posto + ' — folgas: ' + offText(e));
    });
  });
  const fora = w.employees.filter((e) => foraSemana(e) && !saiuDaSemana(e)); /* build 275: quem saiu não aparece como férias */
  if (fora.length) {
    linhas.push('', '*Férias / atestado*');
    fora.forEach((e) => linhas.push('• ' + e.name + ' — ' + offText(e)));
  }
  if (w.employees.some((e) => e.fixo !== undefined || (e.folgaFixa && e.folgaFixa.length))) linhas.push('', '🔒 = turno ou folga fixos (não trocar sem falar com a gerência)');
  const dom = sundayWorkers();
  if (turnosDomingo() && dom.length) {
    linhas.push('', '*Domingo ' + short(date('domingo')).slice(0, 5) + '*');
    turnosDomingo().forEach((t, i) => {
      const g = dom.filter((e) => turnoDomDe(e.name) === i);
      if (g.length) linhas.push((t.nome || 'Turno') + ' · ' + t.ini + ' às ' + t.fim + (t.alm ? ' (almoço ' + t.alm + '–' + time(mins(t.alm) + ALM_FER) + ')' : '') + ': ' + g.map((e) => e.name).join(', '));
    });
  } else linhas.push('', '*Domingo ' + short(date('domingo')).slice(0, 5) + '*: ' + (dom.length ? dom.map((e) => e.name).join(', ') : 'ninguém escalado'));
  feriadosAbertosSemana().forEach((f) => {
    const ef = escFeriado(f.iso);
    if (!ef || !ef.ok) return;
    linhas.push('', '*Feriado · ' + f.h.name + ' ' + short(f.d).slice(0, 5) + '* (quem não está aqui não trabalha)');
    ef.turnos.forEach((t, i) => {
      const g = w.employees.filter((e) => ef.pessoas[e.name] === i);
      if (g.length) linhas.push((t.nome || 'Turno') + ' · ' + t.ini + ' às ' + t.fim + (t.alm ? ' (almoço ' + t.alm + '–' + time(mins(t.alm) + ALM_FER) + ')' : '') + ': ' + g.map((e) => e.name).join(', '));
    });
  });
  return linhas.join('\n');
}
document.addEventListener('click', (e) => {
  if (!e.target.closest || !e.target.closest('#whatsButton')) return;
  /* mesmo bloqueio da impressão: com erro (ex.: mais de 6 dias seguidos) a escala não sai */
  if (issues().length) {
    renderWarning();
    mostraErrosSemana();
    toast('Erro: corrija os erros da semana antes de enviar a escala.');
    return;
  }
  let txt;
  try {
    txt = textoWhats();
  } catch (x) {
    toast('Não foi possível montar o texto da escala.');
    return;
  }
  const url = 'https://wa.me/?text=' + encodeURIComponent(txt);
  const j = window.open(url, '_blank', 'noopener');
  if (!j && navigator.clipboard)
    navigator.clipboard.writeText(txt).then(
      () => toast('O navegador bloqueou a abertura do WhatsApp. O texto da escala foi copiado: cole na conversa.', true),
      () => toast('O navegador bloqueou a abertura do WhatsApp.'),
    );
});
