/* build 349: na tela Hoje, tocar no nome abre o que se faz na hora: marcar falta ou atestado e ver quem pode cobrir.
   A marcação é a mesma da ficha ("Férias / atestado"), sem mexer nas folgas nem nos domingos das outras.
   "Quem pode cobrir" só mostra; quem combina e muda a escala é a pessoa. */
(function () {
  function como(k, wi, fn) {
    const s = state.selectedSector,
      w = state.selectedWeek;
    state.selectedSector = k;
    state.selectedWeek = wi;
    try {
      return fn();
    } finally {
      state.selectedSector = s;
      state.selectedWeek = w;
    }
  }
  const soma = (isoD, n) => {
    const d = new Date(isoD + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return iso(d);
  };
  /* de folga hoje no mesmo setor: primeiro o mesmo posto e quem não tem impedimento de lei */
  function quemCobre(k, wi, key, i) {
    return como(k, wi, () => {
      const w = week(),
        falta = w.employees[i],
        d = date(key, wi),
        s = key === 'domingo' ? null : w.shifts[falta.shift],
        pl = key === 'domingo' ? sundayPlan(w, falta) : null,
        turno = s ? { ini: s.start, fim: s.end, alm: '' } : { ini: time(pl.st), fim: time(pl.en), alm: '' };
      return pessoasDoDia(wi, key)
        .folga.filter((x) => x.i !== i)
        .map((x) => ({ nome: x.e.name, posto: hasPosts() ? POST_NAMES[x.e.station] || '' : '', mesmo: x.e.station === falta.station, nao: (x.e.restricted && mins(turno.fim) > 1080 ? 'não trabalha após 18h' : '') || bloqueioFeriado(x.e, d, turno, wi, key) }))
        .sort((a, b) => !!a.nao - !!b.nao || b.mesmo - a.mesmo || a.nome.localeCompare(b.nome, 'pt-BR'));
    });
  }
  function abreFalta(k, i, pos, volta) {
    const inf = como(k, pos.wi, () => {
      const p = pessoasDoDia(pos.wi, pos.key),
        t = p.trab.find((x) => x.i === i),
        e = week().employees[i];
      return { id: e.id, nome: e.name, hoje: iso(date(pos.key, pos.wi)), turno: t ? time(t.ini) + ' às ' + time(t.fim) : '', posto: t ? String(t.posto || '').replace(/<[^>]*>/g, '') : '' };
    });
    const cob = quemCobre(k, pos.wi, pos.key, i),
      ov = document.createElement('div');
    ov.className = 'ask-overlay falta-ov';
    ov.innerHTML = `<div class="ask-box falta-box" role="dialog" aria-modal="true" aria-label="${escape(inf.nome)}"><div class="falta-topo"><div><h3>${escape(inf.nome)}</h3><p>${escape([SECTORS[k], inf.turno, inf.posto].filter(Boolean).join(' · '))}</p></div><button type="button" class="button outline" data-falta="fecha">Fechar</button></div>
      <div class="falta-bts"><button type="button" class="button" data-falta="falta">Faltou hoje</button><button type="button" class="button outline" data-falta="ficha">Abrir a ficha</button></div>
      <p class="falta-rot">Atestado a partir de hoje:</p><div class="falta-dias">${[1, 2, 3, 5, 7, 15].map((n) => `<button type="button" class="chip" data-falta-dias="${n}">${n} dia${n === 1 ? '' : 's'}<small>até ${brData(soma(inf.hoje, n - 1)).slice(0, 5)}</small></button>`).join('')}</div>
      <h4>Quem pode cobrir hoje</h4>${
        cob.length
          ? `<ul class="falta-cobre">${cob.map((x) => `<li class="${x.nao ? 'nao' : 'sim'}"><b>${escape(x.nome)}</b> <small>${escape(x.posto)}${x.posto ? ' · ' : ''}${x.nao ? escape(x.nao) : 'de folga, pode vir'}</small></li>`).join('')}</ul><p class="falta-nota">São as pessoas de folga hoje neste setor. O app confere os dias seguidos e as 11h de descanso. Combine com a pessoa antes.</p>`
          : '<p class="falta-nota">Ninguém deste setor está de folga hoje.</p>'
      }</div>`;
    const fecha = () => ov.remove();
    const marca = (tipo, n) => {
      const ate = soma(inf.hoje, n - 1);
      askConfirm((tipo === 'falta' ? 'Marcar falta de ' + inf.nome + ' hoje?' : 'Marcar atestado de ' + inf.nome + ' de ' + brData(inf.hoje) + ' a ' + brData(ate) + '?') + '\n\nAs folgas e os domingos das outras não mudam. Para tirar, use Férias / atestado na ficha.').then((ok) => {
        if (!ok) return;
        fecha();
        marcaMudanca();
        como(k, pos.wi, () => addAusencia(i, tipo, inf.hoje, ate, false));
        render();
        if (volta) volta();
      });
    };
    ov.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      e.stopPropagation();
      fecha();
    });
    ov.addEventListener('click', (e) => {
      if (e.target === ov) return fecha();
      const b = e.target.closest('[data-falta]'),
        d = e.target.closest('[data-falta-dias]');
      if (d) return marca('atestado', +d.dataset.faltaDias);
      if (!b) return;
      if (b.dataset.falta === 'fecha') return fecha();
      if (b.dataset.falta === 'falta') return marca('falta', 1);
      fecha();
      document.getElementById('hojeFechar')?.click();
      state.selectedSector = k;
      state.selectedWeek = pos.wi;
      render();
      abreFicha(inf.id);
    });
    document.body.appendChild(ov);
    ov.querySelector('[data-falta="fecha"]').focus();
  }
  window.abreFalta = abreFalta;
})();
