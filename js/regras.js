/* regras.js — regras configuráveis por setor (aba Regras)
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* textos fixos da aba Regras que dependem da CCT da cidade */
function textosCct() {
  const f = document.getElementById('fechaHelp'),
    d = document.getElementById('domRegraHelp');
  if (f) f.textContent = cctIvai() ? 'CCT de Ivaiporã e Região: não limita o horário de funcionamento. Feriado só com acordo coletivo.' : cctCia() ? 'CCT de Cianorte e Região: domingos e feriados das 8h às 18h (feriado em sexta ou sábado até 20h). De segunda a sábado a CCT não limita o horário.' : 'CCT dos mercados: funcionamento até 22h de segunda a sábado e até 18h aos domingos.';
  if (d)
    d.textContent = cctCia()
      ? 'Regra fixa: ninguém trabalha dois domingos seguidos e cada pessoa tem no mínimo 2 domingos de folga por mês (CCT de Cianorte, cl. 34, para homens e mulheres). A folga pelo domingo fica na semana anterior ou seguinte e não pode cair em feriado.'
      : cctIvai()
      ? 'Regra fixa: ninguém trabalha dois domingos seguidos e cada pessoa tem no mínimo 2 domingos de folga por mês (CCT de Ivaiporã: 2 alternados para as mulheres, ao menos 1 para os homens — o app usa a regra mais protetora para todos). A folga pelo domingo não pode cair em feriado.'
      : 'Regra fixa: ninguém trabalha dois domingos seguidos (CCT e art. 386 da CLT) e cada pessoa tem no mínimo 2 domingos de folga por mês.';
}
/* ===== v9: conformidade CLT, EC 141/2026 e CCT da cidade da conta ===== */
/* CCT da conta (pela cidade no Painel ADM): 'cm' = Campo Mourão e Região (padrão); 'ivaipora' = Ivaiporã e Região (São Pedro do Ivaí); 'cianorte' = Cianorte e Região (Terra Boa) */
function cctId() {
  const c = typeof window !== 'undefined' && window.cidadeInfo ? window.cidadeInfo(window.cidadeConta) : null;
  return (c && c.regra) || 'cm';
}
function cctIvai() {
  return cctId() === 'ivaipora';
}
/* CCT dos Comerciários de Cianorte e Região 2026/2027 (Terra Boa) */
function cctCia() {
  return cctId() === 'cianorte';
}
/* nome curto da CCT da conta, para os avisos */
function cctNomeCurto() {
  return cctIvai() ? 'CCT de Ivaiporã e Região' : cctCia() ? 'CCT de Cianorte e Região' : 'CCT dos mercados';
}

/* ===== Regras configuráveis (aba Regras) =====
   Tudo começa recolhido em uma linha com o valor atual e abre ao tocar (como no cadastro), em dois grupos:
   "Só da Semana N" (postos e PDVs de cada turno) e "Vale sempre". As explicações ficam no "?"; avisos em vermelho aparecem também com a linha fechada. */
