/* build 340: "Achar pessoa": procura pelo nome em todos os setores da conta, mostra turno, posto e folgas, e o toque abre a ficha.
   Só lê a escala; nada é gravado aqui. */
(function () {
  const limpa = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const setores = () => (window.SETOR_TRAVADO ? [window.SETOR_TRAVADO] : Object.keys(SECTORS));
  /* roda fn com outro setor e outra semana como abertos e volta ao que estava */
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
  function acha(txt) {
    const partes = limpa(txt).split(/\s+/).filter(Boolean),
      wi = state.selectedWeek,
      r = [];
    if (!partes.length) return r;
    for (const k of setores())
      como(k, wi, () =>
        staff().forEach((e) => {
          if (saiuDaSemana(e)) return;
          const n = limpa(e.name);
          if (!partes.every((p) => n.split(/\s+/).some((x) => x.startsWith(p)))) return;
          const s = week().shifts[e.shift] || { start: '', end: '' };
          r.push({ k, id: e.id, nome: e.name, turno: foraSemana(e) ? 'fora nesta semana' : `${s.start} às ${s.end}`, posto: hasPosts() ? stationText(e).replace(/<[^>]+>/g, '') : '', folgas: [offText(e)] });
        }),
      );
    r.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    /* pouca gente achada: mostra as folgas do ciclo inteiro */
    if (r.length <= 3)
      r.forEach((x) => {
        x.folgas = [0, 1, 2, 3].map((i) =>
          como(x.k, i, () => {
            const e = staff().find((y) => limpa(y.name) === limpa(x.nome));
            return e && !saiuDaSemana(e) ? offText(e) : 'não está nesta semana';
          }),
        );
      });
    return r;
  }
  function abre() {
    document.getElementById('acharOv')?.remove();
    const ov = document.createElement('div');
    ov.id = 'acharOv';
    ov.className = 'ask-overlay achar-ov';
    ov.innerHTML =
      '<div class="ask-box achar-box" role="dialog" aria-modal="true" aria-label="Achar pessoa"><div class="achar-topo"><input type="search" class="ask-texto" placeholder="Nome da pessoa" aria-label="Nome da pessoa" autocomplete="off" /><button type="button" class="button outline" data-achar-fecha>Fechar</button></div><div class="achar-lista" aria-live="polite"></div></div>';
    const inp = ov.querySelector('input'),
      lista = ov.querySelector('.achar-lista');
    const pinta = () => {
      const r = acha(inp.value);
      lista.innerHTML = !inp.value.trim()
        ? '<p class="achar-nota">Procura em todos os setores. Toque no resultado para abrir a ficha.</p>'
        : !r.length
          ? '<p class="achar-nota">Ninguém com esse nome nesta semana.</p>'
          : r
              .slice(0, 30)
              .map(
                (x) =>
                  `<button type="button" class="achar-item" data-achar-k="${escape(x.k)}" data-achar-id="${escape(x.id)}"><b>${escape(x.nome)}</b><span>${escape(SECTORS[x.k])} · ${escape(x.turno)}${x.posto ? ' · ' + escape(x.posto) : ''}</span>${
                    x.folgas.length > 1 ? x.folgas.map((f, i) => `<small${i === state.selectedWeek ? ' class="atual"' : ''}><i>Semana ${i + 1}</i> ${escape(f)}</small>`).join('') : `<small><i>Folgas</i> ${escape(x.folgas[0])}</small>`
                  }</button>`,
              )
              .join('');
    };
    const fecha = () => ov.remove();
    inp.addEventListener('input', pinta);
    ov.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        fecha();
      }
      if (e.key === 'Enter' && e.target === inp) lista.querySelector('.achar-item')?.click();
    });
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-achar-fecha]')) return fecha();
      const b = e.target.closest('[data-achar-k]');
      if (!b) return;
      fecha();
      if (state.selectedSector !== b.dataset.acharK) {
        state.selectedSector = b.dataset.acharK;
        render();
      }
      abreFicha(b.dataset.acharId);
    });
    document.body.appendChild(ov);
    pinta();
    inp.focus();
  }
  document.getElementById('acharBtn')?.addEventListener('click', abre);
})();
