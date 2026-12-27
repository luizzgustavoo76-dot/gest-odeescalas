/* inicio.js — início do app: carrega o estado e desenha a tela (roda por último)
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
state = load();
if (state.settings && !state.settings.v10) state.settings.sundayClose = '18:00';
state.settings = { ...DEFAULTS, ...state.settings };
window.periodoArquivo = periodoArquivo;
/* usuário com setor definido: o seletor de setor some e o app fica nesse setor */
window.travaSetor = (k) => {
  window.SETOR_TRAVADO = k || null; /* conta presa a um setor: o feriado não mexe nos outros setores */
  const p = document.querySelector('.sector-picker');
  if (p) p.hidden = !!k;
  if (k && SECTORS[k]) {
    state.selectedSector = k;
    render();
  }
};
if (pb) pb.addEventListener('click', printNow);
render();
/* build 236: celular — botão "⋯ Mais" abre/fecha as ações menos usadas da barra do topo */
(() => {
  const bt = document.getElementById('maisAcoes'), bar = bt && bt.closest('.top-actions');
  if (!bt || !bar) return;
  const poe = (on) => { bar.classList.toggle('aberta', on); bt.setAttribute('aria-expanded', on ? 'true' : 'false'); bt.textContent = on ? '✕' : '⋯'; };
  bt.addEventListener('click', () => poe(!bar.classList.contains('aberta')));
  bar.addEventListener('click', (ev) => { const b = ev.target.closest('#undoTopBtn,.import-label,#histPontoBtn,#pontoBtn,.print4-action'); if (b && bar.classList.contains('aberta')) setTimeout(() => poe(false), 300); });
  document.addEventListener('click', (ev) => { if (bar.classList.contains('aberta') && !bar.contains(ev.target)) poe(false); });
})();
(function () {
  const desenha = render;
  render = function () {
    const v = desenha.apply(this, arguments);
    for (const gancho of afterRender) {
      try {
        gancho();
      } catch (e) {
        console.warn(e);
      }
    }
    return v;
  };
})();
afterRender.push(addBars);
try {
  render();
} catch (e) {}
painelRecolhivel(document.querySelector('.settings'), document.getElementById('toggleSettings'), matchMedia('(max-width:760px)').matches ? 'bom-dia-cfg-collapsed-cel' : 'bom-dia-cfg-collapsed', matchMedia('(max-width:760px)').matches);
painelRecolhivel(document.querySelector('.operators'), document.getElementById('toggleOperators'), 'bom-dia-op-collapsed');
painelRecolhivel(
  document.getElementById('coverageBoard') && document.getElementById('coverageBoard').closest('.coverage-board'),
  document.getElementById('toggleBoard'),
  'bom-dia-board-collapsed',
);

/* análise de folgas: recolher / expandir (botão é redesenhado a cada render; clique delegado) */
(function () {
  const sec = () => document.getElementById('offAnalysis');
  const apply = (c) => {
    const s = sec();
    if (!s) return;
    s.classList.toggle('collapsed', c);
    const b = document.getElementById('toggleOff');
    if (b) {
      b.textContent = c ? 'Expandir ▾' : 'Recolher ▴';
      b.setAttribute('aria-expanded', String(!c));
    }
  };
  const get = () => {
    try {
      return localStorage.getItem('bom-dia-off-collapsed') === '1';
    } catch (e) {
      return false;
    }
  };
  document.addEventListener('click', (e) => {
    if (!e.target.closest('#toggleOff')) return;
    const c = !sec().classList.contains('collapsed');
    try {
      localStorage.setItem('bom-dia-off-collapsed', c ? '1' : '0');
    } catch (x) {}
    apply(c);
  });
  afterRender.push(() => apply(get()));
  try {
    apply(get());
  } catch (e) {}
})();

/* ===== Celular: modo "Resumo" (uma ficha curta por pessoa) ou "Editar" (ficha completa) ===== */
(function () {
  const barra = document.getElementById('mobView');
  if (!barra) return;
  const ler = () => {
    try {
      return localStorage.getItem('bom-dia-mob-view') || 'resumo';
    } catch (e) {
      return 'resumo';
    }
  };
  const aplica = (modo) => {
    document.body.classList.toggle('resumo-cel', modo === 'resumo');
    barra.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.mv === modo));
  };
  barra.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-mv]');
    if (!b) return;
    try {
      localStorage.setItem('bom-dia-mob-view', b.dataset.mv);
    } catch (x) {}
    aplica(b.dataset.mv);
  });
  aplica(ler());
})();
afterRender.push(renderRegras);
afterRender.push(() => {
  if (!ppAberto) return;
  if (!porPosto() || !postKeys().includes(ppAberto)) return fechaPpModal();
  const ov = document.getElementById('ppModal'),
    foco = document.activeElement && ov && ov.contains(document.activeElement) ? [document.activeElement.dataset.shift, document.activeElement.dataset.field] : null;
  if (ov) ov.innerHTML = ppModalHtml(ppAberto);
  if (foco && foco[0] !== undefined) {
    const el = ov.querySelector(`[data-shift="${foco[0]}"][data-field="${foco[1]}"]`);
    if (el) el.focus();
  }
});
afterRender.push(renderSeguidos);
afterRender.push(renderPeriodos);
afterRender.push(renderResumoRegras);
{
  let ag = false;
  const roda = () => {
    if (ag) return;
    ag = true;
    requestAnimationFrame(() => {
      ag = false;
      marcaEscopos();
    });
  };
  document.querySelectorAll('[data-panel]').forEach((p) => typeof MutationObserver === 'function' && new MutationObserver(roda).observe(p, { childList: true, subtree: true }));
  afterRender.push(roda);
}
{
  let agendado = false;
  const roda = () => { if (agendado) return; agendado = true; requestAnimationFrame(() => { agendado = false; resumeAjudas(); }); };
  afterRender.push(roda);
  window.addEventListener('resize', roda);
  document.addEventListener('click', (e) => { if (e.target && e.target.closest && e.target.closest('[data-tab]')) roda(); });
}
afterRender.push(() => {
  const n = document.querySelector('.dashboard .table-note');
  if (!n) return;
  let b = document.getElementById('ordemAviso');
  if (!ordemFixa) {
    if (b) b.remove();
    return;
  }
  if (!b) {
    b = document.createElement('p');
    b.id = 'ordemAviso';
    b.className = 'ordem-aviso';
    b.innerHTML = 'As linhas ficaram na mesma posição enquanto você edita. <button type="button" class="link-btn" id="reordenarBtn">Reordenar agora</button>';
    n.parentNode.insertBefore(b, n);
  }
});
try {
  render();
} catch (e) {}

