/* Conferência do ponto: importa o arquivo AFD do relógio (Portaria 1510 ou 671) e compara com a escala aberta.
   Tudo é lido no navegador; o arquivo não é enviado a lugar nenhum. */
(function () {
  /* build 298: norm guarda o resultado (o mesmo nome é normalizado milhares de vezes ao ler um AFD grande) */
  const normCache = new Map();
  const norm = (s) => {
    const k = String(s || '');
    let v = normCache.get(k);
    if (v === undefined) {
      if (normCache.size > 20000) normCache.clear();
      v = k.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
      normCache.set(k, v);
    }
    return v;
  };
  const hh = (n) => pad(Math.floor(n / 60)) + ':' + pad(n % 60);
  const dur = (n) => (n < 0 ? '-' : '') + Math.floor(Math.abs(n) / 60) + 'h' + pad(Math.abs(n) % 60);
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const TOL = 10; /* tolerância CLT de 10 min por dia */

  let nomesPonto = []; /* nomes (normalizados) do último arquivo lido */
  const lev = (a, b) => {
    let p = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const c = [i];
      for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      p = c;
    }
    return p[b.length];
  };
  /* nomes do ponto que já foram ligados a esta pessoa (guardados na ficha dela) */
  function aliasDe(e) {
    const r = state.roster && state.roster[state.selectedSector];
    if (!r) return [];
    for (const w of sector().weeks || []) {
      const i = w.employees.indexOf(e);
      if (i >= 0) return (r[i] && r[i].afdNome) || [];
    }
    return [];
  }
  /* build 301: lê linha por linha sem quebrar o arquivo inteiro de uma vez; a data só é montada quando muda
     (o AFD traz anos de batidas, centenas de milhares de linhas) */
  const num2 = (l, i) => +l.slice(i, i + 2);
  function parseAfd(text) {
    const names = {},
      punches = {}; /* iso -> pis -> [min] */
    let empresa = '',
      gerado = null /* build 314: quando o arquivo saiu do relógio */,
      rawD = null,
      d = null,
      dia = null;
    text = String(text);
    const n = text.length;
    for (let i = 0; i < n; ) {
      let j = text.indexOf('\n', i);
      if (j < 0) j = n;
      const fim = j > i && text.charCodeAt(j - 1) === 13 ? j - 1 : j,
        len = fim - i;
      const ini = i;
      i = j + 1;
      if (len < 10) continue;
      const t = text[ini + 9];
      if (t !== '3' && t !== '5' && t !== '1') continue;
      const l = text.slice(ini, fim),
        novo = len > 14 && l[14] === '-' && l.slice(10, 12) === '20';
      if (t === '1') {
        if (!empresa) {
          empresa = l.slice(37, 187).trim();
          const g = l.slice(220, 232);
          if (!novo && /^\d{12}$/.test(g)) gerado = { dia: g.slice(4, 8) + '-' + g.slice(2, 4) + '-' + g.slice(0, 2), min: num2(g, 8) * 60 + num2(g, 10) };
        }
      } else if (t === '5') {
        if (novo) names[l.slice(35, 47)] = l.slice(47, 99).trim();
        else names[l.slice(23, 35)] = l.slice(35, 87).trim();
      } else {
        let hr, pis, r;
        if (novo) {
          r = l.slice(10, 20);
          hr = num2(l, 21) * 60 + num2(l, 24);
          pis = l.slice(34, 46);
        } else {
          r = l.slice(10, 18);
          hr = num2(l, 18) * 60 + num2(l, 20);
          pis = l.slice(22, 34);
        }
        if (r !== rawD) {
          rawD = r;
          d = novo ? r : r.slice(4, 8) + '-' + r.slice(2, 4) + '-' + r.slice(0, 2);
          dia = /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : null;
        }
        if (!dia || !Number.isFinite(hr)) continue;
        const o = (punches[dia] = punches[dia] || {});
        (o[pis] = o[pis] || []).push(hr);
      }
    }
    Object.values(punches).forEach((o) => Object.keys(o).forEach((k) => (o[k] = [...new Set(o[k])].sort((a, b) => a - b))));
    nomesPonto = [...new Set(Object.values(names).map(norm))];
    return { names, punches, empresa, gerado, dias: Object.keys(punches).sort() };
  }

  /* acha o nome do AFD na equipe: igual; já ligado na ficha; primeiro + último nome iguais; nome do relógio cortado (30 letras);
     erro de digitação (até 2 letras) quando só há um candidato; ou nome curto na escala (ex.: "Elian") quando só um nome do ponto começa assim */
  /* build 298: durante uma leitura (guardar, desenhar, planejar) o mesmo nome do ponto é procurado na mesma equipe
     centenas de vezes (uma por dia do arquivo). Enquanto a leitura roda, guarda a resposta por equipe + nome. */
  let achaCache = null;
  function comCache(fn) {
    if (achaCache) return fn();
    achaCache = new WeakMap();
    try {
      return fn();
    } finally {
      achaCache = null;
    }
  }
  function acha(nome, emps) {
    if (!achaCache) return acha0(nome, emps);
    let m = achaCache.get(emps);
    if (!m) achaCache.set(emps, (m = new Map()));
    const k = state.selectedSector + '|' + nome;
    if (!m.has(k)) m.set(k, acha0(nome, emps));
    return m.get(k);
  }
  function acha0(nome, emps) {
    const n = norm(nome);
    let e = emps.find((x) => norm(x.name) === n) || emps.find((x) => aliasDe(x).includes(n));
    if (e) return e;
    const tk = n.split(' '),
      f = tk[0],
      u = tk[tk.length - 1];
    const c = emps.filter((x) => {
      const t = norm(x.name).split(' ');
      return t[0] === f && t[t.length - 1] === u;
    });
    if (c.length === 1) return c[0];
    /* quem já tem nome igual no ponto não entra nas aproximações (evita confundir pessoas parecidas) */
    const livre = (x) => !nomesPonto.includes(norm(x.name)) && !aliasDe(x).length;
    if (n.length >= 26) {
      const t = emps.filter((x) => livre(x) && norm(x.name).startsWith(n));
      if (t.length === 1) return t[0];
    }
    if (n.length >= 12) {
      const t = emps.filter((x) => {
        const m = norm(x.name);
        return livre(x) && Math.abs(m.length - n.length) <= 2 && lev(m, n) <= 2;
      });
      if (t.length === 1) return t[0];
    }
    if (nomesPonto.length) {
      const t = emps.filter((x) => {
        const m = norm(x.name).split(' ');
        return livre(x) && m.length < tk.length && m.every((p, k) => p === tk[k]) && nomesPonto.filter((o) => o.split(' ').slice(0, m.length).join(' ') === m.join(' ')).length === 1;
      });
      if (t.length === 1) return t[0];
    }
    return null;
  }

  /* data (aaaa-mm-dd) -> {wi, key} dentro do ciclo de 4 semanas */
  /* build 301: as 28 datas do ciclo são montadas uma vez por data inicial (antes: até 28 contas de data para cada dia do arquivo,
     e o AFD traz anos de histórico) */
  let cicloDias = { base: null, m: null };
  function diaNaEscala(isoD) {
    if (cicloDias.base !== state.baseMonday) {
      const m = new Map();
      for (let wi = 3; wi >= 0; wi--) DAYS.forEach((x) => m.set(iso(date(x[0], wi)), { wi, key: x[0] }));
      cicloDias = { base: state.baseMonday, m };
    }
    const r = cicloDias.m.get(isoD);
    return r ? { ...r } : null;
  }

  /* build 272: a conferência escolhe o setor (ou todos). Roda com o setor k como ativo e volta ao de antes */
  const setoresConta = () => (window.SETOR_TRAVADO ? [window.SETOR_TRAVADO] : Object.keys(SECTORS));
  function como(k, fn) {
    const orig = state.selectedSector;
    state.selectedSector = k;
    try {
      return fn();
    } finally {
      state.selectedSector = orig;
    }
  }
  function analisa(afd, isoD, k) {
    if (k === '__todos') {
      const ks = setoresConta(),
        /* só os setores que têm alguém batendo ponto neste relógio (setor sem uso não vira "faltou") */
        rs = ks.map((x) => ({ k: x, r: analisa(afd, isoD, x) })).filter(({ r }) => r.linhas.some((l) => l.batidas.length)),
        res = { iso: isoD, pos: rs.length ? rs[0].r.pos : diaNaEscala(isoD), linhas: [], fora: [], todos: true, setores: rs.map((x) => x.k), corte: Math.max(0, ...rs.map((x) => x.r.corte || 0)), diaCompleto: rs.some((x) => x.r.diaCompleto) };
      if (!rs.length) Object.assign(res, ultimoCorte(afd, isoD));
      rs.forEach(({ k: x, r }) => r.linhas.forEach((l) => res.linhas.push({ ...l, setor: SECTORS[x] })));
      /* fora de verdade = quem não achei em nenhum setor */
      const achados = new Set(rs.flatMap(({ r }) => r.linhas.filter((l) => l.batidas.length).map((l) => l.pis)));
      const vistos = new Set();
      rs.forEach(({ r }) => r.fora.forEach((f) => !achados.has(f.pis) && !vistos.has(f.pis) && (vistos.add(f.pis), res.fora.push({ ...f, outro: null }))));
      const peso = { erro: 0, atenção: 1, ok: 2, info: 3 };
      res.linhas.sort((a, b) => peso[a.nivel] - peso[b.nivel] || a.nome.localeCompare(b.nome));
      return res;
    }
    k = k || state.selectedSector;
    const r = como(k, () => analisa1(afd, isoD));
    r.linhas.forEach((l) => (l.k = k));
    /* quem não está neste setor: procura nos outros setores da conta, para separar "outro setor" de "nome desconhecido" */
    if (r.pos)
      r.fora.forEach((f) => {
        f.outro = null;
        for (const x of setoresConta()) {
          if (x === k) continue;
          const e = como(x, () => acha(f.nome, sector().weeks[r.pos.wi].employees));
          if (e) {
            f.outro = x;
            break;
          }
        }
      });
    return r;
  }
  /* build 285: até que horas o ponto foi coletado (a última batida do dia no arquivo) */
  function ultimoCorte(afd, isoD) {
    const todas = Object.values(afd.punches[isoD] || {}).flat();
    return { corte: todas.length ? Math.max(...todas) : 0, diaCompleto: isoD < afd.dias[afd.dias.length - 1] };
  }
  /* build 314: batidas corrigidas à mão na conferência (não mexe no arquivo do relógio):
     sector().pontoAj[data][nome] = { mais: { minuto: motivo }, menos: { minuto: 1 } } */
  function ajustaBatidas(sec, isoD, nome, v) {
    const a = sec && sec.pontoAj && sec.pontoAj[isoD] && sec.pontoAj[isoD][nome];
    if (!a) return v;
    return [...new Set([...v.filter((x) => !(a.menos || {})[x]), ...Object.keys(a.mais || {}).map(Number)])].sort((x, y) => x - y);
  }
  /* build 314: ficha da pessoa (cadastro do setor), para saber se é aprendiz de 4h */
  function fichaDe(e, w) {
    const rs = (state.roster && state.roster[state.selectedSector]) || [];
    return rs[w.employees.indexOf(e)] || {};
  }
  function analisa1(afd, isoD) {
    const pos = diaNaEscala(isoD),
      dia = afd.punches[isoD] || {},
      res = { iso: isoD, pos, linhas: [], fora: [], ...ultimoCorte(afd, isoD) };
    if (!pos) return res;
    const w = sector().weeks[pos.wi],
      emps = w.employees,
      ultimaData = afd.dias[afd.dias.length - 1],
      todas = Object.values(dia).flat(),
      corte = todas.length ? Math.max(...todas) : 0,
      diaCompleto = isoD < ultimaData;
    const usados = new Set();
    Object.entries(dia).forEach(([pis, v0]) => {
      const e = acha(afd.names[pis] || '', emps),
        v = e ? ajustaBatidas(sector(), isoD, e.name, v0) : v0;
      if (!e) {
        res.fora.push({ nome: afd.names[pis] || 'PIS ' + pis, v, pis });
        return;
      }
      usados.add(e);
      res.linhas.push({ ...linha(e, w, pos, v, corte, diaCompleto), pis, idx: emps.indexOf(e) });
    });
    emps.forEach((e, idx) => {
      if (usados.has(e)) return;
      if (typeof saiuDaSemana === 'function' && saiuDaSemana(e, pos.wi)) return; /* quem saiu da escala não entra na conferência */
      const l = linha(e, w, pos, ajustaBatidas(sector(), isoD, e.name, []), corte, diaCompleto);
      l.idx = idx;
      res.linhas.push(l);
    });
    const peso = { erro: 0, atenção: 1, ok: 2, info: 3 };
    res.linhas.sort((a, b) => peso[a.nivel] - peso[b.nivel] || a.nome.localeCompare(b.nome));
    return res;
  }

  function linha(e, w, pos, v, corte, diaCompleto) {
    const key = pos.key,
      out = { nome: e.name, batidas: v, prev: '', alertas: [], nivel: 'ok', saldo: null };
    const aus = ausente(e, key, pos.wi);
    let st = null,
      en = null,
      ls = null,
      le = null,
      carga = workDuration(w.model, pos.wi);
    /* build 314: feriado aberto com horário especial tem escala própria (antes aparecia como "loja fechada") */
    const dDia = date(key, pos.wi),
      ferAberto = typeof feriadoAberto === 'function' ? feriadoAberto(dDia) : null,
      ef = ferAberto ? escFeriado(iso(dDia)) : null,
      tFer = ef && ef.pessoas && ef.pessoas[e.name] !== undefined ? (ef.turnos || [])[ef.pessoas[e.name]] : null;
    const aprendiz = (out.aprendiz = !!fichaDe(e, w).aprendiz);
    const folga = ferAberto ? !tFer : closedDay(key, pos.wi) || (key === 'domingo' ? !e.sundayWork : effOff(e).includes(key));
    if (aus) {
      out.prev = AUS_TIPOS[aus.tipo] || 'Afastamento';
      if (v.length) out.alertas.push(['atenção', 'Bateu ponto durante ' + out.prev.toLowerCase()]);
    } else if (folga) {
      out.prev = ferAberto ? (ef && ef.ok ? 'Folga (feriado)' : 'Feriado sem escala') : closedDay(key, pos.wi) ? 'Loja fechada (feriado)' : 'Folga';
      if (v.length && !(ferAberto && !(ef && ef.ok))) out.alertas.push(['atenção', 'Bateu ponto no dia de folga']);
    } else if (tFer) {
      const m = turnoFerMin(tFer);
      st = m.a;
      en = m.b;
      if (m.alm) [ls, le] = m.alm;
      carga = m.trab;
      out.prev = hh(st) + '–' + hh(en) + (m.alm ? ' (almoço ' + hh(ls) + '–' + hh(le) + ')' : '') + ' · feriado';
    } else if (key === 'domingo') {
      const pl = sundayPlan(w, e);
      st = pl.st;
      en = pl.en;
      if (pl.brk) [ls, le] = pl.brk;
      carga = pl.work;
      out.prev = hh(st) + '–' + hh(en) + (pl.brk ? ' (almoço ' + hh(ls) + '–' + hh(le) + ')' : '');
    } else {
      const s = w.shifts[e.shift];
      st = mins(s.start);
      en = mins(s.end);
      ls = mins(s.lunchStart);
      le = mins(s.lunchEnd);
      out.prev = s.start + '–' + s.end + ' (almoço ' + s.lunchStart + '–' + s.lunchEnd + ')';
    }
    if (aprendiz) {
      carga = 240;
      ls = le = null;
      if (st !== null) {
        en = st + 240;
        out.prev = 'Aprendiz 4h';
      }
    }
    /* build 314: o painel usa estes números para os alertas "ao vivo" (não vão para o retrato guardado) */
    Object.assign(out, { st, en, ls, le, carga, folga: !!folga, ausencia: !!aus });
    if (st !== null) {
      out.escalado = true;
      if (!v.length) {
        out.semBatida = true;
        if (diaCompleto || corte > st + 60) out.alertas.push(['erro', 'Sem nenhuma batida (faltou ou não bateu o ponto)']);
        /* build 284: já passou do horário de entrada (com tolerância) e ainda não bateu — avisa antes de virar falta */
        else if (corte > st + TOL) out.alertas.push(['atenção', 'Ainda não bateu o ponto (entrada ' + hh(st) + '; ponto coletado até ' + hh(corte) + ')']);
      } else {
        if (!aprendiz && v[0] > st + TOL) out.alertas.push(['atenção', 'Chegou ' + hh(v[0]) + ' (' + (v[0] - st) + ' min depois das ' + hh(st) + ')']);
        /* build 285: entrou bem antes — parece outro turno (troca não lançada na escala) */
        if (key !== 'domingo' && !tFer && !aprendiz && v[0] < st - 40) {
          const s0 = w.shifts[e.shift],
            outros = w.shifts.map((s, i) => ({ s, i })).filter(({ s, i }) => i !== e.shift && (!s0.posto || !s.posto || s.posto === s0.posto) && Math.abs(mins(s.start) - v[0]) <= 20);
          if (outros.length) out.alertas.push(['atenção', 'Entrou ' + hh(v[0]) + ': parece o ' + outros[0].s.name + ' (' + outros[0].s.start + '), mas na escala está no ' + s0.name + ' (' + s0.start + ') — troca de turno não lançada?']);
          else out.alertas.push(['info', 'Chegou ' + hh(v[0]) + ' (' + (st - v[0]) + ' min antes das ' + hh(st) + ')']);
        }
        /* build 285: saída/volta do almoço longe do horário da escala */
        const s1 = key === 'domingo' || tFer ? null : w.shifts[e.shift];
        if (ls !== null && v.length >= 2 && !(s1 && s1.almocoLivre) && carga > 360) {
          if (Math.abs(v[1] - ls) > 30) out.alertas.push(['atenção', 'Saiu pro almoço ' + hh(v[1]) + ' (escala ' + hh(ls) + ')']);
          if (v.length >= 3 && le !== null && v[2] - le > 30 && v[2] - v[1] <= 120) out.alertas.push(['atenção', 'Voltou do almoço ' + hh(v[2]) + ' (escala ' + hh(le) + ')']);
        }
        const pares = [];
        for (let i = 0; i + 1 < v.length; i += 2) pares.push([v[i], v[i + 1]]);
        const ints = [];
        for (let i = 1; i + 1 < v.length; i += 2) ints.push(v[i + 1] - v[i]);
        const aberto = v.length % 2 === 1;
        pares.forEach(([a, b]) => b - a > 360 && out.alertas.push(['erro', 'Mais de 6h seguidas sem pausa (' + hh(a) + '–' + hh(b) + ')']));
        if (ints.length) {
          const a = Math.max(...ints);
          if (a > 120) out.alertas.push(['erro', 'Almoço de ' + dur(a) + ' (' + (a - 120) + ' min acima de 2h)']);
          else if (a < 110 && carga > 360) out.alertas.push(['atenção', 'Almoço de ' + dur(a) + ' (abaixo de 1h50)']);
          ints.filter((x) => x !== a).forEach((x) => out.alertas.push(['info', 'Pausa extra de ' + dur(x)]));
        }
        if (aberto) {
          if (diaCompleto) out.alertas.push(['atenção', 'Batida ímpar: falta a saída (última ' + hh(v[v.length - 1]) + ')']);
          else if (!ints.length && v[0] + 360 < corte) out.alertas.push(['erro', 'Desde ' + hh(v[0]) + ' sem pausa registrada']);
        } else {
          const trab = pares.reduce((t, [a, b]) => t + (b - a), 0);
          out.saldo = trab - carga;
          if (v.length === 2 && carga > 360 && trab < carga - 60 && !diaCompleto) out.alertas.push(['info', 'Em intervalo desde ' + hh(v[1])]);
          else {
            if (trab > 360 && !ints.length) out.alertas.push(['erro', 'Trabalhou ' + dur(trab) + ' sem intervalo']);
            if (aprendiz && out.saldo > 0) out.alertas.push(['erro', 'Aprendiz passou das 4h em ' + dur(out.saldo) + ' (não pode fazer hora extra)']);
            else if (out.saldo > 90) out.alertas.push(['erro', 'Hora extra de ' + dur(out.saldo) + ' (máx. 1h30)']);
            else if (out.saldo > TOL) out.alertas.push(['info', 'Hora extra de ' + dur(out.saldo)]);
            else if (out.saldo < -TOL) out.alertas.push(['atenção', 'Ficou ' + dur(-out.saldo) + ' abaixo da jornada']);
            if (!aprendiz && v[v.length - 1] < en - TOL - 15 && out.saldo < -TOL) out.alertas.push(['atenção', 'Saiu ' + hh(v[v.length - 1]) + ', antes das ' + hh(en)]);
          }
        }
      }
    }
    const peso = { erro: 0, atenção: 1, info: 2 };
    out.alertas.sort((a, b) => peso[a[0]] - peso[b[0]]);
    out.nivel = out.alertas.some((a) => a[0] === 'erro') ? 'erro' : out.alertas.some((a) => a[0] === 'atenção') ? 'atenção' : out.alertas.length ? 'info' : 'ok';
    return out;
  }

  let afdAtual = null,
    setorConf = null;
  function fecha() {
    if (window.pontoPainel) window.pontoPainel.para();
    const o = document.getElementById('afdOv');
    if (o) o.remove();
  }
  /* build 272: separa quem é de outro setor (com atalho para conferir lá) de quem não está em nenhuma escala */
  function foraHtml(r) {
    if (!r.fora.length) return '';
    const bat = (x) => esc(x.nome) + ' (' + x.v.map(hh).join(' ') + ')';
    const porSetor = {};
    r.fora.filter((x) => x.outro).forEach((x) => (porSetor[x.outro] = porSetor[x.outro] || []).push(x));
    const sem = r.fora.filter((x) => !x.outro);
    let h = '';
    const ks = Object.keys(porSetor);
    if (ks.length)
      h += `<div class="afd-outros"><p class="helper"><b>De outros setores</b> (bateram no mesmo relógio; não entram nesta conferência):</p>${ks
        .map(
          (k) =>
            `<p class="helper"><button type="button" class="button outline afd-ir" data-afd-setor="${k}">Conferir ${esc(SECTORS[k])} (${porSetor[k].length})</button> <small>${porSetor[k].map((x) => esc(x.nome)).join(', ')}</small></p>`,
        )
        .join('')}</div>`;
    if (sem.length)
      h += `<p class="helper"><b>${r.todos ? 'Bateram ponto e não estão em nenhuma escala' : 'Bateram ponto e não estão em nenhuma escala' + (window.SETOR_TRAVADO ? ' deste setor' : '')} (nome diferente ou pessoa nova):</b> ${sem.map(bat).join('; ')}</p>`;
    return h;
  }
  function desenha(isoD) {
    return comCache(() => desenha0(isoD));
  }
  /* build 314: a tela é o painel do ponto.js, no formato da conferência do Metas da Loja */
  function desenha0(isoD) {
    fecha();
    const ks = setoresConta();
    /* build 272: quem tem mais de um setor já abre em "Todos os setores" */
    if (!setorConf || (setorConf !== '__todos' && !ks.includes(setorConf)) || (setorConf === '__todos' && ks.length < 2)) setorConf = ks.length > 1 ? '__todos' : state.selectedSector;
    window.pontoPainel.mostra({
      afd: afdAtual,
      iso: isoD,
      r: afdAtual && isoD ? analisa(afdAtual, isoD, setorConf) : null,
      ks,
      setor: setorConf,
      trocaSetor(k) {
        setorConf = k;
        desenha(isoD);
      },
    });
  }

  /* build 286: um botão de copiar para cada setor com alerta (cada encarregado recebe só o dele) */
  function copiaSetoresHtml(r) {
    const ks = [...new Set(r.linhas.filter((x) => x.nivel === 'erro' || x.nivel === 'atenção').map((x) => x.k))].filter(Boolean);
    if (!ks.length) return '';
    return `<div class="afd-copia-setores"><b>📋 Copiar para o encarregado:</b> ${ks
      .map((k) => {
        const n = r.linhas.filter((x) => x.k === k && (x.nivel === 'erro' || x.nivel === 'atenção')).length;
        return `<button type="button" class="button outline" data-afd-copia="${k}">${esc(SECTORS[k])} (${n})</button>`;
      })
      .join('')}</div>`;
  }
  /* build 285: texto dos alertas para colar no WhatsApp do encarregado */
  function textoAlertas(r, soSetor) {
    const DIAS = { domingo: 'Domingo', segunda: 'Segunda', terça: 'Terça', quarta: 'Quarta', quinta: 'Quinta', sexta: 'Sexta', sábado: 'Sábado' };
    const dBr = r.iso.split('-').reverse().join('/').slice(0, 5);
    const ls = r.linhas.filter((x) => (x.nivel === 'erro' || x.nivel === 'atenção') && (!soSetor || x.k === soSetor));
    let t = '*Conferência do ponto · ' + (soSetor ? SECTORS[soSetor] + ' · ' : '') + (DIAS[r.pos.key] || r.pos.key) + ' ' + dBr + '*\n' + (r.diaCompleto ? 'Ponto do dia inteiro' : 'Ponto coletado até ' + hh(r.corte)) + '\n';
    if (!ls.length) return t + '\n✅ Nenhum problema.';
    const grupos = {};
    ls.forEach((x) => {
      const g = soSetor ? '' : SECTORS[x.k] || x.setor || '';
      (grupos[g] = grupos[g] || []).push(x);
    });
    Object.keys(grupos).forEach((g) => {
      t += '\n' + (g ? '*' + g + '*\n' : '');
      grupos[g].forEach((x) => {
        const al = [...(x.agora || []).map((a) => a.k + ': ' + a.t), ...x.alertas.filter((a) => a[0] !== 'info').map((a) => a[1])];
        t += (x.nivel === 'erro' ? '🔴 ' : '🟠 ') + x.nome + ' (' + (x.prev0 || x.prev) + '): ' + al.join('; ') + '\n';
      });
    });
    return t.trim();
  }
  function copia(txt, setor) {
    window.__ultimaCopia = txt;
    const ok = () => toast('Alertas ' + (setor ? 'de ' + setor + ' ' : '') + 'copiados. É só colar no WhatsApp do encarregado.', true);
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(ok, () => copiaVelho(txt, ok));
    else copiaVelho(txt, ok);
  }
  function copiaVelho(txt, ok) {
    const ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      ok();
    } catch (e) {
      toast('Não consegui copiar. Selecione o texto e copie à mão.');
    }
    ta.remove();
  }

  /* build 285: lança falta/atestado direto da conferência (pergunta se recalcula as folgas) */
  async function lancaFalta(ref, isoD) {
    const [k, idx] = ref.split('|');
    const nome = como(k, () => (roster()[+idx] || {}).name || '');
    const tipo = await askEscolha('Lançar o quê para ' + nome + ' em ' + isoD.split('-').reverse().join('/') + '?', [
      ['falta', 'Falta'],
      ['atestado', 'Atestado'],
      ['outro', 'Afastamento'],
    ]);
    if (!tipo) return;
    const rec = await askEscolha('As folgas e os domingos das outras pessoas:\n\nSemana travada não muda.', [
      ['so', 'Não mexer (só registrar)'],
      ['recalc', 'Recalcular'],
    ]);
    if (!rec) return;
    const orig = state.selectedSector;
    state.selectedSector = k;
    try {
      snapDesfazer && snapDesfazer();
    } catch (e) {}
    addAusencia(+idx, tipo, isoD, isoD, rec === 'recalc');
    state.selectedSector = orig;
    if (typeof save === 'function') save();
    render();
    desenha(isoD);
  }

  /* build 285: resumo da semana por pessoa (dias com ponto no arquivo) */
  function resumoSemana(isoD) {
    const pos = diaNaEscala(isoD);
    if (!pos) return;
    const dias = afdAtual.dias.filter((d) => {
      const p = diaNaEscala(d);
      return p && p.wi === pos.wi;
    });
    const pessoas = {};
    dias.forEach((d) => {
      const r = analisa(afdAtual, d, setorConf);
      r.linhas.forEach((l) => {
        const id = (l.k || '') + '|' + l.nome;
        const p = (pessoas[id] = pessoas[id] || { nome: l.nome, setor: l.setor || '', atrasos: 0, faltas: 0, saldo: 0, extras: 0, erros: 0 });
        l.alertas.forEach((a) => {
          if (/^Chegou .*depois/.test(a[1])) p.atrasos++;
          if (/^Sem nenhuma batida/.test(a[1])) p.faltas++;
          if (a[0] === 'erro') p.erros++;
        });
        if (l.saldo !== null) {
          p.saldo += l.saldo;
          if (l.saldo > TOL) p.extras += l.saldo;
        }
      });
    });
    const lista = Object.values(pessoas).sort((a, b) => b.faltas - a.faltas || b.atrasos - a.atrasos || Math.abs(b.saldo) - Math.abs(a.saldo) || a.nome.localeCompare(b.nome));
    const todos = setorConf === '__todos';
    fecha();
    const o = document.createElement('div');
    o.id = 'afdOv';
    o.className = 'afd-ov';
    const sal = (n) => (n > TOL ? '<b class="afd-mais">+' + dur(n) + '</b>' : n < -TOL ? '<b class="afd-menos">' + dur(n) + '</b>' : '0h00');
    o.innerHTML = `<div class="afd-box" role="dialog" aria-label="Resumo da semana do ponto"><div class="afd-top"><h3>Resumo da semana ${pos.wi + 1} · ponto</h3><button type="button" class="button outline" id="afdVolta">Voltar ao dia</button></div>
      <p class="helper">Dias com ponto no arquivo: <b>${dias.map((d) => d.split('-').reverse().join('/').slice(0, 5)).join(', ')}</b>. Saldo = horas trabalhadas menos a jornada (só dias com entrada e saída).</p>
      <div class="afd-scroll"><table class="afd-tbl afd-resumo"><thead><tr><th>Colaboradora</th>${todos ? '<th>Setor</th>' : ''}<th>Faltas</th><th>Atrasos</th><th>Hora extra</th><th>Saldo</th></tr></thead><tbody>${lista
        .map(
          (p) =>
            `<tr class="${p.faltas || p.erros ? 'afd-erro' : p.atrasos ? 'afd-atenção' : ''}"><td>${esc(p.nome)}</td>${todos ? '<td>' + esc(p.setor) + '</td>' : ''}<td>${p.faltas || '—'}</td><td>${p.atrasos || '—'}</td><td>${p.extras ? dur(p.extras) : '—'}</td><td>${sal(p.saldo)}</td></tr>`,
        )
        .join('')}</tbody></table></div></div>`;
    document.body.appendChild(o);
    o.querySelector('#afdVolta').onclick = () => desenha(isoD);
    o.addEventListener('click', (ev) => ev.target === o && fecha());
  }

  /* build 314: abre a conferência sem precisar do arquivo, com as batidas já guardadas na conta */
  const infoPonto = (sec) => (sec && sec.pontoInfo) || null;
  function salvoNaConta() {
    const punches = {},
      names = {};
    let info = null;
    setoresConta().forEach((k) => {
      const sec = state.sectors[k];
      if (!sec || !sec.ponto) return;
      const a = afdDoPonto(sec);
      Object.entries(a.punches).forEach(([d, o]) => Object.assign((punches[d] = punches[d] || {}), o));
      Object.assign(names, a.names);
      const i = infoPonto(sec);
      if (i && (!info || i.lido > info.lido)) info = i;
    });
    const dias = Object.keys(punches).sort();
    if (!dias.length) return null;
    return { names, punches, dias, empresa: (info && info.empresa) || '', gerado: (info && info.gerado) || null, lido: (info && info.lido) || '', salvo: true };
  }
  function abreConferencia(isoD) {
    const s = salvoNaConta();
    /* o arquivo aberto agora há pouco vale mais que o guardado, a não ser que outra conta esteja aberta ou alguém tenha enviado um mais novo */
    if (!afdAtual || afdAtual.salvo || afdAtual.sectors !== state.sectors || (s && s.lido > (afdAtual.lido || ''))) afdAtual = s;
    if (!afdAtual) return desenha(null);
    const dentro = afdAtual.dias.filter((d) => diaNaEscala(d));
    desenha(isoD || dentro[dentro.length - 1] || afdAtual.dias[afdAtual.dias.length - 1]);
  }
  /* liga os nomes do relógio aos da escala sem sair da conferência */
  async function ligaNomes(k, isoD) {
    const orig = state.selectedSector;
    state.selectedSector = k;
    let r;
    try {
      r = await conferirNomes(afdAtual, 'Salvar');
    } finally {
      state.selectedSector = orig;
    }
    if (r !== 'mudou') return;
    guardaConferencia(afdAtual);
    render();
    desenha(isoD);
  }
  window.afdConferir = { parseAfd, analisa, desenha, abre: abreConferencia, ligaNomes, lancaFalta, resumoSemana, copia, textoAlertas, copiaSetoresHtml, foraHtml, fecha, como, ajustaBatidas, diaNaEscala, setoresConta };

  /* ===== build 293: relatório do mês (faltas, atestados, férias, atrasos, horas extras e saldo por pessoa) =====
     As batidas ficam guardadas em sector().ponto (até 90 dias) e, para cada dia completo já conferido, um retrato do
     resultado em sector().confDia (até 400 dias) — assim o mês continua certo mesmo depois que o ciclo da escala muda. */
  const CONF_MAX = 400;
  /* build 300: atraso de 2h ou mais num dia quase sempre é ponto esquecido (bateu só na volta do almoço, por ex.) */
  const ATRASO_GRANDE = 120;
  function retrato(r) {
    const o = {};
    r.linhas.forEach((l) => {
      o[l.nome] = { p: l.prev, a: l.alertas.filter((a) => a[0] !== 'info'), s: l.saldo };
    });
    return o;
  }
  function guardaRetrato(sec, isoD, r) {
    sec.confDia = sec.confDia && typeof sec.confDia === 'object' ? sec.confDia : {};
    sec.confDia[isoD] = retrato(r);
    const ks = Object.keys(sec.confDia).sort();
    ks.slice(0, Math.max(0, ks.length - CONF_MAX)).forEach((x) => delete sec.confDia[x]);
  }
  function guardaConferencia(afd) {
    return comCache(() => guardaConferencia0(afd));
  }
  function guardaConferencia0(afd) {
    const ult = afd.dias[afd.dias.length - 1];
    setoresConta().forEach((k) =>
      como(k, () => {
        const sec = sector();
        if (!sec || !sec.weeks || !sec.weeks[0] || !sec.weeks[0].employees.some((e) => e.name && !/^colaboradora \d+$/i.test(e.name))) return;
        guardaHistorico(afd);
        sec.pontoInfo = { empresa: afd.empresa || '', gerado: afd.gerado || null, lido: afd.lido || new Date().toISOString() };
        /* build 314: ninguém deste setor foi reconhecido no arquivo (nomes diferentes ou relógio de outra loja):
           não guarda o dia como "todo mundo faltou" no Relatório do mês */
        const emps = sec.weeks[0].employees;
        if (!Object.values(afd.names).some((n) => acha(n, emps))) return;
        afd.dias.forEach((d) => {
          if (d >= ult || !diaNaEscala(d)) return; /* só dia completo e dentro do ciclo */
          guardaRetrato(sec, d, analisa1(afd, d));
        });
      }),
    );
    if (typeof save === 'function') save();
  }
  function afdDoPonto(sec) {
    const h = (sec && sec.ponto) || {},
      punches = {},
      names = {};
    Object.entries(h).forEach(([d, o]) => {
      punches[d] = {};
      Object.entries(o).forEach(([n, v]) => {
        punches[d][n] = ajustaBatidas(sec, d, n, v);
        names[n] = n;
      });
    });
    /* quem não tinha nenhuma batida no arquivo e ganhou uma lançada à mão */
    Object.entries((sec && sec.pontoAj) || {}).forEach(([d, o]) => {
      if (!punches[d]) return;
      Object.keys(o).forEach((n) => {
        const v = punches[d][n] || ajustaBatidas(sec, d, n, []);
        if (v.length) {
          punches[d][n] = v;
          names[n] = n;
        }
      });
    });
    return { punches, names, dias: Object.keys(punches).sort() };
  }
  function retratosDoCiclo() {
    setoresConta().forEach((k) =>
      como(k, () => {
        const sec = sector();
        if (!sec || !sec.ponto) return;
        const afd = afdDoPonto(sec),
          ult = afd.dias[afd.dias.length - 1];
        afd.dias.forEach((d) => {
          if (d < ult && diaNaEscala(d)) guardaRetrato(sec, d, analisa1(afd, d));
        });
      }),
    );
  }
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const nomeMes = (m) => MESES[+m.slice(5, 7) - 1] + ' de ' + m.slice(0, 4);
  function hojeIso() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function relatorio(mes, setorSel) {
    const hoje = hojeIso(),
      pessoas = {},
      diasConf = new Set();
    const ks = setorSel === '__todos' ? setoresConta() : [setorSel];
    ks.forEach((k) =>
      como(k, () => {
        const sec = sector();
        if (!sec || !sec.weeks) return;
        const afd = afdDoPonto(sec),
          ult = afd.dias[afd.dias.length - 1];
        const P = (n) => (pessoas[k + '|' + n] = pessoas[k + '|' + n] || { nome: n, k, setor: SECTORS[k], dias: 0, faltas: new Set(), atestado: new Set(), ferias: new Set(), outro: new Set(), atrasos: 0, atrasoMin: 0, atrasosGrandes: 0, extra: 0, menos: 0, saldo: 0, det: {} });
        /* build 300: o que aconteceu em cada dia, para abrir ao clicar no nome */
        const D = (p, d) => (p.det[d] = p.det[d] || { d, prev: '', bat: null, alertas: [], saldo: null, aus: '' });
        /* dias do mês: ao vivo (ciclo atual com batidas) ou pelo retrato guardado */
        const ini = mes + '-01',
          fimMes = mes + '-31';
        const dias = new Set([...afd.dias, ...Object.keys(sec.confDia || {})].filter((d) => d >= ini && d <= fimMes && d <= hoje));
        [...dias].sort().forEach((d) => {
          let r = null;
          if (afd.punches[d] && diaNaEscala(d) && d < ult) {
            const a = analisa1(afd, d);
            guardaRetrato(sec, d, a);
            r = retrato(a);
          } else if (sec.confDia && sec.confDia[d]) r = sec.confDia[d];
          if (!r) return;
          diasConf.add(d);
          Object.entries(r).forEach(([n, x]) => {
            const p = P(n);
            const v = afd.punches[d] && afd.punches[d][n];
            if ((v && v.length) || (x.s !== null && x.s !== undefined)) p.dias++;
            const al2 = [];
            x.a.forEach((al) => {
              const t = al[1];
              if (/^Sem nenhuma batida/.test(t)) p.faltas.add(d);
              const m = t.match(/^Chegou \d\d:\d\d \((\d+) min depois/);
              if (m) {
                p.atrasos++;
                p.atrasoMin += +m[1];
                if (+m[1] >= ATRASO_GRANDE) {
                  p.atrasosGrandes++;
                  al2.push([al[0], t, 'esquecido']);
                  return;
                }
              }
              al2.push(al);
            });
            if (typeof x.s === 'number') {
              p.saldo += x.s;
              if (x.s > TOL) p.extra += x.s;
              if (x.s < -TOL) p.menos += -x.s;
            }
            if (al2.length || (typeof x.s === 'number' && Math.abs(x.s) > TOL)) {
              const o = D(p, d);
              o.prev = x.p || '';
              o.bat = v && v.length ? v : null;
              o.alertas = al2;
              o.saldo = typeof x.s === 'number' ? x.s : null;
            }
          });
        });
        /* ausências lançadas (férias, atestado, falta, afastamento) — contam os dias do mês, até hoje */
        (state.roster[k] || []).forEach((rp) =>
          (rp.aus || []).forEach((a) => {
            if (!['falta', 'atestado', 'ferias', 'outro'].includes(a.tipo)) return;
            for (let d = a.de; d <= a.ate && d <= fimMes; d = addIso(d, 1)) {
              if (d < ini || d > hoje) continue;
              const p = P(rp.name);
              (a.tipo === 'falta' ? p.faltas : p[a.tipo]).add(d);
              D(p, d).aus = AUS_TIPOS[a.tipo] || 'Afastamento';
            }
          }),
        );
      }),
    );
    const lista = Object.values(pessoas)
      .filter((p) => p.dias || p.faltas.size || p.atestado.size || p.ferias.size || p.outro.size)
      .sort((a, b) => a.setor.localeCompare(b.setor) || a.nome.localeCompare(b.nome));
    return { mes, lista, diasConf: [...diasConf].sort(), ks };
  }
  function addIso(d, n) {
    const x = new Date(d + 'T12:00:00');
    x.setDate(x.getDate() + n);
    return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  }
  const brD = (d) => d.slice(8, 10) + '/' + d.slice(5, 7);
  function textoRelatorio(R, k) {
    const ls = R.lista.filter((p) => !k || p.k === k);
    let t = '*Relatório do mês · ' + (k ? SECTORS[k] + ' · ' : '') + nomeMes(R.mes) + '*' + (typeof cidadeNome === 'function' && cidadeNome() ? ' · ' + cidadeNome() : '') + '\n';
    t += 'Dias conferidos: ' + R.diasConf.length + '\n';
    let g = '';
    ls.forEach((p) => {
      if (!k && p.setor !== g) {
        g = p.setor;
        t += '\n*' + g + '*\n';
      }
      const it = itensPessoa(p);
      t += '• ' + p.nome + ': ' + (it.length ? it.join('; ') : 'sem ocorrências') + ' · saldo ' + (p.saldo >= 0 ? '+' : '') + dur(p.saldo) + '\n';
    });
    return t.trim();
  }
  function csvRelatorio(R) {
    const c = (v) => '"' + String(v).replace(/"/g, '""') + '"';
    const linhas = [['Colaboradora', 'Setor', 'Dias com ponto', 'Faltas', 'Datas das faltas', 'Atestado (dias)', 'Férias (dias)', 'Afastamento (dias)', 'Atrasos', 'Minutos de atraso', 'Hora extra', 'Horas a menos', 'Saldo']];
    R.lista.forEach((p) => linhas.push([p.nome, p.setor, p.dias, p.faltas.size, [...p.faltas].sort().map(brD).join(' '), p.atestado.size, p.ferias.size, p.outro.size, p.atrasos, p.atrasoMin, dur(p.extra), dur(p.menos), dur(p.saldo)]));
    return '\ufeff' + linhas.map((l) => l.map(c).join(';')).join('\r\n');
  }
  function mesesDisponiveis() {
    const s = new Set([hojeIso().slice(0, 7)]);
    setoresConta().forEach((k) => {
      const sec = state.sectors[k];
      if (!sec) return;
      Object.keys(sec.ponto || {}).forEach((d) => s.add(d.slice(0, 7)));
      Object.keys(sec.confDia || {}).forEach((d) => s.add(d.slice(0, 7)));
    });
    return [...s].sort().reverse();
  }
  let relMes = null,
    relSetor = null,
    relOrdem = null /* build 300: { k: coluna, dir: 1 crescente | -1 decrescente }; null = por setor e nome */,
    relAbertos = new Set(); /* pessoas com os dias abertos (setor|nome) */
  const DSEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const vazio = '<span class="rel-zero">—</span>';
  function colunasRel(todos) {
    return [
      { k: 'nome', t: 'Colaboradora', v: (p) => p.nome, txt: 1 },
      todos && { k: 'setor', t: 'Setor', v: (p) => p.setor, txt: 1 },
      { k: 'saldo', t: 'Saldo', v: (p) => p.saldo },
      { k: 'dias', t: 'Dias c/ ponto', v: (p) => p.dias },
      { k: 'faltas', t: 'Faltas', v: (p) => p.faltas.size },
      { k: 'atestado', t: 'Atestado', v: (p) => p.atestado.size },
      { k: 'ferias', t: 'Férias', v: (p) => p.ferias.size },
      { k: 'atrasos', t: 'Atrasos', v: (p) => p.atrasoMin },
      { k: 'extra', t: 'Hora extra', v: (p) => p.extra },
      { k: 'menos', t: 'Horas a menos', v: (p) => p.menos },
    ].filter(Boolean);
  }
  const saldoHtml = (x) => (x > TOL ? '<b class="afd-mais">+' + dur(x) + '</b>' : x < -TOL ? '<b class="afd-menos">' + dur(x) + '</b>' : '<span class="rel-zero">0h00</span>');
  function totaisRel(ls) {
    const t = { faltas: 0, atestado: 0, ferias: 0, atrasos: 0, atrasoMin: 0, extra: 0, menos: 0, saldo: 0 };
    ls.forEach((p) => {
      t.faltas += p.faltas.size;
      t.atestado += p.atestado.size;
      t.ferias += p.ferias.size;
      t.atrasos += p.atrasos;
      t.atrasoMin += p.atrasoMin;
      t.extra += p.extra;
      t.menos += p.menos;
      t.saldo += p.saldo;
    });
    return t;
  }
  function linhaTotal(rotulo, t, todos) {
    const n = (x) => x || vazio;
    return `<tr class="rel-total"><td>${esc(rotulo)}</td>${todos ? '<td></td>' : ''}<td>${saldoHtml(t.saldo)}</td><td></td><td>${n(t.faltas)}</td><td>${n(t.atestado)}</td><td>${n(t.ferias)}</td><td>${t.atrasos ? t.atrasos + ' <small>(' + dur(t.atrasoMin) + ')</small>' : vazio}</td><td>${t.extra ? '<b class="afd-mais">' + dur(t.extra) + '</b>' : vazio}</td><td>${t.menos ? '<b class="afd-menos">' + dur(t.menos) + '</b>' : vazio}</td></tr>`;
  }
  /* build 311: itens do resumo de uma pessoa (mesmos do texto para o encarregado) */
  function itensPessoa(p) {
    const it = [];
    if (p.faltas.size) it.push(p.faltas.size + ' falta(s) (' + [...p.faltas].sort().map(brD).join(', ') + ')');
    if (p.atestado.size) it.push(p.atestado.size + ' dia(s) de atestado');
    if (p.ferias.size) it.push(p.ferias.size + ' dia(s) de férias');
    if (p.outro && p.outro.size) it.push(p.outro.size + ' dia(s) de afastamento');
    if (p.atrasos) it.push(p.atrasos + ' atraso(s) (' + dur(p.atrasoMin) + ')');
    if (p.extra) it.push('hora extra ' + dur(p.extra));
    if (p.menos) it.push('horas a menos ' + dur(p.menos));
    return it;
  }
  /* build 311: os alertas de uma pessoa só, dia a dia, para colar no WhatsApp */
  function textoPessoa(p, mes) {
    const sal = (x) => (x > 0 ? '+' : '') + dur(x);
    let t = '*' + p.nome + '*' + (p.setor ? ' · ' + p.setor : '') + ' · ' + nomeMes(mes) + '\n';
    const it = itensPessoa(p);
    t += 'Saldo do mês: ' + sal(p.saldo) + (it.length ? ' · ' + it.join('; ') : '') + '\n';
    Object.values(p.det)
      .sort((a, b) => (a.d < b.d ? -1 : 1))
      .forEach((x) => {
        t += '\n*' + DSEM[new Date(x.d + 'T12:00:00').getDay()] + ' ' + brD(x.d) + '*';
        if (x.prev) t += ' · Escala: ' + x.prev;
        if (x.bat) t += ' · Batidas: ' + x.bat.map(hh).join(' ');
        if (typeof x.saldo === 'number') t += ' · Saldo do dia: ' + sal(x.saldo);
        t += '\n';
        if (x.aus) t += '• ' + x.aus + ' (lançado na escala)\n';
        x.alertas.forEach((a) => (t += '• ' + a[1] + (a[2] === 'esquecido' ? ' ⚠ provável ponto esquecido, confira' : '') + '\n'));
        if (!x.alertas.length && x.saldo > TOL) t += '• Hora extra de ' + dur(x.saldo) + '\n';
      });
    return t.trim();
  }
  /* os dias com algum problema (ou ausência lançada) daquela pessoa no mês */
  function diasHtml(p, id) {
    const ds = Object.values(p.det).sort((a, b) => (a.d < b.d ? -1 : 1));
    if (!ds.length) return '<p class="rel-ok">Nenhum dia com problema neste mês. ✅</p>';
    return (
      `<div class="rel-copia-p"><button type="button" class="button outline" data-rel-copia-p="${esc(id)}">📋 Copiar alertas de ${esc(p.nome.split(' ')[0])}</button></div>` +
      '<div class="rel-dias">' +
      ds
        .map((x) => {
          const esq = x.alertas.some((a) => a[2] === 'esquecido');
          const nivel = x.aus ? 'aus' : x.alertas.some((a) => a[0] === 'erro') ? 'erro' : esq ? 'esqd' : x.alertas.length ? 'atencao' : x.saldo > 0 ? 'mais' : 'menos';
          const itens = [];
          if (x.aus) itens.push('<li><b>' + esc(x.aus) + '</b> (lançado na escala)</li>');
          x.alertas.forEach((a) => itens.push('<li>' + esc(a[1]) + (a[2] === 'esquecido' ? ' <b class="rel-esq">⚠ provável ponto esquecido, confira</b>' : '') + '</li>'));
          if (!x.alertas.length && x.saldo > TOL) itens.push('<li>Hora extra de ' + dur(x.saldo) + '</li>');
          return `<div class="rel-dia rel-${nivel}"><div class="rel-dia-top"><b>${DSEM[new Date(x.d + 'T12:00:00').getDay()]} ${brD(x.d)}</b>${x.prev ? '<span>Escala: ' + esc(x.prev) + '</span>' : ''}${x.bat ? '<span>Batidas: ' + x.bat.map(hh).join(' · ') + '</span>' : ''}${typeof x.saldo === 'number' ? '<span>Saldo do dia: ' + saldoHtml(x.saldo) + '</span>' : ''}</div><ul>${itens.join('')}</ul></div>`;
        })
        .join('') +
      '</div>'
    );
  }
  function pintaRel(o, R, cols) {
    const todos = cols.some((c) => c.k === 'setor'),
      nc = cols.length;
    let ls = R.lista;
    if (relOrdem) {
      const c = cols.find((x) => x.k === relOrdem.k);
      if (c) ls = [...ls].sort((a, b) => (c.txt ? String(c.v(a)).localeCompare(String(c.v(b))) : c.v(a) - c.v(b)) * relOrdem.dir || a.nome.localeCompare(b.nome));
    }
    o.querySelectorAll('.rel-tbl th[data-ord]').forEach((th) => {
      const on = relOrdem && relOrdem.k === th.dataset.ord;
      th.classList.toggle('rel-ord', !!on);
      th.querySelector('.rel-seta').textContent = on ? (relOrdem.dir > 0 ? ' ▲' : ' ▼') : '';
    });
    const n = (x) => x || vazio;
    o.querySelector('.rel-tbl tbody').innerHTML =
      ls
        .map((p) => {
          const id = p.k + '|' + p.nome,
            aberto = relAbertos.has(id);
          return (
            `<tr class="${p.faltas.size ? 'afd-erro' : p.atrasos ? 'afd-atenção' : ''}${aberto ? ' rel-aberto' : ''}"><td><button type="button" class="rel-nome" data-rel-abre="${esc(id)}" aria-expanded="${aberto}"><span class="rel-tri">${aberto ? '▾' : '▸'}</span> ${esc(p.nome)}</button></td>${todos ? '<td>' + esc(p.setor) + '</td>' : ''}<td>${saldoHtml(p.saldo)}</td><td>${n(p.dias)}</td><td title="${[...p.faltas].sort().map(brD).join(', ')}">${n(p.faltas.size)}</td><td>${n(p.atestado.size)}</td><td>${n(p.ferias.size)}</td><td${p.atrasosGrandes ? ' class="rel-esq-td" title="Tem atraso de 2h ou mais num dia: provável ponto esquecido. Clique no nome para ver o dia."' : ''}>${p.atrasos ? p.atrasos + ' <small>(' + dur(p.atrasoMin) + ')</small>' + (p.atrasosGrandes ? ' <b class="rel-esq">⚠</b>' : '') : vazio}</td><td>${p.extra ? '<b class="afd-mais">' + dur(p.extra) + '</b>' : vazio}</td><td>${p.menos ? '<b class="afd-menos">' + dur(p.menos) + '</b>' : vazio}</td></tr>` +
            (aberto ? `<tr class="rel-det"><td colspan="${nc}">${diasHtml(p, id)}</td></tr>` : '')
          );
        })
        .join('') || `<tr><td colspan="${nc}">Nada neste mês ainda. Use "Conferir ponto" com o arquivo do relógio para os dias entrarem aqui.</td></tr>`;
    /* totais: um por setor (quando são vários) e o geral */
    let f = '';
    if (R.lista.length) {
      const ks = [...new Set(R.lista.map((p) => p.k))];
      if (ks.length > 1) ks.forEach((k) => (f += linhaTotal('Total ' + SECTORS[k], totaisRel(R.lista.filter((p) => p.k === k)), todos)));
      f += linhaTotal(ks.length > 1 ? 'Total geral' : 'Total', totaisRel(R.lista), todos);
    }
    o.querySelector('.rel-tbl tfoot').innerHTML = f;
    /* build 304: nome da coluna em cada célula (no celular cada pessoa vira uma ficha) */
    o.querySelectorAll('.rel-tbl tbody tr:not(.rel-det), .rel-tbl tfoot tr').forEach((tr) => {
      if (tr.cells.length === nc) [...tr.cells].forEach((td, i) => (td.dataset.label = cols[i].t));
    });
  }
  function abreRelatorio() {
    fecha();
    const ms = mesesDisponiveis();
    if (!relMes || !ms.includes(relMes)) relMes = ms[0];
    const ks = setoresConta().filter((k) => state.sectors[k] && state.sectors[k].weeks);
    if (!relSetor || (relSetor !== '__todos' && !ks.includes(relSetor))) relSetor = ks.length > 1 ? '__todos' : ks[0];
    const R = relatorio(relMes, relSetor),
      todos = relSetor === '__todos';
    const o = document.createElement('div');
    o.id = 'afdOv';
    o.className = 'afd-ov';
    const kComDado = [...new Set(R.lista.map((p) => p.k))];
    const cols = colunasRel(todos);
    o.innerHTML = `<div class="afd-box" role="dialog" aria-label="Relatório do mês"><div class="afd-top"><h3>📊 Relatório do mês</h3><button type="button" class="button outline" id="afdFechar">Fechar</button></div>
      <div class="afd-filtros"><label>Mês <select id="relMes">${ms.map((m) => `<option value="${m}" ${m === relMes ? 'selected' : ''}>${nomeMes(m)}</option>`).join('')}</select></label>${
        ks.length > 1 ? `<label>Setor <select id="relSetor"><option value="__todos" ${todos ? 'selected' : ''}>Todos os setores</option>${ks.map((k) => `<option value="${k}" ${relSetor === k ? 'selected' : ''}>${esc(SECTORS[k])}</option>`).join('')}</select></label>` : ''
      }<span class="afd-acoes"><button type="button" class="button outline" id="relCsv">⬇ Planilha (Excel)</button><button type="button" class="button outline" id="relImp">🖨 Imprimir</button></span></div>
      <p class="afd-coleta">Dias conferidos no mês: <b>${R.diasConf.length}</b>${R.diasConf.length ? ' (' + brD(R.diasConf[0]) + ' a ' + brD(R.diasConf[R.diasConf.length - 1]) + ')' : ''}. Entram os dias cujo ponto foi conferido no app (botão "Conferir ponto"). Férias, atestados e faltas lançados contam mesmo sem ponto.</p>
      ${kComDado.length ? `<div class="afd-copia-setores"><b>📋 Copiar para o encarregado:</b> ${kComDado.map((k) => `<button type="button" class="button outline" data-rel-copia="${k}">${esc(SECTORS[k])}</button>`).join('')}${kComDado.length > 1 ? '<button type="button" class="button outline" data-rel-copia="">Todos</button>' : ''}</div>` : ''}
      ${R.lista.length ? '<p class="rel-legenda"><span><i class="rel-bar erro"></i>teve falta</span><span><i class="rel-bar atencao"></i>teve atraso</span><span><b class="rel-esq">⚠</b> atraso de 2h ou mais num dia: provável ponto esquecido</span><span>Clique no <b>nome</b> para ver os dias · clique no <b>título da coluna</b> para ordenar</span></p>' : ''}
      <div class="afd-scroll rel-scroll"><table class="afd-tbl afd-resumo rel-tbl"><thead><tr>${cols.map((c) => `<th data-ord="${c.k}" title="Ordenar por ${c.t.toLowerCase()}">${c.t}<span class="rel-seta"></span></th>`).join('')}</tr></thead><tbody></tbody><tfoot></tfoot></table></div></div>`;
    document.body.appendChild(o);
    window.__relatorio = R;
    pintaRel(o, R, cols);
    o.querySelector('.rel-tbl').addEventListener('click', (ev) => {
      const th = ev.target.closest('th[data-ord]');
      if (th) {
        const c = cols.find((x) => x.k === th.dataset.ord);
        relOrdem = relOrdem && relOrdem.k === c.k ? { k: c.k, dir: -relOrdem.dir } : { k: c.k, dir: c.txt ? 1 : -1 };
        return pintaRel(o, R, cols);
      }
      const cp = ev.target.closest('[data-rel-copia-p]');
      if (cp) {
        const p = R.lista.find((x) => x.k + '|' + x.nome === cp.dataset.relCopiaP);
        if (p) copia(textoPessoa(p, R.mes), p.nome);
        return;
      }
      const bt = ev.target.closest('[data-rel-abre]');
      if (bt) {
        const id = bt.dataset.relAbre;
        relAbertos.has(id) ? relAbertos.delete(id) : relAbertos.add(id);
        pintaRel(o, R, cols);
      }
    });
    o.querySelector('#afdFechar').onclick = fecha;
    o.addEventListener('click', (ev) => ev.target === o && fecha());
    o.querySelector('#relMes').onchange = (ev) => {
      relMes = ev.target.value;
      abreRelatorio();
    };
    const rs = o.querySelector('#relSetor');
    if (rs)
      rs.onchange = (ev) => {
        relSetor = ev.target.value;
        abreRelatorio();
      };
    o.querySelectorAll('[data-rel-copia]').forEach((b) => (b.onclick = () => copia(textoRelatorio(R, b.dataset.relCopia || null), b.dataset.relCopia ? SECTORS[b.dataset.relCopia] : '')));
    o.querySelector('#relCsv').onclick = () => {
      const blob = new Blob([csvRelatorio(R)], { type: 'text/csv;charset=utf-8' }),
        a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'relatorio-ponto-' + R.mes + (todos ? '' : '-' + relSetor) + '.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(() => (URL.revokeObjectURL(a.href), a.remove()), 1000);
    };
    o.querySelector('#relImp').onclick = () => imprimeRelatorio(R, todos);
    if (typeof save === 'function') save(); /* retratos novos */
  }
  function imprimeRelatorio(R, todos) {
    const tb = o2();
    function o2() {
      return R.lista
        .map(
          (p) =>
            `<tr><td>${esc(p.nome)}</td>${todos ? '<td>' + esc(p.setor) + '</td>' : ''}<td>${p.dias || '—'}</td><td>${p.faltas.size ? p.faltas.size + ' <small>(' + [...p.faltas].sort().map(brD).join(', ') + ')</small>' : '—'}</td><td>${p.atestado.size || '—'}</td><td>${p.ferias.size || '—'}</td><td>${p.atrasos ? p.atrasos + ' (' + dur(p.atrasoMin) + ')' : '—'}</td><td>${p.extra ? dur(p.extra) : '—'}</td><td>${p.menos ? dur(p.menos) : '—'}</td><td>${(p.saldo >= 0 ? '+' : '') + dur(p.saldo)}</td></tr>`,
        )
        .join('');
    }
    /* build 300: total por setor e geral também na folha impressa */
    function totPrint() {
      if (!R.lista.length) return '';
      const ks = [...new Set(R.lista.map((p) => p.k))],
        l = (rot, t) => `<tr class="tot"><td>${esc(rot)}</td>${todos ? '<td></td>' : ''}<td></td><td>${t.faltas || '—'}</td><td>${t.atestado || '—'}</td><td>${t.ferias || '—'}</td><td>${t.atrasos ? t.atrasos + ' (' + dur(t.atrasoMin) + ')' : '—'}</td><td>${t.extra ? dur(t.extra) : '—'}</td><td>${t.menos ? dur(t.menos) : '—'}</td><td>${(t.saldo >= 0 ? '+' : '') + dur(t.saldo)}</td></tr>`;
      return (ks.length > 1 ? ks.map((k) => l('Total ' + SECTORS[k], totaisRel(R.lista.filter((p) => p.k === k)))).join('') : '') + l(ks.length > 1 ? 'Total geral' : 'Total', totaisRel(R.lista));
    }
    const tit = (typeof comCidade === 'function' ? comCidade : (x) => x)('Relatório do mês · ' + (todos ? 'Todos os setores' : SECTORS[relSetor]) + ' · ' + nomeMes(R.mes));
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(tit)}</title><style>@page{size:A4 landscape;margin:10mm}body{font:12px Arial,Helvetica,sans-serif;color:#111;margin:0}h1{font-size:18px;color:#173766;margin:0 0 4px}p{margin:0 0 10px;color:#333}table{width:100%;border-collapse:collapse}th{background:#173766;color:#fff;font-size:11px;padding:5px;text-align:left}td{border-bottom:1px solid #999;padding:5px;font-weight:bold}td small{font-weight:normal}tr:nth-child(even) td{background:#f3f5f9}tr.tot td{background:#e8edf5;border-top:2px solid #173766}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body><h1>${esc(tit)}</h1><p>Dias conferidos: ${R.diasConf.length}${R.diasConf.length ? ' (' + brD(R.diasConf[0]) + ' a ' + brD(R.diasConf[R.diasConf.length - 1]) + ')' : ''} · gerado em ${new Date().toLocaleString('pt-BR')}</p><table><thead><tr><th>Colaboradora</th>${todos ? '<th>Setor</th>' : ''}<th>Dias c/ ponto</th><th>Faltas</th><th>Atestado</th><th>Férias</th><th>Atrasos</th><th>Hora extra</th><th>Horas a menos</th><th>Saldo</th></tr></thead><tbody>${tb}</tbody><tfoot>${totPrint()}</tfoot></table><script>addEventListener('load',()=>setTimeout(()=>print(),300))<\/script></body></html>`;
    window.__ultimaImpressaoRel = html;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-3000px;top:0;width:1200px;height:900px;border:0';
    document.body.appendChild(f);
    f.srcdoc = html;
    setTimeout(() => f.remove(), 60000);
  }
  window.afdRelatorio = { relatorio, abreRelatorio, textoRelatorio, textoPessoa, csvRelatorio, guardaConferencia };
  document.addEventListener('click', (ev) => ev.target.closest && ev.target.closest('#relMesBtn') && abreRelatorio());
  document.addEventListener('click', (ev) => ev.target.closest && ev.target.closest('#pontoBtn') && abreConferencia());
  document.addEventListener('change', async (ev) => {
    const t = ev.target;
    if (!t || t.id !== 'afdFile' || !t.files || !t.files[0]) return;
    try {
      /* build 301: avisa na hora e deixa a tela mostrar o aviso antes de ler (arquivo de anos de ponto) */
      if (typeof toast === 'function') toast('Lendo o arquivo do ponto…', true);
      await new Promise((ok) => requestAnimationFrame(() => setTimeout(ok, 0)));
      const txt = await t.files[0].text();
      afdAtual = parseAfd(txt);
      t.value = '';
      if (!afdAtual.dias.length) return toast('Não encontrei batidas nesse arquivo. Use o AFD do relógio (arquivo .txt).');
      afdAtual.lido = new Date().toISOString();
      Object.defineProperty(afdAtual, 'sectors', { value: state.sectors, writable: true });
      try {
        guardaConferencia(afdAtual);
      } catch (x) {
        console.warn(x);
      }
      /* abre no último dia que está dentro do ciclo */
      const dentro = afdAtual.dias.filter((d) => diaNaEscala(d));
      desenha(dentro.length ? dentro[dentro.length - 1] : afdAtual.dias[afdAtual.dias.length - 1]);
    } catch (e) {
      toast('Não consegui ler o arquivo: ' + e.message);
    }
  });

  /* ===== importar o AFD para a escala: preenche turno, domingo e folgas das semanas e guarda histórico ===== */
  const HIST_MAX_DIAS = 90;
  const ABR = { domingo: 'dom', segunda: 'seg', terça: 'ter', quarta: 'qua', quinta: 'qui', sexta: 'sex', sábado: 'sáb' };
  const mediana = (a) => {
    const b = [...a].sort((x, y) => x - y);
    return b[Math.floor(b.length / 2)];
  };

  function planejar(afd) {
    return comCache(() => planejar0(afd));
  }
  function planejar0(afd) {
    const sec = sector(),
      plano = { semanas: [], naoAchados: [], ignoradas: [], dias: afd.dias.filter((d) => diaNaEscala(d)).length };
    const nomesEscala = new Set();
    for (let wi = 0; wi < 4; wi++) {
      const w = sec.weeks[wi];
      if (!w) continue;
      const mudancas = [];
      const diasComDado = DAYS.filter((d) => afd.punches[iso(date(d[0], wi))]);
      if (!diasComDado.length) continue;
      w.employees.forEach((e) => {
        nomesEscala.add(e.name);
        const pisDe = Object.keys(afd.names).filter((pis) => acha(afd.names[pis], [e]));
        const m = { nome: e.name, wi, e, shift: null, dom: null, offs: null, nota: [] };
        const firsts = [],
          sem = {};
        DAYS.forEach((d) => {
          const di = iso(date(d[0], wi)),
            dia = afd.punches[di];
          if (!dia) return;
          const v = pisDe.map((p) => dia[p]).find(Boolean) || [];
          sem[d[0]] = v;
          if (v.length && d[0] !== 'domingo') firsts.push(v[0]);
        });
        if (!pisDe.length) return;
        /* turno: o mais próximo da entrada típica */
        if (firsts.length && e.fixo === undefined && !ausente(e, 'segunda', wi)) {
          const f = mediana(firsts);
          let best = 0,
            bd = 1e9;
          w.shifts.forEach((s, j) => {
            const dd = Math.abs(mins(s.start) - f);
            if (dd < bd) ((bd = dd), (best = j));
          });
          if (bd <= 90 && best !== e.shift) m.shift = best;
        }
        /* domingo */
        if (sem.domingo !== undefined && !ausente(e, 'domingo', wi) && !closedDay('domingo', wi)) {
          const trab = sem.domingo.length > 0;
          if (trab !== !!e.sundayWork) m.dom = trab;
        }
        /* folgas: dia com movimento na loja em que a pessoa não bateu nada */
        if (!e.folgaFixa) {
          const dom = m.dom !== null ? m.dom : !!e.sundayWork;
          const offs = DAYS.filter((d) => d[0] !== 'domingo' && sem[d[0]] !== undefined && !sem[d[0]].length && !ausente(e, d[0], wi) && !closedDay(d[0], wi)).map((d) => d[0]);
          const lim = offLimit({ ...e, sundayWork: dom }, w.model);
          const atual = [...e.offDays].sort().join();
          if (offs.length && offs.length <= lim && offs.sort().join() !== atual) m.offs = offs;
          else if (offs.length > lim) m.nota.push('faltou/folgou em ' + offs.length + ' dias (limite ' + lim + ')');
        }
        if (m.shift !== null || m.dom !== null || m.offs || m.nota.length) mudancas.push(m);
      });
      plano.semanas.push({ wi, mudancas });
    }
    /* quem bateu e não está em nenhuma semana */
    const vistos = new Set();
    Object.values(afd.punches).forEach((o) => Object.keys(o).forEach((p) => vistos.add(p)));
    const emps = sec.weeks[0].employees;
    vistos.forEach((p) => {
      const n = afd.names[p] || 'PIS ' + p;
      if (!acha(n, emps)) plano.naoAchados.push(n);
    });
    plano.naoAchados = [...new Set(plano.naoAchados)].sort();
    return plano;
  }

  function guardaHistorico(afd) {
    return comCache(() => guardaHistorico0(afd));
  }
  function guardaHistorico0(afd) {
    const sec = sector(),
      emps = sec.weeks[0].employees,
      h = sec.ponto && typeof sec.ponto === 'object' ? sec.ponto : {};
    /* build 301: o AFD traz anos de histórico, mas só os últimos HIST_MAX_DIAS dias ficam. Vai do dia mais novo para o
       mais velho e para quando já há HIST_MAX_DIAS dias guardados mais novos (os mais velhos seriam apagados logo abaixo) */
    if (!afd.diasPorPis) {
      const m = new Map();
      Object.entries(afd.punches).forEach(([d, o]) => Object.keys(o).forEach((pis) => (m.get(pis) || m.set(pis, []).get(pis)).push(d)));
      Object.defineProperty(afd, 'diasPorPis', { value: m }); /* calculado uma vez por arquivo, para todos os setores */
    }
    const porPis = new Map(),
      comBatida = new Set();
    afd.diasPorPis.forEach((ds, pis) => {
      const e = acha(afd.names[pis] || '', emps);
      porPis.set(pis, e);
      if (e) ds.forEach((d) => comBatida.add(d));
    });
    const antigos = Object.keys(h),
      usa = new Set();
    for (const d of [...comBatida].sort().reverse()) {
      if (antigos.filter((x) => x > d).length + usa.size >= HIST_MAX_DIAS) break;
      usa.add(d);
    }
    /* grava na ordem do arquivo, como antes */
    Object.entries(afd.punches).forEach(([d, o]) => {
      if (!usa.has(d)) return;
      Object.entries(o).forEach(([pis, v]) => {
        const e = porPis.get(pis);
        if (e) (h[d] = h[d] || {})[e.name] = v;
      });
    });
    const dias = Object.keys(h).sort();
    dias.slice(0, Math.max(0, dias.length - HIST_MAX_DIAS)).forEach((d) => delete h[d]);
    sec.ponto = h;
    return Object.keys(h).length;
  }

  /* ===== conferir nomes: liga quem está sem par no ponto e adiciona quem bateu e não está na escala ===== */
  const PLACEHOLDER = /^colaboradora \d+$/i;
  function conferirNomes(afd, rotulo) {
    return new Promise((resolve) => {
      const sec = sector(),
        emps = sec.weeks[0].employees,
        sel = state.selectedSector;
      const idxDe = (e) => emps.indexOf(e);
      /* quem do ponto já tem par; quem sobra */
      const usados = new Set(),
        parDe = {};
      Object.keys(afd.names).forEach((pis) => {
        const e = acha(afd.names[pis], emps);
        if (e) {
          usados.add(e);
          parDe[pis] = e;
        }
      });
      const semPar = emps.filter((e) => !usados.has(e));
      const ultimo = afd.dias[afd.dias.length - 1],
        corte = new Date(new Date(ultimo + 'T12:00:00').getTime() - 45 * 864e5).toISOString().slice(0, 10);
      const outros = new Set();
      Object.keys(state.roster || {}).forEach((k) => {
        if (k !== sel) (state.roster[k] || []).forEach((r) => r && r.name && !PLACEHOLDER.test(r.name) && outros.add(norm(r.name)));
      });
      const dias = {},
        ultimoBate = {};
      const corteInativo = new Date(new Date(ultimo + 'T12:00:00').getTime() - 15 * 864e5).toISOString().slice(0, 10);
      Object.entries(afd.punches).forEach(([d, o]) => {
        if (d < corte) return;
        Object.keys(o).forEach((p) => {
          dias[p] = (dias[p] || 0) + 1;
          if (!ultimoBate[p] || d > ultimoBate[p]) ultimoBate[p] = d;
        });
      });
      const vistos = new Set(),
        sobras = [];
      let deOutros = 0;
      Object.keys(dias).forEach((pis) => {
        if (parDe[pis]) return;
        const nome = afd.names[pis] || 'PIS ' + pis,
          k = norm(nome);
        if (vistos.has(k)) return;
        vistos.add(k);
        if (outros.has(k)) {
          deOutros++;
          return;
        }
        sobras.push({ nome, k, dias: dias[pis], inativo: ultimoBate[pis] < corteInativo });
      });
      sobras.sort((x, y) => x.nome.localeCompare(y.nome, 'pt-BR'));
      const lista = [...new Set(Object.values(afd.names))].sort((x, y) => x.localeCompare(y, 'pt-BR'));
      const postos = hasPosts() ? postKeys() : [];
      const marcados = new Map(); /* norm -> {nome, posto, setor} */
      /* setor e posto escolhidos por pessoa (mesmo antes de marcar). Posto: chave, '__indef' (Não definido) ou 'novo:<nome>' */
      const escolhas = new Map(),
        esc0 = (k) => escolhas.get(k) || { setor: sel, posto: '__indef' },
        postosDe = (sk) => (typeof postosDoSetor === 'function' && (sk !== sel || hasPosts()) ? postosDoSetor(sk) : []);
      const similares = (nome) => {
        const t = norm(nome).split(' ');
        return sobras.filter((s) => { const u = s.k.split(' '); return u[0] === t[0] || (t.length > 1 && u.length > 1 && u[u.length - 1] === t[t.length - 1]); }).slice(0, 5);
      };
      let ignoraInativos = true;
      try {
        ignoraInativos = localStorage.getItem('afdIgnoraInativos') !== '0';
      } catch (e) {}
      const o = document.createElement('div');
      o.id = 'afdNomesOv';
      o.className = 'afd-ov';
      const linhasPar = semPar
        .map((e) => {
          const i = idxDe(e),
            ph = PLACEHOLDER.test(e.name);
          const sug = ph ? [] : similares(e.name);
          return `<div class="nm-row" data-i="${i}"><b>${esc(e.name)}</b><input type="text" list="nmLista" data-nm-par="${i}" placeholder="nome no ponto (digite para buscar)" autocomplete="off" />${
            sug.length ? `<span class="nm-sug">${sug.map((s) => `<button type="button" class="chip-sug" data-nm-sug="${i}" data-v="${esc(s.nome)}">${esc(s.nome)}</button>`).join('')}</span>` : ''
          }</div>`;
        })
        .join('');
      o.innerHTML = `<div class="afd-box" role="dialog" aria-label="Conferir nomes do ponto"><div class="afd-top"><h3>Conferir nomes do ponto · ${esc(SECTORS[sel])}</h3><button type="button" class="button outline" id="nmCancela">Cancelar</button></div>
        <p class="helper">O arquivo tem ${lista.length} pessoas; <b>${usados.size}</b> da equipe deste setor foram reconhecidas. O app liga pelo nome (aceita nome cortado, 1–2 letras trocadas e nome curto).</p>
        ${
          semPar.length
            ? `<h4 class="nm-h">Da escala, sem par no ponto (${semPar.length})</h4><p class="helper">Digite o nome dela como aparece no relógio. Quem ainda se chama "Colaboradora N" passa a ter o nome do ponto. Se a pessoa não bateu ponto nesse período, deixe em branco.</p><div class="nm-par">${linhasPar}</div>`
            : '<p class="helper">Todas as pessoas da escala foram encontradas no ponto. ✔</p>'
        }
        <h4 class="nm-h">Bateram ponto e não estão na escala</h4>
        <p class="helper">Marque só quem é <b>deste setor</b> para adicionar na equipe (nas 4 semanas)${deOutros ? ` · ${deOutros} já estão na equipe de outros setores e não aparecem aqui` : ''}. Mostra quem bateu ponto nos últimos 45 dias do arquivo.</p>
        <label class="nm-inativos"><input type="checkbox" id="nmIgnoraInativos" ${ignoraInativos ? 'checked' : ''} /> Ignorar quem não bate ponto há mais de 15 dias <small id="nmInativosQtd"></small></label>
        <input type="search" id="nmBusca" placeholder="Buscar nome…" autocomplete="off" />
        <div class="nm-sobras" id="nmSobras"></div>
        <datalist id="nmLista">${lista.map((n) => `<option value="${esc(n)}"></option>`).join('')}</datalist>
        <div class="nm-acoes"><span id="nmResumo" class="helper"></span><button type="button" class="button" id="nmOk">${rotulo || 'Continuar a importação'}</button></div></div>`;
      document.body.appendChild(o);
      const box = o.querySelector('.afd-box');
      const fim = (r) => {
        o.remove();
        resolve(r);
      };
      const desenhaSobras = () => {
        const q = norm(o.querySelector('#nmBusca').value),
          nInat = sobras.filter((s) => s.inativo && !marcados.has(s.k)).length,
          fil = sobras.filter((s) => (!q || s.k.includes(q)) && !(ignoraInativos && s.inativo && !marcados.has(s.k))),
          mostra = fil.slice(0, 60);
        o.querySelector('#nmSobras').innerHTML =
          (mostra
            .map((s) => {
              const m = marcados.get(s.k),
                ch = esc0(s.k),
                ps = postosDe(ch.setor),
                novo = /^novo:/.test(ch.posto) ? ch.posto.slice(5) : '';
              return `<div class="nm-item"><label><input type="checkbox" data-nm-add="${esc(s.k)}" ${m ? 'checked' : ''} /> ${esc(s.nome)} <small>${s.dias} dia(s)</small></label><select data-nm-setor="${esc(s.k)}" aria-label="Setor de ${esc(s.nome)}">${Object.keys(SECTORS)
                .map((k) => `<option value="${k}" ${ch.setor === k ? 'selected' : ''}>${esc(SECTORS[k])}</option>`)
                .join('')}</select>${
                ps.length
                  ? `<select data-nm-post="${esc(s.k)}" aria-label="Posto de ${esc(s.nome)}"><option value="__indef" ${ch.posto === '__indef' ? 'selected' : ''}>Não definido (ajusto depois)</option>${ps
                      .map((k) => `<option value="${k}" ${ch.posto === k ? 'selected' : ''}>${esc(POST_NAMES[k] || k)}</option>`)
                      .join('')}${novo ? `<option value="novo:${esc(novo)}" selected>Novo posto: ${esc(novo)}</option>` : ''}<option value="__novo">+ Criar posto…</option></select>`
                  : ''
              }</div>`;
            })
            .join('') || '<p class="adm-vazio">Ninguém encontrado.</p>') + (fil.length > mostra.length ? `<p class="helper">Mostrando ${mostra.length} de ${fil.length}; use a busca para achar o resto.</p>` : '');
        o.querySelector('#nmInativosQtd').textContent = nInat ? (ignoraInativos ? `(${nInat} escondido${nInat > 1 ? 's' : ''})` : `(${nInat} inativo${nInat > 1 ? 's' : ''} na lista)`) : '';
        o.querySelector('#nmResumo').textContent = marcados.size ? marcados.size + ' para adicionar' : '';
      };
      desenhaSobras();
      o.querySelector('#nmBusca').oninput = desenhaSobras;
      o.querySelector('#nmIgnoraInativos').onchange = (ev) => {
        ignoraInativos = ev.target.checked;
        try {
          localStorage.setItem('afdIgnoraInativos', ignoraInativos ? '1' : '0');
        } catch (e) {}
        desenhaSobras();
      };
      box.addEventListener('change', (ev) => {
        const t = ev.target;
        if (t.dataset.nmAdd !== undefined) {
          const s = sobras.find((x) => x.k === t.dataset.nmAdd),
            ch = esc0(s.k);
          t.checked ? marcados.set(s.k, { nome: s.nome, posto: ch.posto, setor: ch.setor }) : marcados.delete(s.k);
          o.querySelector('#nmResumo').textContent = marcados.size ? marcados.size + ' para adicionar' : '';
        } else if (t.dataset.nmSetor !== undefined) {
          const k = t.dataset.nmSetor;
          escolhas.set(k, { setor: t.value, posto: '__indef' });
          if (marcados.has(k)) Object.assign(marcados.get(k), { setor: t.value, posto: '__indef' });
          desenhaSobras();
        } else if (t.dataset.nmPost !== undefined) {
          const k = t.dataset.nmPost,
            ch = esc0(k);
          const poe = (v) => {
            escolhas.set(k, { ...ch, posto: v });
            if (marcados.has(k)) marcados.get(k).posto = v;
            desenhaSobras();
          };
          if (t.value === '__novo') {
            /* build 307: balão do app, no lugar da janelinha do navegador */
            askTexto('Nome do novo posto em ' + SECTORS[ch.setor] + ':', 'Ex.: Crediarista').then((nome) => poe(nome ? 'novo:' + nome : ch.posto));
            return;
          }
          poe(t.value);
        }
      });
      box.addEventListener('click', (ev) => {
        const b = ev.target.closest('[data-nm-sug]');
        if (b) {
          const inp = box.querySelector(`[data-nm-par="${b.dataset.nmSug}"]`);
          inp.value = b.dataset.v;
          inp.classList.remove('nm-erro');
        }
      });
      o.querySelector('#nmCancela').onclick = () => fim('cancela');
      o.querySelector('#nmOk').onclick = () => {
        /* valida os nomes digitados */
        const pares = [];
        let erro = false;
        box.querySelectorAll('[data-nm-par]').forEach((inp) => {
          inp.classList.remove('nm-erro');
          const v = inp.value.trim();
          if (!v) return;
          const nome = lista.find((x) => norm(x) === norm(v));
          if (!nome) {
            inp.classList.add('nm-erro');
            erro = true;
          } else pares.push({ i: +inp.dataset.nmPar, nome });
        });
        if (erro) return toast('Algum nome não está no arquivo do ponto: escolha um da lista.');
        const mudou = pares.length || marcados.size;
        if (!mudou) return fim('ok');
        const snap = { at: new Date().toISOString(), weeks: clone(sec.weeks), roster: clone((state.roster && state.roster[sel]) || []) };
        const r = roster();
        pares.forEach(({ i, nome }) => {
          const ph = PLACEHOLDER.test(r[i].name);
          if (ph) r[i].name = nomeBonito(nome);
          r[i].afdNome = [...new Set([...(r[i].afdNome || []), norm(nome)])];
        });
        normalize();
        const snapsOutros = {};
        marcados.forEach((m) => {
          const sk = m.setor || sel;
          if (sk !== sel && !snapsOutros[sk]) snapsOutros[sk] = { at: new Date().toISOString(), weeks: clone(state.sectors[sk].weeks), roster: clone((state.roster && state.roster[sk]) || []) };
          state.selectedSector = sk;
          let posto = m.posto;
          if (postosDe(sk).length) {
            if (posto === '__indef' || !posto) posto = criaPosto(sk, 'Não definido');
            else if (/^novo:/.test(posto)) posto = criaPosto(sk, posto.slice(5));
          } else posto = undefined;
          const antes = sector().weeks[0].employees.length;
          addEmployee(posto, m.nome);
          const n = sector().weeks[0].employees.length - 1;
          if (n >= antes) {
            roster()[n].name = nomeBonito(m.nome);
            roster()[n].afdNome = [norm(m.nome)];
          }
          normalize();
          state.selectedSector = sel;
        });
        if (typeof registraPostos === 'function') registraPostos();
        normalize();
        state.undo = { ...(state.undo || {}), ...snapsOutros, [sel]: snap };
        const foram = [...marcados.values()].filter((m) => m.setor && m.setor !== sel);
        if (foram.length) toast(foram.length + ' pessoa(s) adicionada(s) em outro setor: ' + [...new Set(foram.map((m) => SECTORS[m.setor]))].join(', ') + '.', true);
        fim('mudou');
      };
    });
  }

  async function importarAfd(file) {
    try {
      const afd = parseAfd(await file.text());
      if (!afd.dias.length) return toast('Não encontrei batidas nesse arquivo. Use o AFD do relógio (arquivo .txt).');
      const nomes = await conferirNomes(afd);
      if (nomes === 'cancela') return;
      const plano = planejar(afd),
        nMud = plano.semanas.reduce((t, s) => t + s.mudancas.filter((m) => m.shift !== null || m.dom !== null || m.offs).length, 0);
      const linhas = plano.semanas
        .map((s) => s.mudancas.filter((m) => m.shift !== null || m.dom !== null || m.offs).map((m) => 'S' + (s.wi + 1) + ' ' + m.nome))
        .flat();
      const avisos = plano.semanas.flatMap((s) => s.mudancas.filter((m) => m.nota.length).map((m) => 'S' + (s.wi + 1) + ' ' + m.nome + ': ' + m.nota.join('; ')));
      let msg = 'Arquivo do ponto: ' + afd.dias.length + ' dia(s) (' + afd.dias[0].split('-').reverse().join('/') + ' a ' + afd.dias[afd.dias.length - 1].split('-').reverse().join('/') + '). ';
      msg += nMud ? 'Vou atualizar turno, domingo e folgas de ' + nMud + ' registro(s) nas semanas (' + linhas.slice(0, 6).join(', ') + (linhas.length > 6 ? '…' : '') + ') ' : 'Nenhuma semana precisa mudar ';
      msg += 'e guardar o histórico do ponto desta equipe. ';
      if (plano.naoAchados.length) msg += 'Fora da equipe deste setor (não importados; abra o setor certo para eles): ' + plano.naoAchados.slice(0, 8).join(', ') + (plano.naoAchados.length > 8 ? '…' : '') + '. ';
      if (avisos.length) msg += 'Atenção: ' + avisos.slice(0, 3).join(' | ') + '. ';
      msg += 'Dá para desfazer depois.';
      if (!(await askConfirm(msg))) {
        if (nomes === 'mudou') {
          render();
          toast('Nomes ajustados, mas a importação foi cancelada. Dá para desfazer em "Desfazer em lote".');
        }
        return;
      }
      if (nomes !== 'mudou') snapDesfazer();
      const n = guardaHistorico(afd);
      guardaRealizado(afd);
      sector().weeks.forEach(normalizeWeek);
      aplicaRealizado();
      /* o ponto manda: quem trabalhou de verdade no domingo vale para o revezamento; os domingos e folgas das semanas
         seguintes (planejadas) são acertados a partir do que aconteceu */
      const ws = sector().weeks;
      let ult = -1;
      ws.forEach((w, wi) => {
        if (w.realizada) ult = wi;
      });
      let mudancas = [],
        sobra = [];
      if (ult >= 0 && ult < ws.length - 1 && typeof corrigirDomingos === 'function') {
        const antes = JSON.parse(JSON.stringify(ws));
        /* refaz as semanas seguintes a partir do que aconteceu: rodízio de turnos girando da semana do ponto, domingos (sim/não),
           folgas e dias seguidos; depois corrige o que der */
        if (typeof hasPosts === 'function' && hasPosts() && (state.gen || {}).posts !== false && postKeys().some((k) => postShiftsCustom(k) || postCfg()[k].cedo + postCfg()[k].tarde > 0))
          applyPostPlan(true);
        corrigirDomingos(ult);
        corrigirSequencias(ult + 1);
        corrigeTudo();
        sobra = errosQueSobraram();
        const turno = (i) => i + 1 + 'º turno',
          fol = (o) => (o.offDays || []).slice().sort().join(', ') || 'nenhuma';
        ws.forEach((w, wi) => {
          if (wi <= ult) return;
          w.employees.forEach((e, i) => {
            const a = antes[wi].employees[i];
            if (!a) return;
            const d = [];
            if (a.shift !== e.shift) d.push(turno(a.shift) + ' → ' + turno(e.shift));
            if (!!a.sundayWork !== !!e.sundayWork) d.push('domingo: ' + (e.sundayWork ? 'trabalha' : 'folga'));
            if (fol(a) !== fol(e)) d.push('folgas: ' + fol(e));
            if (d.length) mudancas.push('S' + (wi + 1) + ' ' + e.name + ': ' + d.join('; '));
          });
        });
        if (
          mudancas.length &&
          !(await askConfirm(
            'Refiz as próximas semanas conforme o ponto (' +
              mudancas.length +
              ' mudança' +
              (mudancas.length === 1 ? '' : 's') +
              '):\n\n' +
              mudancas.join('\n') +
              (sobra.length ? '\n\nNão tem como arrumar sozinho:\n' + sobra.join('\n') : '') +
              '\n\nManter essas mudanças? (Cancelar = o ponto fica importado, mas as próximas semanas voltam como estavam.)',
          ))
        ) {
          sector().weeks = antes;
          mudancas = [];
          sobra = errosQueSobraram();
        }
      }
      if (mudancas.length || sobra.length)
        state.notice =
          'Ponto importado.' +
          (mudancas.length ? ' Próximas semanas refeitas conforme o ponto: ' + mudancas.join(' | ') + '.' : '') +
          (sobra.length ? ' Não consegui arrumar sozinho: ' + sobra.join(' | ') + '.' : '');
      render();
      toast(
        'Ponto importado: ' +
          nMud +
          ' ajuste(s) na escala · histórico com ' +
          n +
          ' dia(s).' +
          (mudancas.length ? ' ' + mudancas.length + ' mudança(s) nas próximas semanas (veja o aviso).' : '') +
          (sobra.length ? ' Sobrou ' + sobra.length + ' erro(s) sem como arrumar.' : ''),
        !sobra.length,
      );
    } catch (e) {
      toast('Não consegui ler o arquivo: ' + e.message);
    }
  }

  function historico() {
    fecha();
    const h = sector().ponto || {},
      dias = Object.keys(h).sort().slice(-31),
      nomes = [...new Set(dias.flatMap((d) => Object.keys(h[d])))].sort();
    const o = document.createElement('div');
    o.id = 'afdOv';
    o.className = 'afd-ov';
    const cab = dias.map((d) => `<th>${d.slice(8)}/${d.slice(5, 7)}</th>`).join('');
    const lin = nomes
      .map((n) => `<tr><td>${esc(n)}</td>${dias.map((d) => { const v = h[d][n]; return `<td>${v && v.length ? hh(v[0]) + '<br><small>' + hh(v[v.length - 1]) + '</small>' : '—'}</td>`; }).join('')}</tr>`)
      .join('');
    o.innerHTML = `<div class="afd-box" role="dialog" aria-label="Histórico do ponto"><div class="afd-top"><h3>Histórico do ponto</h3><button type="button" class="button outline" id="afdFecha">Fechar</button></div>${
      dias.length ? `<p class="helper">Primeira e última batida de cada dia (últimos ${dias.length} dias guardados).</p><div class="afd-scroll"><table class="afd-tbl"><thead><tr><th>Colaboradora</th>${cab}</tr></thead><tbody>${lin}</tbody></table></div>` : '<p class="adm-vazio">Ainda não há histórico. Importe o AFD em “Importar planilha…”.</p>'
    }</div>`;
    document.body.appendChild(o);
    o.querySelector('#afdFecha').onclick = fecha;
    o.addEventListener('click', (ev) => ev.target === o && fecha());
  }

  window.afdImportar = importarAfd;
  window.afdHistorico = historico;
  window.afdPlanejar = planejar;
  document.addEventListener('click', (ev) => ev.target.closest && ev.target.closest('#histPontoBtn') && historico());

  /* ===== semanas realizadas: o que o ponto mostra substitui o plano naquela data; o plano fica guardado ===== */
  const REAL_MAX_DIAS = 120;
  const diaKey = (S, d) => {
    const diff = Math.round((new Date(d + 'T12:00:00') - new Date(S + 'T12:00:00')) / 864e5);
    const x = DAYS.find((k) => k[2] === diff);
    return x ? x[0] : null;
  };
  function guardaRealizado(afd) {
    return comCache(() => guardaRealizado0(afd));
  }
  function guardaRealizado0(afd) {
    const sec = sector(),
      emps = sec.weeks[0].employees,
      R = sec.realizado && typeof sec.realizado === 'object' ? sec.realizado : {},
      pisPorNome = {};
    Object.keys(afd.names).forEach((pis) => {
      const e = acha(afd.names[pis], emps);
      if (e) (pisPorNome[e.name] = pisPorNome[e.name] || []).push(pis);
    });
    const comPonto = new Set();
    Object.values(afd.punches).forEach((o) => Object.keys(o).forEach((p) => comPonto.add(p)));
    afd.dias.forEach((d) => {
      const S = monday(d),
        r = (R[S] = R[S] || { cobertos: [], pessoas: {} });
      if (!r.cobertos.includes(d)) r.cobertos.push(d);
      Object.entries(pisPorNome).forEach(([nome, pl]) => {
        if (!pl.some((p) => comPonto.has(p))) return;
        const v = pl.map((p) => (afd.punches[d] || {})[p]).find(Boolean) || [];
        (r.pessoas[nome] = r.pessoas[nome] || {})[d] = v;
      });
    });
    const ks = Object.keys(R).sort();
    ks.slice(0, Math.max(0, ks.length - Math.ceil(REAL_MAX_DIAS / 7))).forEach((k) => delete R[k]);
    sec.realizado = R;
  }
  function restauraPlano(w) {
    if (w.realizada && w.planoAntes) w.employees.forEach((e, i) => w.planoAntes[i] && Object.assign(e, { shift: w.planoAntes[i].shift, sundayWork: w.planoAntes[i].sundayWork, offDays: [...w.planoAntes[i].offDays] }));
    delete w.planoAntes;
    delete w.realizada;
    delete w.realizadaLiberada;
  }
  function aplicaRealizado() {
    const sec = sector();
    sec.weeks.forEach((w, wi) => {
      if (w.travada) return; /* semana travada (cadeado): o ponto fica guardado, mas a escala dela não muda */
      const S = iso(date('domingo', wi)),
        r = sec.realizado && sec.realizado[S];
      if (!r) {
        if (w.realizada) restauraPlano(w);
        return;
      }
      if (!w.realizada) {
        w.planoAntes = w.employees.map((e) => ({ shift: e.shift, sundayWork: !!e.sundayWork, offDays: [...e.offDays] }));
        w.realizada = true;
      }
      w.employees.forEach((e) => {
        const p = r.pessoas[e.name];
        if (!p) return;
        const dias = Object.keys(p);
        const firsts = dias.filter((d) => d !== S && p[d].length).map((d) => p[d][0]);
        if (firsts.length && e.fixo === undefined && !ausente(e, 'segunda', wi)) {
          const f = mediana(firsts);
          let best = e.shift,
            bd = 1e9;
          w.shifts.forEach((sh, j) => {
            const dd = Math.abs(mins(sh.start) - f);
            if (dd < bd) ((bd = dd), (best = j));
          });
          if (bd <= 90) e.shift = best;
        }
        if (p[S] !== undefined && !ausente(e, 'domingo', wi) && !closedDay('domingo', wi)) e.sundayWork = p[S].length > 0;
        if (!e.folgaFixa) {
          const cov = [],
            offs = [];
          dias.forEach((d) => {
            const k = diaKey(S, d);
            if (!k || k === 'domingo') return;
            cov.push(k);
            if (!p[d].length && !ausente(e, k, wi) && !closedDay(k, wi)) offs.push(k);
          });
          const lim = offLimit(e, w.model);
          e.offDays = [...new Set([...offs, ...e.offDays.filter((x) => !cov.includes(x))])].slice(0, Math.max(lim, 0));
          /* semana em andamento: a folga planejada para um dia que já passou e foi trabalhado vai para um dia que ainda não aconteceu */
          const ordem = ['segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
          while (e.offDays.length < lim) {
            const livres = ordem.filter((k) => !cov.includes(k) && !e.offDays.includes(k) && !closedDay(k, wi) && !ausente(e, k, wi));
            if (!livres.length) break;
            const custo = (k) =>
              w.employees.filter((o) => o !== e && o.station === e.station && o.shift === e.shift && o.offDays.includes(k)).length * 10 +
              w.employees.filter((o) => o !== e && o.station === e.station && o.offDays.includes(k)).length * 3 +
              (typeof evitaDia === 'function' && evitaDia(e.station, k) ? 5 : 0);
            livres.sort((x, y) => custo(x) - custo(y) || ordem.indexOf(x) - ordem.indexOf(y));
            e.offDays.push(livres[0]);
          }
          e.offDays.sort((x, y) => ordem.indexOf(x) - ordem.indexOf(y));
        }
      });
    });
  }
  function restauraTodos() {
    Object.values(state.sectors).forEach((sec) => sec && sec.weeks && sec.weeks.forEach(restauraPlano));
  }
  function troca(novo) {
    const velho = state.baseMonday;
    if (novo === velho) return;
    try {
      retratosDoCiclo();
    } catch (x) {
      console.warn(x);
    }
    const tem = Object.values(state.sectors).some((x) => x && x.realizado && Object.keys(x.realizado).length);
    if (!tem) {
      state.baseMonday = novo;
      return;
    }
    const orig = state.selectedSector;
    Object.keys(state.sectors).forEach((k) => {
      const sec = state.sectors[k];
      if (!sec || !sec.weeks) return;
      sec.weeks.forEach(restauraPlano);
      sec.planos = sec.planos || {};
      sec.planos[velho] = clone(sec.weeks);
      if (sec.planos[novo]) sec.weeks = clone(sec.planos[novo]);
      const ks = Object.keys(sec.planos).sort();
      ks.slice(0, Math.max(0, ks.length - 8)).forEach((x) => delete sec.planos[x]);
    });
    state.baseMonday = novo;
    Object.keys(state.sectors).forEach((k) => {
      if (!state.sectors[k] || !state.sectors[k].weeks) return;
      state.selectedSector = k;
      state.sectors[k].weeks.forEach(normalizeWeek);
      aplicaRealizado();
    });
    state.selectedSector = orig;
  }
  function aplicaTodos() {
    const orig = state.selectedSector;
    Object.keys(state.sectors).forEach((k) => {
      if (!state.sectors[k] || !state.sectors[k].weeks) return;
      state.selectedSector = k;
      state.sectors[k].weeks.forEach(normalizeWeek);
      aplicaRealizado();
    });
    state.selectedSector = orig;
  }
  window.afdRealizado = { guardaRealizado, aplicaRealizado, restauraTodos, troca, restauraPlano, aplicaTodos };
})();