const postosAbertos = new Set();
const postoAberto = (k) => postosAbertos.has(state.selectedSector + ':' + k);
const diaCurto = (d) => (DAYS.find((x) => x[0] === d) || ['', d])[1].replace('.', '').toLowerCase();
function mostraAberto(caixa, cabeca, abrir) {
  caixa.classList.toggle('fechado', !abrir);
  cabeca.setAttribute('aria-expanded', abrir);
  const r = cabeca.querySelector('.regra-abrir');
  r.textContent = abrir ? '▴ fechar' : '▾ ' + (r.dataset.rot || 'editar');
}
function abreRegra(id, abrir) {
  const r = document.querySelector('.regra[data-regra="' + id + '"]');
  if (r) mostraAberto(r, r.querySelector('.regra-head'), abrir === undefined ? r.classList.contains('fechado') : abrir);
}
function abrePosto(k) {
  const h = [...document.querySelectorAll('[data-posto-ab]')].find((x) => x.dataset.postoAb === k),
    c = state.selectedSector + ':' + k,
    vai = !postosAbertos.has(c);
  vai ? postosAbertos.add(c) : postosAbertos.delete(c);
  if (h) mostraAberto(h.closest('.posto-card'), h, vai);
}
function tocaRegra(h) {
  h.dataset.postoAb !== undefined ? abrePosto(h.dataset.postoAb) : abreRegra(h.closest('.regra').dataset.regra);
}
document.addEventListener('click', (ev) => {
  const h = ev.target.closest && ev.target.closest('.regra-head');
  if (h && !ev.target.closest('button')) tocaRegra(h);
});
document.addEventListener('keydown', (ev) => {
  const h = ev.target.closest && ev.target.closest('.regra-head');
  if (!h || ev.target !== h || (ev.key !== 'Enter' && ev.key !== ' ')) return;
  ev.preventDefault();
  tocaRegra(h);
});
/* linha do posto: as regras em poucas palavras + avisos em vermelho */
function resumoPosto(k) {
  const { mn, n, tem, pouco } = situacaoMinimo(k),
    ev = DAYS.filter((d) => d[0] !== 'domingo' && evitaDia(k, d[0])).map((d) => diaCurto(d[0])),
    p = ['mínimo no domingo <b>' + mn + '</b>'];
  if (ev.length) p.push('evitar folga ' + ev.join(', '));
  if (noSameOff().includes(k)) p.push('não folgam no mesmo dia');
  if (podeVazio(k)) p.push('pode ficar sem ninguém');
  if (n < mn) p.push(`<span class="regra-alerta">hoje ${n} no domingo</span>`);
  if (pouco) p.push(`<span class="regra-alerta">equipe pequena: precisa de ${2 * mn}, tem ${tem}</span>`);
  return p.join(' · ');
}
function renderRegras() {
  const el = document.getElementById('offRulesPanel');
  if (!el) return;
  const ativos = postKeys(),
    nso = noSameOff(),
    custom = (regras().custom || []).map((c) => c.k),
    dias = DAYS.filter((d) => d[0] !== 'domingo'),
    ocultos = regras().ocultos || [],
    semana = 'Só da Semana ' + (state.selectedWeek + 1),
    ajuda = el.querySelector('.postos-lista.mostra-ajuda') ? ' mostra-ajuda' : '';
  document.getElementById('regrasSemanaTit').textContent = semana;
  const cards = todosPostos()
    .filter((k) => !ocultos.includes(k))
    .map((k) => {
      const on = ativos.includes(k),
        ab = postoAberto(k),
        nome = escape(POST_NAMES[k] || k);
      return `<div class="posto-card${on ? '' : ' off'}${ab ? '' : ' fechado'}"><div class="regra-head" data-posto-ab="${k}" role="button" tabindex="0" aria-expanded="${ab}"><span class="regra-nome">${nome}${custom.includes(k) ? ' <small>(criado por você)</small>' : ''}</span><span class="regra-val">${on ? resumoPosto(k) : 'fora de uso'}</span><span class="regra-abrir">${ab ? '▴ fechar' : '▾ editar'}</span></div><div class="regra-corpo">${
        on
          ? `<div class="posto-bloco"><span class="posto-rot">${semana}</span><span class="posto-campo">Mínimo no domingo</span>${postoMinimo(k)}<label class="posto-nso"><input type="checkbox" data-rule-vazio="${k}" ${podeVazio(k) ? 'checked' : ''} aria-label="${nome} pode ficar sem ninguém no dia" /> Pode ficar sem ninguém no dia (folga junta)</label><span class="posto-campo">Evitar folga em</span><div class="rule-days">${dias
              .map((d) => `<label class="rule-day"><input type="checkbox" data-rule-avoid="${k}|${d[0]}" ${evitaDia(k, d[0]) ? 'checked' : ''} aria-label="${nome} evitar folga em ${d[0]}" />${d[1].replace('.', '')}</label>`)
              .join('')}</div></div>`
          : ''
      }<div class="posto-bloco"><span class="posto-rot">Vale sempre</span><label class="posto-nso"><input type="checkbox" data-rule-post="${k}" ${on ? 'checked' : ''} aria-label="Posto ${nome} em uso" /> Posto em uso</label>${on ? `<label class="posto-nso"><input type="checkbox" data-rule-nso="${k}" ${nso.includes(k) ? 'checked' : ''} aria-label="${nome} não folgam no mesmo dia" /> Não folgam no mesmo dia</label>` : ''}<button type="button" class="link-btn posto-excluir" data-rule-del="${k}" title="Excluir o posto ${nome}">Excluir o posto</button></div></div></div>`;
    })
    .join('');
  el.innerHTML = `<div class="postos-lista tem-ajuda${ajuda}"><h4 class="postos-tit">Postos de ${escape(SECTORS[state.selectedSector])} <button type="button" class="ajuda-btn" aria-expanded="${!!ajuda}" title="O que é isto?" aria-label="O que é isto?">?</button></h4>
    <p class="helper">O sábado vem marcado em cada posto; desmarque nos postos em que a folga de sábado pode ser usada. Soma-se ao “Movimento esperado por dia” da aba Gerar.</p>
    <p class="helper"><b>Evitar folga em</b> é uma preferência: se a equipe não permitir outra saída, o app ainda pode usar o dia. <b>Não folgam no mesmo dia</b> vale para o conjunto dos postos marcados (ex.: Fiscal e Recepção nunca folgam juntas), nas sugestões, na marcação manual e nos alertas. <b>Pode ficar sem ninguém no dia</b> libera o posto para todos folgarem juntos (ex.: Depósito, Vigia, Administrativo com folga fixa no mesmo dia): some o alerta de posto vazio e o Gerar/Sugerir folgas não separa mais essas folgas. Para a folga não mudar, use a folga fixa (cadeado) de cada pessoa. Desmarcar <b>Posto em uso</b> tira o posto das listas; quem estava nele passa para outro posto até você reativar.</p>
    ${cards}
    ${ativos.length ? sundayMinResumo() : ''}
    <div class="rule-add"><input id="rulePostName" type="text" maxlength="30" placeholder="Novo posto (ex.: Balcão)" /><button type="button" class="button outline" id="rulePostAdd">Adicionar posto</button>${ocultos.length ? `<button type="button" class="link-btn" id="rulePostRestaura">Restaurar postos excluídos (${ocultos.map((k) => escape(POST_NAMES[k] || k)).join(', ')})</button>` : ''}</div></div>`;
  document.getElementById('copiaRegras').innerHTML = `<h4 class="postos-tit">Levar para outras semanas</h4>${repPar('postos', 'Regras dos postos')}${copiaPdvBtns()}${copiaRegrasBtn()}`;
}
/* valor atual de cada regra recolhida; regra que não existe no setor (ex.: PDV fora da Frente de Caixa) some */
function resumoRegras() {
  const S = state.settings,
    lim = maxSeguidos(),
    passam = compliance().filter((x) => /dias seguidos/.test(x.text)).length,
    ab = aberturaSetor(),
    plano = planoPdv(week()),
    nPlano = week().shifts.filter((s, i) => (plano[i] || []).length).length,
    pdvDom = hasPdv() ? sundayPdvList() : [],
    pref = [folgasSeparadas() && 'folgas não seguidas', autoCorrigir() && 'corrigir sozinho', domingosIguais() && 'domingos por igual'].filter(Boolean),
    hoje = iso(new Date()),
    fer = feriadosDoPeriodo().find(([k]) => k >= hoje && ((S.feriados || {})[k] || {}).tipo !== 'excluido'),
    ferTxt = () => {
      const [k, { d, base }] = fer,
        ov = (S.feriados || {})[k] || {},
        tipo = ov.tipo || (base && base.closed ? 'fechado' : 'normal');
      return `próximo: ${short(d).slice(0, 5)} ${escape(ov.nome || (base ? base.name : 'Horário especial'))}, ${{ fechado: 'loja fechada', normal: 'horário normal', especial: 'horário especial' }[tipo]}`;
    };
  return {
    pdvTurno: hasPdv() ? (nPlano ? `escolhidos em ${nPlano} turno${nPlano === 1 ? '' : 's'}` : 'automático') : null,
    seguidos: `até ${lim} dias · todos os setores${passam ? ` · <span class="regra-alerta">${passam} ${passam === 1 ? 'pessoa passa' : 'pessoas passam'} do limite</span>` : ''}`,
    func: `${ab.sem} às ${fechaSem()} · domingo ${ab.dom} às ${fechaDom()}`,
    periodos: ehCaixa() ? 'mínimo ' + periodosCriticos().map(([n, , , m]) => n.toLowerCase() + ' ' + m).join(' · ') : null,
    domingos: 'nunca dois seguidos · no mínimo 2 de folga por mês',
    feriados: fer ? ferTxt() : 'nenhum nos próximos meses',
    pref: pref.length ? pref.join(' · ') : 'nenhuma ligada',
    pdvUso: ehCaixa() ? (S.semPdv ? 'desligado' : 'aparecem na escala') : null,
    pdvDom: hasPdv() ? (pdvDom.length ? 'PDV ' + pdvDom.map(pdvN).join(', ') : 'automático') : null,
  };
}
function renderResumoRegras() {
  const v = resumoRegras();
  document.querySelectorAll('.regra[data-regra]').forEach((r) => {
    const x = v[r.dataset.regra];
    r.hidden = x === null;
    r.querySelector('.regra-val').innerHTML = x || '';
  });
}
/* quadro "Dias seguidos de trabalho" (aba Regras, entre os postos e o horário de fechamento) */
function renderSeguidos() {
  const el = document.getElementById('seguidosPanel');
  if (!el) return;
  const lim = escolhaSeguidos() === 6 ? 6 : 5,
    escolha = escolhaSeguidos(),
    nErros = compliance().filter((x) => /dias seguidos/.test(x.text)).length;
  el.innerHTML = `<div class="seg-ops"><label class="seg-op"><input type="checkbox" data-max-seg="5" ${escolha === 5 ? 'checked' : ''} /> Até 5 dias (6º dia folga · padrão)</label><label class="seg-op"><input type="checkbox" data-max-seg="6" ${escolha === 6 ? 'checked' : ''} /> Até 6 dias (7º dia folga · mínimo da lei)</label></div>` +
    `<div class="seg-recalc"><button type="button" class="button secondary" data-recalc-seg>Recalcular as semanas</button><small>${nErros ? `<b>${nErros}</b> ${nErros === 1 ? 'pessoa passa' : 'pessoas passam'} de ${lim} dias seguidos em ${escape(SECTORS[state.selectedSector])}.` : `Nenhuma sequência acima de ${lim} dias em ${escape(SECTORS[state.selectedSector])}.`} Refaz as folgas das 4 semanas deste setor respeitando o limite. Dá para voltar com Desfazer.</small></div>` +
    `<p class="helper">Vale para erros, Corrigir, Completar e ciclo novo. A escala já montada não muda sozinha: use o botão acima se precisar.</p>`;
}
/* limite de dias seguidos de trabalho: 5 (padrão para todas as contas) ou 6 (mínimo da lei, só se a conta escolher). */
function escolhaSeguidos() {
  return state.settings && state.settings.maxSeguidos === 6 ? 6 : 5;
}
/* limite de uma sequência de dias (índices do ciclo): o maior entre as semanas que ela toca */
function limiteSequencia(ini, fim, nSem) {
  const a = Math.max(0, Math.min(nSem - 1, Math.floor(ini / 7))),
    b = Math.max(0, Math.min(nSem - 1, Math.floor(fim / 7)));
  let m = 0;
  for (let x = a; x <= b; x++) m = Math.max(m, maxSeguidos(x));
  return m || maxSeguidos();
}
/* build 297: só existe o 5x2, então o limite é sempre a escolha da aba Regras (o parâmetro da semana fica por compatibilidade) */
function maxSeguidos(wi = state.selectedWeek) {
  return escolhaSeguidos() === 6 ? 6 : 5;
}
function regraDoSetor(s = state.selectedSector) {
  state.settings.rules = state.settings.rules || {};
  return (state.settings.rules[s] = state.settings.rules[s] || {});
}
document.addEventListener(
  'change',
  (e) => {
    const t = e.target;
    if (!t || !t.closest || !t.closest('#offRulesPanel')) return;
    if (t.dataset.spmIn) return; /* mínimo do domingo: tratado pelo ouvinte próprio */
    e.stopImmediatePropagation();
    if (t.id === 'ruleSat') state.settings.avoidSaturday = t.checked;
    else if (t.dataset.rulePost) {
      const r = regraDoSetor(),
        atual = new Set(postKeys());
      /* build 337: tirar de uso um posto com gente jogava essas pessoas em outro posto sem avisar */
      if (!t.checked && sector().weeks.some((w, wi) => w.employees.some((e) => e.station === t.dataset.rulePost && !foraSemana(e, wi)))) {
        const nome = POST_NAMES[t.dataset.rulePost] || t.dataset.rulePost;
        render();
        avisaBalao('Ainda há gente no posto "' + nome + '". Passe essas pessoas para outro posto antes, ou use "Excluir" no posto, que pergunta para onde elas vão. Nada mudou.');
        return;
      }
      t.checked ? atual.add(t.dataset.rulePost) : atual.delete(t.dataset.rulePost);
      if (!atual.size) {
        toast('O setor precisa ter pelo menos um posto em uso.');
        render();
        return;
      }
      r.posts = todosPostos().filter((k) => atual.has(k));
    } else if (t.dataset.ruleAvoid) {
      const [k, dia] = t.dataset.ruleAvoid.split('|'),
        atual = new Set(diasEvitar(k)),
        rp = regrasPostoSemana();
      t.checked ? atual.add(dia) : atual.delete(dia);
      rp.avoidDays[k] = WD.filter((x) => atual.has(x));
    } else if (t.dataset.ruleNso) {
      const r = regraDoSetor(),
        atual = new Set(noSameOff());
      t.checked ? atual.add(t.dataset.ruleNso) : atual.delete(t.dataset.ruleNso);
      r.noSameOff = [...atual];
      if (t.checked && Array.isArray(r.podeVazio)) r.podeVazio = r.podeVazio.filter((x) => x !== t.dataset.ruleNso); /* as duas opções se excluem */
      if (t.checked) sector().weeks.forEach((w) => w.regrasPosto && Array.isArray(w.regrasPosto.podeVazio) && (w.regrasPosto.podeVazio = w.regrasPosto.podeVazio.filter((x) => x !== t.dataset.ruleNso)));
    } else if (t.dataset.ruleVazio) {
      const r = regraDoSetor(),
        k = t.dataset.ruleVazio,
        rp = regrasPostoSemana(),
        atual = new Set(rp.podeVazio);
      t.checked ? atual.add(k) : atual.delete(k);
      rp.podeVazio = [...atual];
      if (t.checked && noSameOff().includes(k)) r.noSameOff = noSameOff().filter((x) => x !== k);
    } else return;
    render();
  },
  true,
);
function adicionaPosto() {
  const inp = document.getElementById('rulePostName'),
    nome = String((inp && inp.value) || '')
      .trim()
      .replace(/\s+/g, ' ');
  if (!nome) {
    toast('Digite o nome do novo posto.');
    return;
  }
  const igual = todosPostos().find((k) => normTxt(POST_NAMES[k] || k) === normTxt(nome));
  if (igual) {
    const r0 = regraDoSetor();
    if ((r0.ocultos || []).includes(igual)) {
      r0.ocultos = r0.ocultos.filter((k) => k !== igual);
      r0.posts = [...postKeys(), igual];
      render();
      toast('Posto "' + (POST_NAMES[igual] || nome) + '" voltou para a lista.', true);
      return;
    }
    toast('Já existe um posto com esse nome neste setor.');
    return;
  }
  const r = regraDoSetor(),
    ativos = postKeys(),
    k = 'x_' + Date.now().toString(36);
  r.custom = [...(r.custom || []), { k, name: nome }];
  r.posts = [...ativos, k];
  POST_NAMES[k] = nome;
  render();
  toast('Posto "' + nome + '" criado. Escolha quem trabalha nele na tabela ou na ficha da colaboradora.', true);
}
/* excluir posto: quem está nele vai para o posto escolhido; posto criado some de vez, posto padrão fica escondido (dá para restaurar) */
async function excluiPosto(k) {
  const sel = state.selectedSector,
    nome = POST_NAMES[k] || k,
    r = regraDoSetor(),
    criado = (r.custom || []).some((c) => c.k === k),
    weeks = sector().weeks,
    ro = roster(),
    n0 = Math.max(...weeks.map((w) => w.employees.length)),
    quem = ro.slice(0, n0).map((x, i) => (x && x.station === k) || weeks.some((w) => w.employees[i] && w.employees[i].station === k)),
    nomes = ro.slice(0, n0).filter((_, i) => quem[i]).map((x) => formataNome(x.name)),
    outros = postKeys().filter((x) => x !== k),
    presas = weeks.map((w, wi) => (w.travada && w.employees.some((e, i) => e.station === k && !foraSemana(e, wi)) ? wi + 1 : 0)).filter(Boolean);
  if (presas.length) return alertaTravada(presas, 'excluir o posto "' + nome + '"');
  if (!outros.length && !nomes.length && todosPostos().filter((x) => x !== k && !(r.ocultos || []).includes(x)).length === 0) return toast('O setor precisa ter pelo menos um posto.');
  let destino = null;
  if (nomes.length) {
    const esc = await askEscolha(
      nomes.length + ' pessoa' + (nomes.length === 1 ? ' está' : 's estão') + ' no posto "' + nome + '" (' + nomes.slice(0, 6).join(', ') + (nomes.length > 6 ? '…' : '') + ').\n\nPara qual posto ' + (nomes.length === 1 ? 'ela vai' : 'elas vão') + '?',
      [...outros.map((x) => [x, POST_NAMES[x] || x]), ['__indef', 'Não definido (ajusto depois)']],
    );
    if (esc === null) return;
    destino = esc;
  } else if (!(await askConfirm('Excluir o posto "' + nome + '" de ' + SECTORS[sel] + '?' + (criado ? '' : '\n\nÉ um posto padrão do sistema: ele some da lista, e dá para trazer de volta em "Restaurar postos excluídos".')))) return;
  state.undo = { ...(state.undo || {}), [sel]: { at: new Date().toISOString(), weeks: clone(weeks), roster: clone(ro) } };
  if (destino === '__indef') destino = criaPosto(sel, 'Não definido');
  if (destino) {
    ro.forEach((x, i) => x && quem[i] && (x.station = destino));
    weeks.forEach((w) => w.employees.forEach((e, i) => quem[i] && e.station === k && (e.station = destino)));
    /* ciclos guardados: o posto deixa de existir, então lá ele também passa a ser o de destino */
    (sector().ciclos || []).forEach((c) =>
      (c.semanas || []).forEach((w) => {
        w.employees.forEach((e) => e.station === k && (e.station = destino));
        ((w.travada && w.travada.foto && w.travada.foto.emp) || []).forEach((e) => e.station === k && (e.station = destino));
      }),
    );
  }
  const r2 = regraDoSetor();
  if (criado) r2.custom = (r2.custom || []).filter((c) => c.k !== k);
  else r2.ocultos = [...new Set([...(r2.ocultos || []), k])];
  r2.posts = postKeys().filter((x) => x !== k);
  if (destino && !r2.posts.includes(destino)) r2.posts.push(destino);
  if (r2.noSameOff) r2.noSameOff = r2.noSameOff.filter((x) => x !== k);
  if (r2.podeVazio) r2.podeVazio = r2.podeVazio.filter((x) => x !== k);
  if (r2.avoidDays) delete r2.avoidDays[k];
  const sec = sector();
  if (sec.sundayPostMin) delete sec.sundayPostMin[k];
  if (sec.postShifts) delete sec.postShifts[k];
  (sec.weeks || []).forEach((x) => x.postShifts && delete x.postShifts[k]);
  if (sec.posts) delete sec.posts[k];
  normalize();
  render();
  toast('Posto "' + nome + '" excluído' + (destino ? '; ' + nomes.length + ' pessoa(s) foram para ' + (POST_NAMES[destino] || destino) : '') + '. Dá para desfazer.', true);
}
document.addEventListener('click', (e) => {
  const del = e.target.closest && e.target.closest('[data-rule-del]');
  if (del) return void excluiPosto(del.dataset.ruleDel);
  if (e.target.closest && e.target.closest('#rulePostRestaura')) {
    const r = regraDoSetor(),
      volta = r.ocultos || [];
    r.ocultos = [];
    r.posts = [...postKeys(), ...volta.filter((k) => !postKeys().includes(k))];
    render();
    toast('Postos restaurados: ' + volta.map((k) => POST_NAMES[k] || k).join(', ') + '.', true);
    return;
  }
  if (e.target.closest && e.target.closest('#rulePostAdd')) adicionaPosto();
  if (e.target.closest && e.target.closest('#reordenarBtn')) {
    soltaOrdem();
    render();
  }
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'rulePostName') {
    e.preventDefault();
    adicionaPosto();
  }
});
/* build 236/238: textos de ajuda longos ficam resumidos (2 linhas) com "Saiba mais".
   O botão só aparece quando há bastante texto escondido (mais de 3 linhas na largura atual);
   se o texto cabe em até 3 linhas, mostra inteiro e sem botão. Recalcula ao mudar o tamanho da tela. */
