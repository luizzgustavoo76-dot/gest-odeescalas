/* build 291: tela "Hoje" — quem trabalha hoje em cada setor, quem está de folga, ausências, quem está na loja agora
   e os avisos da semana. Abre pelo botão "📅 Hoje" e, se a pessoa quiser, sozinha ao abrir o app (uma vez por dia). */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const KEY = 'bd_hoje_auto',
    VISTO = 'bd_hoje_visto';
  const ls = {
    get(k) {
      try {
        return localStorage.getItem(k);
      } catch (e) {
        return null;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, v);
      } catch (e) {}
    },
  };
  const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const agoraIso = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  };
  const setores = () => (window.SETOR_TRAVADO ? [window.SETOR_TRAVADO] : Object.keys(SECTORS));
  function como(k, fn) {
    const o = state.selectedSector;
    state.selectedSector = k;
    try {
      return fn();
    } finally {
      state.selectedSector = o;
    }
  }
  function diaNaEscala(isoD) {
    for (let wi = 0; wi < 4; wi++) {
      const d = DAYS.find((x) => iso(date(x[0], wi)) === isoD);
      if (d) return { wi, key: d[0] };
    }
    return null;
  }
  const AUS = (a) => (typeof AUS_TIPOS !== 'undefined' && AUS_TIPOS[a.tipo]) || 'Ausente';
  /* build 299: cada pessoa numa linha — nome em negrito, função em cinza e bolinha de quem está na loja / no almoço */
  const ORDEM_FUNCAO = { caixa: 0, fiscal: 1, recepcao: 2, pacote: 3 };
  const ordemFuncao = (t) => (t.e.station in ORDEM_FUNCAO ? ORDEM_FUNCAO[t.e.station] : 4);
  /* na Frente de Caixa todo mundo é operadora: basta o PDV */
  const funcao = (t) => {
    const s = String(t.posto || '').replace(/<[^>]*>/g, '');
    return t.e.station === 'caixa' ? s.replace(/^Operadora Caixa(\s*·\s*)?/, '') : s;
  };
  const numPdv = (t) => {
    const m = /PDV\s*(\d+)/.exec(funcao(t));
    return m ? +m[1] : 1e4;
  };
  const SIT = { loja: 'Na loja', alm: 'No almoço', antes: 'Ainda não entrou', saiu: 'Já saiu' };
  const pessoa = (t, k) =>
    `<li class="hj-p"${k ? ` role="button" tabindex="0" data-hj-p="${k}|${t.i}" title="Marcar falta ou atestado, ver quem cobre"` : ''}>${t.sit ? `<i class="hj-dot ${t.sit}" title="${SIT[t.sit]}" aria-label="${SIT[t.sit]}"></i>` : ''}<b>${esc(t.e.name.split(' ').slice(0, 2).join(' '))}</b>${funcao(t) ? `<small>${esc(funcao(t))}</small>` : ''}</li>`;

  function bloco(k, pos, agoraMin, soVer) {
    return como(k, () => {
      const w = sector().weeks[pos.wi];
      if (!w || !w.employees.some((e) => e && e.name)) return '';
      const p = pessoasDoDia(pos.wi, pos.key);
      const nome = SECTORS[k];
      if (p.fechado) return `<section class="hj-set"><h3>${esc(nome)}</h3><p class="hj-fech">Loja fechada · ${esc(p.fechado)}</p></section>`;
      /* build 299: situação de cada pessoa agora (bolinha) e contagem do cabeçalho */
      const situacao = (t) => {
        if (agoraMin === null || t.ini == null || t.fim == null) return '';
        if (agoraMin < t.ini) return 'antes';
        if (agoraMin >= t.fim) return 'saiu';
        const al = Array.isArray(t.alm) ? t.alm : t.alm != null ? [t.alm, t.alm + 120] : null;
        return al && agoraMin >= al[0] && agoraMin < al[1] ? 'alm' : 'loja';
      };
      let naLoja = 0,
        almoco = 0;
      p.trab.forEach((t) => {
        t.sit = situacao(t);
        if (t.sit === 'loja') naLoja++;
        else if (t.sit === 'alm') almoco++;
      });
      /* agrupado por turno, em ordem de entrada (build 299) */
      const grupos = [];
      p.trab.forEach((t) => {
        const g = (t.grupo || '') + '|' + t.ini + '|' + t.fim;
        let x = grupos.find((y) => y.g === g);
        if (!x) grupos.push((x = { g, nome: t.grupo, ini: t.ini, fim: t.fim, cor: t.cor, ps: [] }));
        x.ps.push(t);
      });
      const n9 = (v) => (v == null ? 1e4 : v);
      grupos.sort((a, b) => n9(a.ini) - n9(b.ini) || n9(a.fim) - n9(b.fim) || String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR', { numeric: true }));
      /* dentro do turno: operadoras por PDV, depois fiscal, recepção, pacote e as outras funções */
      grupos.forEach((g) =>
        g.ps.sort((a, b) => ordemFuncao(a) - ordemFuncao(b) || numPdv(a) - numPdv(b) || funcao(a).localeCompare(funcao(b), 'pt-BR') || a.e.name.localeCompare(b.e.name, 'pt-BR')),
      );
      let erros = 0;
      try {
        const keep = state.selectedWeek;
        state.selectedWeek = pos.wi;
        try {
          erros = issues().length;
        } finally {
          state.selectedWeek = keep;
        }
      } catch (e) {}
      const trav = !!w.travada;
      return `<section class="hj-set"><div class="hj-head"><h3>${esc(nome)}</h3><span class="hj-chips"><b class="hj-c t">${p.trab.length} trabalhando</b><b class="hj-c f">${p.folga.length} de folga</b>${p.aus.length ? `<b class="hj-c a">${p.aus.length} ausente${p.aus.length === 1 ? '' : 's'}</b>` : ''}${agoraMin !== null && p.trab.length ? `<b class="hj-c n">Agora: ${naLoja} na loja${almoco ? ' · ' + almoco + ' no almoço' : ''}</b>` : ''}</span></div>
        ${p.ferAberto ? `<p class="hj-fer">Feriado (loja aberta): ${esc(p.ferAberto)}</p>` : ''}
        <div class="hj-turnos">${grupos
          .map(
            (g) =>
              `<div class="hj-t"><span class="hj-tn" ${g.cor ? `style="border-color:${esc(g.cor)}"` : ''}>${esc(g.nome || '')} <small>${g.ini != null ? hhmm(g.ini) + '–' + hhmm(g.fim) : ''}</small></span><ul class="hj-ps">${g.ps.map((t) => pessoa(t, soVer || window.soVer() ? '' : k)).join('')}</ul></div>`,
          )
          .join('')}</div>
        ${p.folga.length ? `<p class="hj-l"><b>Folga:</b> ${p.folga.map((x) => esc(x.e.name.split(' ').slice(0, 2).join(' '))).join(', ')}</p>` : ''}
        ${p.aus.length ? `<p class="hj-l hj-aus"><b>Ausentes:</b> ${p.aus.map((x) => esc(x.e.name.split(' ').slice(0, 2).join(' ')) + ' <small>(' + esc(AUS(ausente(x.e, pos.key, pos.wi) || {})) + ')</small>').join(', ')}</p>` : ''}
        <div class="hj-pe"><span class="${erros ? 'hj-err' : 'hj-ok'}">${erros ? '⚠️ ' + erros + (erros === 1 ? ' aviso' : ' avisos') + ' na Semana ' + (pos.wi + 1) : '✓ Semana ' + (pos.wi + 1) + ' sem avisos'}${trav ? ' · 🔒 travada' : ''}</span>${soVer ? '' : `<span class="hj-bts"><button type="button" class="button outline" data-hj-dia="${k}">Ver o dia</button><button type="button" class="button outline" data-hj-abre="${k}">Abrir setor</button></span>`}</div></section>`;
    });
  }

  function abre() {
    fecha();
    const hoje = agoraIso(),
      now = new Date(),
      agoraMin = now.getHours() * 60 + now.getMinutes();
    const cid = typeof cidadeNome === 'function' ? cidadeNome() : '';
    const titulo = DAYS[now.getDay()][0].replace(/^./, (c) => c.toUpperCase()) + ', ' + short(now) + (cid ? ' · ' + cid : '');
    /* build 337: com outro ciclo na tela (ex.: já montando janeiro), mostra o ciclo de hoje, que está guardado, só para consulta */
    let corpo,
      pos = diaNaEscala(hoje),
      outro = '';
    if (!pos) {
      const r = noCicloDe(hoje, (ini) => {
        const p = diaNaEscala(hoje);
        return { ini, p, html: setores().map((k) => bloco(k, p, agoraMin, true)).join('') };
      });
      if (r && r.html) {
        pos = r.p;
        outro = r.ini;
        corpo = '<p class="hj-fer">A tela está no ciclo ' + cicloTxt(state.baseMonday) + '. Hoje é do ciclo ' + cicloTxt(outro) + ', mostrado aqui só para consulta. Para mexer nele, volte pela seta ◀ do ciclo.</p>' + r.html;
      }
    }
    if (outro) {
      /* já montado acima */
    } else if (!pos) corpo = '<p class="hist-vazio">Hoje não está dentro das 4 semanas da escala aberta. Avance o ciclo para ver o dia de hoje.</p>';
    else corpo = setores().map((k) => bloco(k, pos, agoraMin)).join('') || '<p class="hist-vazio">Nenhum setor com escala.</p>';
    const o = document.createElement('div');
    o.id = 'hojeOv';
    o.innerHTML = `<div class="hj-box" role="dialog" aria-label="Hoje"><header><div><h2>📅 Hoje · ${esc(titulo)}</h2><small>Agora são ${hhmm(agoraMin)}.${pos ? ' Semana ' + (pos.wi + 1) + ' do ciclo.' : ''}</small>${pos ? '<span class="hj-leg"><i class="hj-dot loja"></i>na loja <i class="hj-dot alm"></i>no almoço <i class="hj-dot antes"></i>fora do horário</span>' : ''}</div><div class="hj-top-bt"><button type="button" class="button outline" id="hojeImprimir">🖨️ Imprimir</button><button type="button" class="button outline hj-ponto" id="hjPonto">🕒 Conferir ponto</button><button type="button" class="button" id="hojeFechar">Fechar</button></div></header>${corpo}<label class="check-row hj-auto"><input type="checkbox" id="hjAuto" ${ls.get(KEY) === '0' ? '' : 'checked'}> Mostrar esta tela ao abrir o app (uma vez por dia)</label></div>`;
    document.body.appendChild(o);
    o.querySelector('#hojeFechar').onclick = fecha;
    o.querySelector('#hojeImprimir').onclick = imprime;
    o.addEventListener('click', (e) => {
      if (e.target === o) return fecha();
      const q = e.target.closest('[data-hj-p]');
      if (q) {
        const [k, i] = q.dataset.hjP.split('|');
        return abreFalta(k, +i, pos, abre);
      }
      const a = e.target.closest('[data-hj-abre]'),
        d = e.target.closest('[data-hj-dia]');
      if (a || d) {
        const k = (a || d).dataset.hjAbre || (a || d).dataset.hjDia;
        state.selectedSector = k;
        if (pos) state.selectedWeek = pos.wi;
        const sel = document.getElementById('sectorSelect');
        if (sel) sel.value = k;
        fecha();
        render();
        if (d && pos && typeof abreDia === 'function') setTimeout(() => abreDia(pos.key), 50);
      }
    });
    o.querySelector('#hjAuto').onchange = (e) => ls.set(KEY, e.target.checked ? '1' : '0');
    /* build 314: abre a conferência do ponto com o que já está guardado; o arquivo novo se abre lá dentro */
    o.querySelector('#hjPonto').onclick = () => {
      fecha();
      window.afdConferir.abre();
    };
    ls.set(VISTO, agoraIso());
  }
  /* build 311: imprime só a tela Hoje (folha A4 em pé, sem botões). O resto do app some só durante a impressão. */
  function imprime() {
    const velho = document.getElementById('hjPrintPage');
    if (velho) velho.remove();
    const st = document.createElement('style');
    st.id = 'hjPrintPage';
    st.textContent = '@page{size:A4 portrait;margin:9mm}';
    document.head.appendChild(st);
    document.body.classList.add('imprimindo-hoje');
    const fim = () => {
      document.body.classList.remove('imprimindo-hoje');
      st.remove();
      window.removeEventListener('afterprint', fim);
    };
    window.addEventListener('afterprint', fim);
    try {
      window.print();
    } finally {
      /* alguns navegadores não avisam o afterprint; no computador o print() já terminou aqui, no celular ele volta antes de a folha ficar pronta */
      setTimeout(fim, imprimeDireto() ? 60000 : 500);
    }
  }
  window.imprimeHoje = imprime;
  function fecha() {
    const o = document.getElementById('hojeOv');
    if (o) o.remove();
  }
  window.abreHoje = abre;
  document.addEventListener('click', (e) => {
    if (e.target.closest('#hojeBtn')) abre();
  });
  /* abre sozinha uma vez por dia, quando os dados da nuvem chegam */
  window.addEventListener('dados-prontos', () => {
    if (ls.get(KEY) === '0' || ls.get(VISTO) === agoraIso() || window.SEM_HOJE || (navigator.webdriver && !window.TESTE_HOJE)) return;
    setTimeout(() => {
      if (!document.querySelector('.ask-overlay,#adminOverlay,#histOverlay,#afdOv,#pontoPagina')) abre();
    }, 600);
  });
  /* build 302: Esc fecha a tela Hoje e o Relatório do mês (não mexe em nada da escala). Se tiver um balão de pergunta aberto, o Esc fica com ele. */
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape' || document.querySelector('.ask-overlay')) return;
    const h = document.getElementById('hojeFechar');
    if (h) return h.click();
    const r = document.querySelector('#afdOv [aria-label="Relatório do mês"] #afdFechar') || (!document.getElementById('afdNomesOv') && document.getElementById('afdFecha'));
    if (r) r.click();
  });
})();