/* Retorno em todo botão de ação: se a ação não mostrou nenhuma mensagem, mostra uma de confirmação (verde) */
(function () {
  const MSG = [
    ['[data-replicate="team"]', 'Equipe e modelo copiados para as outras semanas.'],
    ['[data-replicate="pdvs"]', 'Quantidade de PDVs copiada para as outras semanas.'],
    ['[data-replicate="all"]', 'Preenchimento completo copiado para as outras semanas.'],
    ['[data-replicate="shifts"][data-alvo="prox"]', 'Turnos levados para as próximas semanas (com o domingo: vários turnos ou horário único, igual a esta semana).'],
    ['[data-replicate="shifts"]', 'Turnos replicados nas outras semanas (com o domingo: vários turnos ou horário único, igual a esta semana).'],
    ['[data-replicate="postos"][data-alvo="prox"]', 'Regras dos postos (mínimo no domingo, pode ficar sem ninguém, evitar folga) levadas para as próximas semanas.'],
    ['[data-replicate="postos"]', 'Regras dos postos (mínimo no domingo, pode ficar sem ninguém, evitar folga) copiadas para as 4 semanas.'],
    ['[data-replicate="cfgEquipe"][data-alvo="prox"]', () => (hasPdv() ? 'Quantidade e PDVs disponíveis levados' : 'Quantidade de colaboradoras levada') + ' para as próximas semanas.'],
    ['[data-replicate="cfgEquipe"]', () => (hasPdv() ? 'Quantidade e PDVs disponíveis copiados' : 'Quantidade de colaboradoras copiada') + ' para as 4 semanas.'],
    ['[data-suggest-off-all]', 'Folgas sugeridas nas 4 semanas.'],
    ['[data-suggest-off]', 'Folgas sugeridas para esta semana.'],
    ['[data-suggest-sundays]', 'Domingos alternados sugeridos nas 4 semanas.'],
  ];
  let t0 = 0;
  document.addEventListener('click', () => (t0 = Date.now()), true); /* antes dos tratadores: se algum mostrar erro, não entra a confirmação verde */
  document.addEventListener('click', (e) => {
    const hit = MSG.find(([sel]) => e.target.closest && e.target.closest(sel));
    if (!hit) return;
    const inicio = t0;
    /* build 337: com o balão de "tem certeza" aberto, espera a resposta (antes dizia "feito" com a pergunta ainda na tela) */
    const mostra = () => {
      if (document.querySelector('.ask-overlay')) return setTimeout(mostra, 120);
      if (toastEm < inicio) toast(typeof hit[1] === 'function' ? hit[1]() : hit[1], true);
    };
    setTimeout(mostra, 60);
  });
})();

/* um botão Imprimir só, com a lista do que dá para imprimir */
(function () {
  const sem = document.getElementById('printFileButton'), q4 = document.getElementById('print4Button'), ind = document.getElementById('fichasButton');
  if (!sem) return;
  const w = document.createElement('div');
  w.className = 'imp-menu-w';
  w.innerHTML = '<button type="button" class="button outline print-action" id="impAbre" aria-expanded="false">🖨 Imprimir ▾</button><div class="imp-menu" id="impMenu" hidden></div>';
  sem.before(w);
  const m = w.querySelector('#impMenu');
  const item = (b, t, d) => { b.className = 'imp-item'; b.innerHTML = '<b>' + t + '</b><small>' + d + '</small>'; m.appendChild(b); };
  const novo = (k) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.imprime = k; return b; };
  item(sem, 'Esta semana', 'A semana aberta e o domingo dela');
  item(q4, 'As 4 semanas', 'O ciclo inteiro num arquivo só');
  item(ind, 'Uma ficha por pessoa', 'Para entregar, e a lista para assinar');
  item(novo('dias'), 'Uma folha por dia', 'Quem trabalha, horários e PDV');
  item(novo('folgas'), 'Folgas da semana', 'Quem folga em cada dia');
  item(novo('cob'), 'Cobertura por horário', 'Quantas pessoas em cada hora');
  const bt = w.querySelector('#impAbre'), poe = (on) => { m.hidden = !on; bt.setAttribute('aria-expanded', on); };
  bt.addEventListener('click', () => poe(m.hidden));
  document.addEventListener('click', (ev) => { if (!m.hidden && !bt.contains(ev.target)) setTimeout(() => poe(false)); });
})();