/* build 257: etiqueta ao lado do título de cada configuração dizendo se vale só para a semana aberta ou para as 4 semanas.
   A aba Regras não usa etiqueta: lá os dois grupos já dizem isso. */
const ESCOPOS = [
  ['Quantidade de colaboradoras ativas', 'semana'],
  ['Modelo de escala', 'semana'],
  ['PDVs disponíveis', 'semana'],
  ['Quantidade de turnos', 'semana'],
  ['Domingo com vários turnos', 'semana'],
  ['Domingo', 'semana'],
  ['Modelo do rodízio', 'todas'],
  ['Rodízio de turnos dos postos', 'semana'],
];
function marcaEscopos() {
  const n = state.selectedWeek + 1,
    txt = { semana: 'só da Semana ' + n, todas: 'vale para as 4 semanas' },
    dica = {
      semana: 'Muda só a Semana ' + n + '. Para levar às outras semanas use os botões "Em todas as semanas" ou "Nesta e nas próximas".',
      todas: 'É uma regra do setor: vale igual para as 4 semanas.',
    };
  document.querySelectorAll('.config-tabs ~ * .setting-block > label:first-child, [data-panel] .setting-block > label:first-child, [data-panel] .pdv-plan > label:first-child').forEach((l) => {
    const t = (l.firstChild && l.firstChild.nodeType === 3 ? l.firstChild.textContent : l.textContent).trim();
    const hit = ESCOPOS.find(([pre]) => t.startsWith(pre));
    let tag = l.querySelector(':scope > .escopo');
    if (!hit) return tag && tag.remove();
    if (!tag) {
      tag = document.createElement('span');
      l.appendChild(tag);
    }
    const k = hit[1];
    if (tag.dataset.k !== k + n) {
      tag.className = 'escopo ' + k;
      tag.dataset.k = k + n;
      tag.textContent = txt[k];
      tag.title = dica[k];
    }
  });
}
const ajudaAberta = new Set();
function resumeAjudas() {
  /* só o texto do "Domingo com vários turnos" (aba Turnos); na aba Regras as explicações ficam no "?" */
  const ps = [...document.querySelectorAll('#domVariosPanel p.helper')].filter((p) => p.offsetParent); /* aba fechada: mede quando abrir */
  ps.forEach((p) => {
    const txt = p.textContent.trim();
    if (txt.length < 130) return;
    const chave = txt.slice(0, 60);
    let bt = p.nextElementSibling && p.nextElementSibling.classList.contains('ajuda-mais') ? p.nextElementSibling : null;
    if (!bt) {
      bt = document.createElement('button');
      bt.type = 'button';
      bt.className = 'ajuda-mais';
      bt.addEventListener('click', () => {
        ajudaAberta.has(chave) ? ajudaAberta.delete(chave) : ajudaAberta.add(chave);
        resumeAjudas();
      });
      p.after(bt);
    }
    /* mede o texto inteiro */
    const tinha = p.classList.contains('ajuda-curta');
    if (tinha) p.classList.remove('ajuda-curta');
    const lh = parseFloat(getComputedStyle(p).lineHeight) || 16,
      linhas = Math.round(p.scrollHeight / lh),
      vale = linhas > 3,
      aberto = ajudaAberta.has(chave);
    if (vale && !aberto) p.classList.add('ajuda-curta');
    const rot = aberto ? 'Mostrar menos ▴' : 'Saiba mais ▾';
    if (bt.hidden !== !vale) bt.hidden = !vale;
    if (bt.textContent !== rot) bt.textContent = rot;
    bt.setAttribute('aria-expanded', aberto ? 'true' : 'false');
  });
}
/* "Recalcular as semanas": refaz as folgas das 4 semanas do setor aberto com o limite de dias seguidos atual (com Desfazer) */
document.addEventListener('click', (e) => {
  const b = e.target && e.target.closest && e.target.closest('[data-recalc-seg]');
  if (!b) return;
  const conta = () => compliance().filter((x) => /dias seguidos/.test(x.text)).length,
    antes = conta();
  if (!antes) return toast('Nada a recalcular: ninguém passa de ' + maxSeguidos() + ' dias seguidos em ' + SECTORS[state.selectedSector] + '.', true);
  confirmaAntes('Recalcular as folgas de quem passa de ' + maxSeguidos() + ' dias seguidos?\n\nAs folgas podem mudar.', () => recalcSeg(conta, antes));
});
function recalcSeg(conta, antes) {
  const sel = state.selectedSector,
    snap = { at: new Date().toISOString(), weeks: clone(sector().weeks), roster: clone((state.roster && state.roster[sel]) || []) };
  corrigeTudo();
  state.undo = { ...(state.undo || {}), [sel]: snap };
  render();
  atualizaDesfazer();
  const depois = conta();
  toast(
    depois
      ? 'Recalculei as semanas: ' + (antes - depois) + ' de ' + antes + ' resolvidas. ' + depois + ' precisam de ajuste à mão (veja a caixinha de erros).'
      : 'Pronto: semanas recalculadas, ninguém passa de ' + maxSeguidos() + ' dias seguidos. Se não gostou, use Desfazer.',
    !depois,
  );
}
document.addEventListener(
  'change',
  (e) => {
    const t = e.target;
    if (!t || !t.dataset || !t.dataset.maxSeg) return;
    e.stopImmediatePropagation();
    /* as duas caixinhas funcionam como escolha única; desmarcar as duas volta para o padrão (5) */
    state.settings.maxSeguidos = t.checked ? +t.dataset.maxSeg : 5;
    render();
    toast('Dias seguidos: até ' + maxSeguidos() + ' (' + (maxSeguidos() === 5 ? 'o 6º dia é folga' : 'o 7º dia é folga') + '). Confira a caixinha de erros.', true);
  },
  true,
);

