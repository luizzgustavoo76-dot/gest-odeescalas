/* fichas.js — build 315: escala individual do ciclo (uma ficha por pessoa, 4 por folha) e lista de ciência (data e assinatura).
   Só lê a escala, nunca altera. Atestado, falta e afastamento saem só como "Ausente" (não expõe o motivo). */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const limpa = (t) => String(t || '').replace(/<[^>]*>/g, '').trim();
  const horas = (ini, fim) => time(ini) + '–' + time(fim);
  const dm = (key, wi) => short(date(key, wi)).slice(0, 5);

  /* o que a pessoa faz no dia: { t: tipo, a: linha principal, b: linha pequena } */
  function celula(p, i, e, key, wi) {
    const aus = p.aus.find((x) => x.i === i);
    if (aus) return { t: 'aus', a: (ausente(e, key, wi) || {}).tipo === 'ferias' ? 'Férias' : 'Ausente', b: '' };
    const x = p.trab.find((y) => y.i === i);
    if (x) {
      const al = Array.isArray(x.alm) ? x.alm : x.alm != null ? [x.alm, x.alm + ALM_FER] : null;
      return { t: key === 'domingo' ? 'dom' : 'trab', a: horas(x.ini, x.fim), b: al && !isNaN(al[0]) && al[1] > al[0] ? 'alm. ' + horas(al[0], al[1]) : '', posto: limpa(x.posto), turno: key === 'domingo' ? '' : x.grupo };
    }
    if (p.folga.some((y) => y.i === i)) return { t: 'folga', a: 'FOLGA', b: '' };
    /* saiu da escala ou ainda não entrou */
    if (ausente(e, key, wi)) return { t: 'nada', a: '—', b: '' };
    if (p.fechado) return { t: 'fer', a: 'Loja fechada', b: p.fechado };
    if (p.ferAberto) {
      const ef = escFeriado(iso(date(key, wi)));
      if (!ef || !ef.ok) return { t: 'fer', a: 'A definir', b: p.ferAberto };
      const t = (ef.turnos || [])[ef.pessoas[e.name]];
      if (!t) return { t: 'fer', a: 'Não trabalha', b: p.ferAberto };
      return { t: 'ferTrab', a: t.ini + '–' + t.fim, b: (t.alm ? 'alm. ' + horas(mins(t.alm), mins(t.alm) + ALM_FER) + ' · ' : '') + p.ferAberto };
    }
    return { t: 'nada', a: '—', b: '' };
  }

  /* as 4 semanas de cada pessoa do setor aberto, em ordem de nome */
  function dadosFichas() {
    const keep = state.selectedWeek,
      pes = new Map();
    try {
      (sector().weeks || []).slice(0, 4).forEach((w, wi) => {
        state.selectedWeek = wi; /* o PDV do domingo só é calculado para a semana aberta */
        const dias = DAYS.map((d) => [d[0], pessoasDoDia(wi, d[0])]);
        w.employees.forEach((e, i) => {
          if (!e || !e.name) return;
          const o = pes.get(i) || { i, nome: e.name, sem: [], domingos: [] };
          o.nome = e.name;
          const cel = dias.map(([key, p]) => celula(p, i, e, key, wi)),
            uteis = cel.filter((c) => c.t === 'trab'),
            /* o posto da semana é o que mais se repete (num dia só o PDV pode ser outro) */
            conta = (k) => {
              const n = {};
              uteis.forEach((c) => c[k] && (n[c[k]] = (n[c[k]] || 0) + 1));
              return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || '';
            };
          o.sem[wi] = { cel, turno: conta('turno'), posto: conta('posto') };
          if (cel[0].t === 'dom') o.domingos.push(dm('domingo', wi));
          pes.set(i, o);
        });
      });
    } finally {
      state.selectedWeek = keep;
    }
    const todos = [...pes.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
      some = (o, f) => o.sem.some((s) => s && s.cel.some(f));
    return {
      lista: todos.filter((o) => some(o, (c) => !['aus', 'nada', 'fer'].includes(c.t))),
      /* férias/ausente nas 4 semanas: sem ficha, só citado no pé da lista */
      fora: todos.filter((o) => !some(o, (c) => !['aus', 'nada', 'fer'].includes(c.t)) && some(o, (c) => c.t === 'aus')),
    };
  }

  const titulo = () => comCidade(SECTORS[state.selectedSector] || '');
  function fichaHtml(o, logo) {
    const linhas = [0, 1, 2, 3]
      .map((wi) => {
        const s = o.sem[wi];
        return `<tr><th><b>Semana ${wi + 1}</b>${s ? `<span>${esc(s.turno)}</span><span>${esc(s.posto)}</span>` : ''}</th>${DAYS.map((d, k) => {
          const c = s ? s.cel[k] : { t: 'nada', a: '—', b: '' };
          return `<td class="c-${c.t}"><i>${dm(d[0], wi)}</i><b>${esc(c.a)}</b>${c.b ? `<small>${esc(c.b)}</small>` : ''}</td>`;
        }).join('')}</tr>`;
      })
      .join('');
    return `<article class="ficha"><header>${logo ? `<img src="${logo}" alt="">` : ''}<div><h2>${esc(o.nome)}</h2><p>${esc(titulo())} · ${cicloTxt(state.baseMonday)}</p></div><p class="doms">Domingos de trabalho<b>${o.domingos.join(' · ') || 'nenhum'}</b></p></header><table><thead><tr><th></th>${DAYS.map((d) => `<th>${esc(d[1].replace('.', ''))}</th>`).join('')}</tr></thead><tbody>${linhas}</tbody></table></article>`;
  }
  function cienciaHtml(lista, fora, logo) {
    return `<section class="ciencia"><div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>Lista de ciência da escala</h1><p>${esc(titulo())} · ${cicloTxt(state.baseMonday)}</p></div></div><p class="decl">Ao assinar, confirmo que recebi a minha escala de trabalho deste período, com os horários, as folgas e os domingos.</p><table><thead><tr><th class="num">Nº</th><th>Nome</th><th class="dom">Domingos de trabalho</th><th class="data">Recebi em</th><th class="ass">Assinatura</th></tr></thead><tbody>${lista
      .map((o, k) => `<tr><td class="num">${k + 1}</td><td><b>${esc(o.nome)}</b></td><td class="dom">${o.domingos.join(' · ') || 'nenhum'}</td><td class="data">____/____/____</td><td class="ass"></td></tr>`)
      .join('')}</tbody></table>${fora.length ? `<p class="fora"><b>Fora da escala nas 4 semanas:</b> ${fora.map((o) => esc(o.nome)).join(', ')}</p>` : ''}<p class="resp">Responsável pela entrega: ______________________________________&nbsp;&nbsp; Data: ____/____/____</p><p class="rod">Impresso em ${new Date().toLocaleString('pt-BR')}</p></section>`;
  }
  const CSS = `@page{size:A4 portrait;margin:8mm}*{box-sizing:border-box}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#111;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.folha{break-after:page}.folha:last-child{break-after:auto}
.ficha{height:69.5mm;padding:2.5mm 0;overflow:hidden;border-bottom:.3mm dashed #888;break-inside:avoid}.ficha:last-child{border-bottom:0}
.ficha header{display:flex;align-items:center;gap:3mm;height:10mm;margin-bottom:1.5mm}.ficha img{height:9mm}.ficha header div{flex:1;min-width:0}
.ficha h2{margin:0;font-size:14px;color:#173766;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ficha header p{margin:.6mm 0 0;font-size:10px;color:#333}.ficha .doms{text-align:right}.ficha .doms b{display:block;font-size:12px;color:#111}
.ficha table{width:100%;border-collapse:collapse;table-layout:fixed}.ficha th,.ficha td{border:.25mm solid #9aa4b2;text-align:center;padding:.3mm;overflow:hidden}
.ficha thead th{background:#173766;color:#fff;font-size:9px;height:4.5mm;text-transform:uppercase}.ficha thead th:first-child,.ficha tbody th{width:27mm}
.ficha tbody th{font-size:8px;font-weight:normal;text-align:left;padding-left:1mm;line-height:1.2}.ficha tbody th b,.ficha tbody th span{display:block}.ficha tbody th b{font-size:9.5px;color:#173766}
.ficha td{height:11.3mm;line-height:1.15}.ficha td i{display:block;font-style:normal;font-size:8px;color:#444}.ficha td b{display:block;font-size:10.5px;white-space:nowrap}.ficha td small{display:block;font-size:7.5px;color:#222}
.c-folga{background:#ba2025}.ficha .c-folga i,.ficha .c-folga b{color:#fff}.c-dom{background:#f7c82c}.c-aus{background:#f3e8ff}.c-fer,.c-ferTrab{background:#e5e8ed}.ficha .c-fer b{font-size:9px}
.top{display:flex;align-items:center;gap:14px;border-bottom:3px solid #c8102e;padding-bottom:8px}.top img{height:46px}.top h1{margin:0;font-size:20px;color:#173766}.top p{margin:2px 0 0;font-size:13px;color:#333}
.decl{font-size:12.5px;margin:4mm 0 3mm}.ciencia table{width:100%;border-collapse:collapse}.ciencia tr{break-inside:avoid}.ciencia th{background:#173766;color:#fff;font-size:10px;text-align:left;text-transform:uppercase;padding:5px 6px}
.ciencia td{border-bottom:1px solid #666;height:9.5mm;padding:0 6px;font-size:12px}.ciencia .num{width:9mm;text-align:center}.ciencia .dom{width:36mm;white-space:nowrap}.ciencia .data{width:32mm;white-space:nowrap}.ciencia .ass{width:62mm;border-left:1px solid #bbb}
.fora{font-size:11px}.resp{font-size:12px;margin:10mm 0 0;break-inside:avoid}.rod{font-size:10px;color:#666}`;

  window.fichasHtml = function ({ fichas, ciencia, pessoa }, logo) {
    const d = dadosFichas(),
      um = pessoa != null && pessoa !== '',
      lista = um ? d.lista.filter((o) => o.i === +pessoa) : d.lista,
      partes = [];
    if (fichas) for (let k = 0; k < lista.length; k += 4) partes.push(`<section class="folha">${lista.slice(k, k + 4).map((o) => fichaHtml(o, logo)).join('')}</section>`);
    if (ciencia) partes.push(cienciaHtml(lista, um ? [] : d.fora, logo).replace('class="ciencia"', 'class="ciencia folha"'));
    return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc((fichas ? 'Escala individual' : 'Lista de ciência') + ' ' + titulo() + ' ' + periodoArquivo(state.baseMonday))}</title><style>${CSS}</style></head><body>${partes.join('')}</body></html>`;
  };

  async function imprime(op) {
    const html = window.fichasHtml(op, await logoWebData());
    window.__ultimaImpressao = html;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
    f.onload = () =>
      setTimeout(() => {
        try {
          f.contentWindow.focus();
          f.contentWindow.print();
          /* build 339: a equipe toda recebeu a ficha: vale como impressa (só uma pessoa ou só a lista de ciência, não) */
          if (op.fichas && !op.pessoa) marcaImpressa(sector().weeks.map((_, i) => i));
        } catch (_) {
          toast('Não deu para imprimir aqui.');
        }
        setTimeout(() => f.remove(), 120000);
      }, 300);
    f.srcdoc = html;
    document.body.appendChild(f);
  }

  function abre() {
    if (!SECTORS[state.selectedSector]) return toast('Escolha um setor primeiro.', true);
    /* mesma trava do "4 semanas": com erro na escala, não entrega */
    const ruim = errosPorSemana().findIndex((l) => l.length);
    if (ruim >= 0) {
      state.selectedWeek = ruim;
      render();
      renderWarning();
      mostraErrosSemana();
      return toast('A Semana ' + (ruim + 1) + ' tem erro. Corrija antes de imprimir as escalas individuais.');
    }
    const { lista } = dadosFichas();
    if (!lista.length) return toast('Ninguém escalado neste ciclo.');
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    ov.id = 'fichasOv';
    ov.innerHTML = `<div class="ask-box fichas-box" role="dialog" aria-modal="true" aria-label="Escala individual e lista de ciência"><p><b>🖨 Escala individual · ${esc(SECTORS[state.selectedSector])}</b><br><small>${cicloTxt(state.baseMonday)}</small></p>
<label class="fic-op"><input type="checkbox" id="ficFichas" checked><span><b>Escala individual</b><small>Uma ficha por pessoa com as 4 semanas, 4 por folha para recortar.</small></span></label>
<label class="fic-op"><input type="checkbox" id="ficCiencia" checked><span><b>Lista de ciência</b><small>Nomes com espaço para data e assinatura.</small></span></label>
<label class="fic-quem">Para quem <select id="ficQuem"><option value="">Todos (${lista.length})</option>${lista.map((o) => `<option value="${o.i}">${esc(o.nome)}</option>`).join('')}</select></label>
<div class="ask-actions"><button type="button" class="button outline" id="ficFecha">Cancelar</button><button type="button" class="button" id="ficImprime">Imprimir</button></div></div>`;
    document.body.appendChild(ov);
    const q = (s) => ov.querySelector(s),
      fecha = () => {
        document.removeEventListener('keydown', tecla);
        ov.remove();
      },
      tecla = (e) => e.key === 'Escape' && fecha(),
      marca = () => (q('#ficImprime').disabled = !q('#ficFichas').checked && !q('#ficCiencia').checked);
    document.addEventListener('keydown', tecla);
    q('#ficFichas').onchange = q('#ficCiencia').onchange = marca;
    q('#ficFecha').onclick = fecha;
    ov.addEventListener('click', (e) => e.target === ov && fecha());
    q('#ficImprime').onclick = () => {
      const op = { fichas: q('#ficFichas').checked, ciencia: q('#ficCiencia').checked, pessoa: q('#ficQuem').value };
      fecha();
      imprime(op);
    };
  }
  document.getElementById('fichasButton').addEventListener('click', abre);
})();