/* ===== build 308: períodos críticos da Frente de Caixa por conta e setor (aba Regras) =====
   Guardado em state.settings.rules[setor].periodos = [{de, ate, min}, ...], na ordem de TRAFFIC (base.js).
   O que não foi mudado continua no padrão (TRAFFIC). */
const horaOk = (t) => typeof t === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
function periodosCriticos(s = state.selectedSector) {
  const r = state.settings && state.settings.rules && state.settings.rules[s],
    p = r && Array.isArray(r.periodos) ? r.periodos : [];
  return TRAFFIC.map(([nome, de, ate, min], i) => {
    const x = p[i] || {};
    return [nome, horaOk(x.de) ? x.de : de, horaOk(x.ate) ? x.ate : ate, Number.isInteger(x.min) && x.min >= 0 ? x.min : min];
  });
}
const periodosPadrao = (s) => periodosCriticos(s).every((x, i) => x.slice(1).join('|') === TRAFFIC[i].slice(1).join('|'));
function renderPeriodos() {
  const el = document.getElementById('periodosPanel');
  if (!el) return;
  if (!ehCaixa()) {
    el.innerHTML = '';
    return;
  }
  const ps = periodosCriticos(),
    padrao = TRAFFIC.map(([n, de, ate, m]) => `${n} ${de}–${ate}: ${m}`).join(' · ');
  el.innerHTML =
    `<div class="func-grid per-grid">${ps
      .map(
        ([nome, de, ate, min], i) =>
          `<span class="fr">${nome}</span><label class="fc">Início<input type="time" data-per="${i}" data-per-f="de" value="${de}" aria-label="${nome}: início" /></label><label class="fc">Fim<input type="time" data-per="${i}" data-per-f="ate" value="${ate}" aria-label="${nome}: fim" /></label><label class="fc">Mínimo<input type="number" min="0" max="50" inputmode="numeric" data-per="${i}" data-per-f="min" value="${min}" aria-label="${nome}: mínimo de operadoras" /></label>`,
      )
      .join('')}</div>` +
    `<p class="helper">Mínimo de operadoras em cada faixa, de segunda a sábado. Vale só para esta conta e aparece em “Períodos críticos”, abaixo da escala. Mínimo 0 desliga o alerta da faixa. Não muda a escala.</p>` +
    `<p class="helper">Padrão: ${padrao}.</p>` +
    (periodosPadrao() ? '' : '<button type="button" class="button outline per-padrao" data-per-padrao>Voltar ao padrão</button>');
}
document.addEventListener(
  'change',
  (e) => {
    const t = e.target;
    if (!t || !t.dataset || t.dataset.per === undefined) return;
    e.stopImmediatePropagation();
    const i = +t.dataset.per,
      f = t.dataset.perF,
      atual = periodosCriticos(),
      [nome, de, ate] = atual[i];
    let v = t.value;
    if (f === 'min') {
      v = Math.round(Number(v));
      if (!Number.isFinite(v) || v < 0 || v > 50 || String(t.value).trim() === '') {
        toast('Mínimo de ' + nome + ': use um número de 0 a 50.');
        return render();
      }
    } else {
      if (!horaOk(v)) {
        toast(nome + ': horário inválido.');
        return render();
      }
      const ini = f === 'de' ? v : de,
        fim = f === 'ate' ? v : ate;
      if (mins(fim) <= mins(ini)) {
        toast(nome + ': o fim precisa ser depois do início (' + ini + '–' + fim + ').');
        return render();
      }
    }
    const r = regraDoSetor();
    r.periodos = atual.map(([, a, b, m]) => ({ de: a, ate: b, min: m }));
    r.periodos[i][f] = v;
    render();
  },
  true,
);
document.addEventListener('click', (e) => {
  const t = e.target && e.target.closest ? e.target : null;
  if (!t) return;
  if (t.closest('[data-per-padrao]')) {
    delete regraDoSetor().periodos;
    render();
    toast('Períodos críticos de volta ao padrão.', true);
  } else if (t.closest('[data-ir-periodos]')) {
    const tg = document.getElementById('toggleSettings');
    if (tg && tg.getAttribute('aria-expanded') === 'false') tg.click();
    activateTab('rules');
    abreRegra('periodos', true);
    const el = document.getElementById('periodosPanel');
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50);
  }
});
