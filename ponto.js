/* build 314: painel da conferência do ponto, no mesmo formato da tela de ponto do Metas da Loja.
   O afd.js lê o arquivo e compara com a escala; aqui ficam os alertas "ao vivo" (antes de dar problema), quem sai a que horas,
   quem estoura até tal hora e a correção de batidas.
   Regras: 6h seguidas sem pausa, almoço de 1h50 a 2h, pausa de 15 min acima de 4h, jornada do dia, hora extra até 1h30,
   aprendiz 4h, 11h entre um dia e outro, dias seguidos (limite da aba Regras) e 2 folgas na semana. */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const hm = (n) => pad(Math.floor(n / 60) % 24) + ':' + pad(n % 60);
  const dur = (n) => (n < 0 ? '-' : '') + Math.floor(Math.abs(n) / 60) + 'h' + pad(Math.abs(n) % 60);
  const br = (d) => d.split('-').reverse().join('/');
  const CONT = 360 /* 6h seguidas */,
    ALM_MAX = 120,
    ALM_MIN = 110,
    AVISO = 30 /* avisa 30 min antes */,
    TOL = 10,
    EXTRA_MAX = 90 /* 8h24 + 1h30 fica dentro das 10h por dia da CLT */,
    VELHO = 60 /* min sem batida nova = arquivo velho */,
    INICIO_5X2 = '2026-12-16';

  let ctx = null /* o que está na tela */,
    relogio = null,
    simula = null /* "conferir como se fossem" */,
    estoura = 18 * 60,
    estouraAberto = false,
    soProblemas = false,
    busca = '';

  const agora = () => {
    const d = new Date();
    return { dia: iso(d), min: d.getHours() * 60 + d.getMinutes() };
  };
  const somaDia = (d, n) => {
    const x = new Date(d + 'T12:00:00');
    x.setDate(x.getDate() + n);
    return iso(x);
  };
  const A = () => window.afdConferir;

  /* fechamento do setor no dia (feriado e véspera com horário especial valem) */
  function fechamento(isoD) {
    const d = new Date(isoD + 'T12:00:00'),
      he = typeof horarioEspecial === 'function' ? horarioEspecial(d) : null;
    return he && he.fecha < 1440 ? he.fecha : mins(d.getDay() === 0 ? fechaDom() : fechaSem());
  }
  /* a pessoa trabalhou nesse dia? (arquivo aberto ou batidas guardadas) */
  function bateu(l, d) {
    const p = ctx.afd.punches[d],
      g = (sector().ponto || {})[d];
    return A().ajustaBatidas(sector(), d, l.nome, (p && (p[l.pis] || p[l.nome])) || (g && g[l.nome]) || []);
  }

  /* ===== alertas ao vivo =====
     NOW = hora da conferência; corte = última batida que o arquivo mostra. O que venceu depois do corte pode já ter sido resolvido
     (a batida ainda não chegou ao app), então sai como "confira" em amarelo, e não como erro. */
  function aoVivo(l, isoD, NOW, corte, hoje) {
    const v = l.batidas,
      out = (l.agora = []),
      J = l.carga,
      fech = fechamento(isoD);
    l.clt = [];
    l.fech = fech;
    const add = (k, nivel, t, limite) => {
      const incerto = limite !== undefined && nivel === 'erro' && limite > corte;
      out.push({ k, nivel: incerto ? 'atenção' : nivel, t: t + (incerto ? ' (ponto só até ' + hm(corte) + ': confira se já bateu)' : '') });
    };
    if (!v.length) {
      l.sit = l.ausencia || l.folga ? 'folga' : 'sem';
      if (hoje) {
        l.alertas.filter((a) => /^(Sem nenhuma batida|Ainda não bateu)/.test(a[1])).forEach((a) => out.push({ k: 'Não chegou', nivel: a[0], t: 'entrada pela escala ' + hm(l.st) + '; ponto coletado até ' + hm(corte) }));
        tiraRepetido(l);
      }
      return;
    }
    const pares = [],
      ints = [];
    for (let i = 0; i + 1 < v.length; i += 2) pares.push(v[i + 1] - v[i]);
    for (let i = 1; i + 1 < v.length; i += 2) ints.push(v[i + 1] - v[i]);
    const trab = pares.reduce((a, b) => a + b, 0),
      ult = v[v.length - 1],
      aberto = v.length % 2 === 1,
      temAlmoco = J > CONT;
    l.trab = trab;
    l.almoco = ints.length && temAlmoco ? Math.max(...ints) : null;
    if (!hoje) {
      l.sit = aberto ? 'aberto' : 'saiu';
      if (!aberto) l.saida = ult;
    } else if (!aberto) {
      const fora = NOW - ult;
      /* 2 batidas e jornada longe do fim = está no almoço */
      if (temAlmoco && v.length === 2 && trab < J - 60) {
        l.sit = 'intervalo';
        l.volta = ult + ALM_MAX;
        l.prev = l.volta + (J - trab);
        if (fora > 180) add('Não voltou do almoço', 'erro', 'saiu ' + hm(ult) + ' e não bateu mais. Foi embora ou esqueceu de bater?', ult + 180);
        else if (fora > ALM_MAX) add('Passou de 2h de almoço', 'erro', 'saiu ' + hm(ult) + ', devia voltar até ' + hm(l.volta), l.volta);
        else if (fora >= ALM_MAX - 15) add('Perto de 2h de almoço', 'atenção', 'saiu ' + hm(ult) + ', precisa voltar até ' + hm(l.volta));
      } else {
        l.sit = 'saiu';
        l.saida = ult;
      }
    } else {
      const trecho = NOW - ult,
        lim6 = ult + CONT,
        faltaAlmoco = temAlmoco && !ints.length;
      l.sit = 'loja';
      l.agoraTrab = trab + Math.max(0, trecho);
      l.prev = ult + (J - trab) + (faltaAlmoco ? ALM_MAX : 0);
      l.obs = faltaAlmoco ? 'com 2h de almoço' : '';
      if (l.aprendiz) {
        if (NOW > l.prev) add('Aprendiz passou de 4h', 'erro', 'completou 4h às ' + hm(l.prev) + ' e não pode fazer hora extra', l.prev);
        else if (NOW >= l.prev - AVISO) add('Aprendiz perto de 4h', 'atenção', 'completa 4h às ' + hm(l.prev) + ': bater a saída até lá');
      } else {
        if (trecho > CONT) add('Mais de 6h sem pausa', 'erro', 'desde ' + hm(ult) + ', completou 6h às ' + hm(lim6), lim6);
        else if (NOW >= lim6 - AVISO && (faltaAlmoco || l.prev > lim6 - TOL)) add('Perto de 6h sem pausa', 'atenção', 'desde ' + hm(ult) + ': ' + (faltaAlmoco ? 'sair para o almoço' : 'bater a pausa ou a saída') + ' até ' + hm(lim6));
        /* turno sem almoço, acima de 4h: 15 min de pausa (CLT art. 71, §1º) */
        if (!temAlmoco && J > 240 && !ints.length && NOW >= ult + 240 - AVISO && NOW <= l.prev) add('Pausa de 15 min', 'atenção', 'entrou ' + hm(ult) + ', completa 4h às ' + hm(ult + 240) + ': precisa de 15 min de pausa');
        const saida = ult + (J - trab),
          limExtra = saida + EXTRA_MAX;
        if (!faltaAlmoco) {
          if (NOW > limExtra) add('Mais de 1h30 extra', 'erro', 'devia sair ' + hm(saida) + ' e passou do limite às ' + hm(limExtra) + '. Esqueceu de bater?', limExtra);
          else if (NOW > saida + TOL) add('Passou da saída', 'atenção', 'devia sair ' + hm(saida) + '; passa de 1h30 extra às ' + hm(limExtra) + (saida > corte ? ' (ponto só até ' + hm(corte) + ': pode já ter saído)' : ''));
          else if (fech > limExtra && saida >= fech - 180) add('Risco de extra demais', 'atenção', 'deve sair ' + hm(saida) + '; se ficar até o fechamento (' + hm(fech) + ') faz ' + dur(fech - saida) + ' de extra');
        }
      }
    }
    if (hoje) tiraRepetido(l);
    regrasDias(l, isoD, v, hoje);
  }
  /* o aviso ao vivo substitui o texto parecido que a comparação com a escala já dava */
  function tiraRepetido(l) {
    const tem = (re) => l.agora.some((a) => re.test(a.k));
    l.alertas = l.alertas.filter((a) => !(/^(Sem nenhuma batida|Ainda não bateu)/.test(a[1]) && tem(/Não chegou/)) && !(/sem pausa registrada$/.test(a[1]) && tem(/6h sem pausa/)) && !/^Em intervalo desde/.test(a[1]));
  }
  function regrasDias(l, isoD, v, hoje) {
    const add = (nivel, t) => l.clt.push([nivel, t]);
    const ontem = bateu(l, somaDia(isoD, -1));
    if (ontem.length) {
      const fim = ontem[ontem.length - 1],
        desc = 1440 - fim + v[0];
      if (desc < 660) add('erro', 'Só ' + dur(desc) + ' de descanso: saiu ontem ' + hm(fim) + ' e entrou ' + hm(v[0]) + ' (mínimo 11h)');
    }
    let seq = 1;
    for (let d = somaDia(isoD, -1); seq < 30 && bateu(l, d).length; d = somaDia(d, -1)) seq++;
    l.seq = seq;
    const lim = maxSeguidos();
    let seq5 = 1;
    for (let d = somaDia(isoD, -1); d >= INICIO_5X2 && seq5 < 30 && bateu(l, d).length; d = somaDia(d, -1)) seq5++;
    const amanha = new Date(somaDia(isoD, 1) + 'T12:00:00'),
      vaiAmanha = hoje && typeof trabalhaNaData === 'function' && trabalhaNaData(l.nome, amanha) === true;
    if (isoD >= INICIO_5X2) {
      if (seq >= 7) add('erro', seq + 'º dia seguido trabalhando, sem folga na semana');
      else if (seq5 > lim) add('erro', seq5 + 'º dia seguido trabalhando (limite ' + lim + ')');
      else if (seq5 === lim && vaiAmanha) add('atenção', 'Hoje é o ' + lim + 'º dia seguido e a escala manda trabalhar amanhã: precisa folgar');
      let n = 0;
      for (let k = new Date(isoD + 'T12:00:00').getDay(); k >= 0; k--) {
        const d = somaDia(isoD, -k);
        if (d >= INICIO_5X2 && (k === 0 || bateu(l, d).length)) n++;
      }
      if (n >= 6) add('erro', n + 'º dia trabalhado na semana (dom a sáb): fica sem as 2 folgas');
    }
    if (vaiAmanha && typeof horarioDia === 'function' && ['loja', 'intervalo'].includes(l.sit)) {
      const h = horarioDia(l.nome, amanha),
        ate = h ? h.a + 1440 - 660 : null;
      if (ate !== null && ate < l.prev) add('atenção', 'Amanhã entra ' + hm(h.a) + ': para ter 11h de descanso, sair até ' + hm(ate));
    }
  }

  /* prepara todas as pessoas do dia */
  function prepara(c) {
    const t = agora(),
      hoje = c.iso === t.dia,
      NOW = hoje ? (simula !== null ? simula : t.min) : 1440,
      r = c.r;
    Object.assign(c, { hoje, NOW, agoraReal: t });
    /* dia que já passou, mas o arquivo saiu no meio dele */
    c.parcial = !hoje && !r.diaCompleto && !(c.afd.gerado && c.afd.gerado.dia > c.iso);
    r.linhas.forEach((l) => A().como(l.k, () => aoVivo(l, c.iso, NOW, r.corte, hoje)));
    r.linhas.forEach((l) => {
      l.alertas = [...l.alertas, ...l.clt];
      const todos = [...l.agora.map((a) => a.nivel), ...l.alertas.map((a) => a[0])];
      l.nivel = todos.includes('erro') ? 'erro' : todos.includes('atenção') ? 'atenção' : todos.length ? 'info' : 'ok';
    });
    /* setores em que quase ninguém foi reconhecido: nomes diferentes ou relógio de outra loja */
    c.semNome = [];
    if (!c.afd.salvo) {
      const conta = (k, linhas) => {
        const esc = linhas.filter((l) => l.escalado && !/^colaboradora \d+$/i.test(l.nome)),
          achou = esc.filter((l) => l.batidas.length).length;
        if (esc.length >= 3 && achou < esc.length / 3 && r.corte >= Math.max(...esc.map((l) => l.st)) + 60) c.semNome.push({ k, achou, total: esc.length });
      };
      (r.todos ? c.ks : [c.setor]).forEach((k) => conta(k, r.todos && !r.setores.includes(k) ? A().analisa(c.afd, c.iso, k).linhas : r.linhas.filter((l) => l.k === k)));
    }
  }

  /* ===== quem estoura até tal hora ===== (jornada do dia ou 6h seguidas, se não bater antes) */
  function preverEstouro(c, H) {
    const out = { H, estoura: [], almoco: [], perto: [] };
    c.r.linhas.forEach((l) => {
      if (l.sit !== 'loja' && l.sit !== 'intervalo') return;
      const ult = l.batidas[l.batidas.length - 1],
        almocando = l.sit === 'intervalo',
        volta = almocando ? Math.max(l.volta, Math.min(c.NOW, c.r.corte)) : null,
        tJ = almocando ? volta + (l.carga - l.trab) : l.prev,
        t6 = l.aprendiz ? Infinity : (almocando ? volta : ult) + CONT,
        t = Math.min(tJ, t6),
        x = { l, t, passa: H - t, volta, motivo: t6 < tJ ? '6h sem pausa' : l.aprendiz ? 'aprendiz: 4h' : 'jornada' + (l.obs ? ' (' + l.obs + ')' : '') };
      if (x.passa > 0) (almocando ? out.almoco : out.estoura).push(x);
      else if (-x.passa <= 30) out.perto.push(x);
    });
    ['estoura', 'almoco', 'perto'].forEach((k) => out[k].sort((a, b) => a.t - b.t || a.l.nome.localeCompare(b.l.nome)));
    return out;
  }
  function tabelaEstouro(E, todos) {
    const tab = (tit, xs, vazio) =>
      `<h4>${tit} (${xs.length})</h4>${
        xs.length
          ? `<div class="afd-scroll"><table class="afd-tbl"><thead><tr><th>Colaboradora</th>${todos ? '<th>Setor</th>' : ''}<th>Estoura às</th><th>Motivo</th><th>Batidas</th></tr></thead><tbody>${xs
              .map((x) => `<tr><td>${esc(x.l.nome)}</td>${todos ? '<td>' + esc(SECTORS[x.l.k]) + '</td>' : ''}<td><b>${hm(x.t)}</b></td><td>${esc(x.motivo)}${x.volta ? ' · volta ' + hm(x.volta) : ''}</td><td>${x.l.batidas.map(hm).join(' ')}</td></tr>`)
              .join('')}</tbody></table></div>`
          : `<p class="pt-vazio">${vazio}</p>`
      }`;
    return tab('Estoura até ' + hm(E.H), E.estoura, 'Ninguém que está na loja estoura até esse horário.') + tab('No almoço: estoura depois de voltar', E.almoco, 'Ninguém.') + tab('Perto: estouraria até ' + hm(E.H + 30), E.perto, 'Ninguém.');
  }
  function imprimeEstouro(c) {
    const E = preverEstouro(c, estoura),
      tit = (typeof comCidade === 'function' ? comCidade : (x) => x)('Quem estoura o ponto até ' + hm(E.H));
    const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(tit)}</title><style>@page{size:A4 portrait;margin:10mm}body{font:12px Arial,Helvetica,sans-serif;color:#111;margin:0}h1{font-size:18px;color:#173766;margin:0 0 4px}h4{margin:14px 0 4px;font-size:14px}p{margin:0 0 8px}table{width:100%;border-collapse:collapse}th{background:#173766;color:#fff;font-size:11px;padding:5px;text-align:left}td{border-bottom:1px solid #999;padding:5px}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body><h1>${esc(tit)}</h1><p>${br(c.iso)} · impresso às ${hm(c.agoraReal.min)} · ponto coletado até ${hm(c.r.corte)}</p>${tabelaEstouro(E, c.r.todos)}<script>addEventListener('load',()=>setTimeout(()=>print(),300))<\/script></body></html>`;
    window.__ultimaImpressaoEstouro = html;
    const f = document.createElement('iframe');
    f.style.cssText = 'position:fixed;left:-3000px;top:0;width:800px;height:900px;border:0';
    document.body.appendChild(f);
    f.srcdoc = html;
    setTimeout(() => f.remove(), 60000);
  }

  /* ===== tela ===== */
  const item = (l, tag, nivel, txt, extra) =>
    `<li class="pt-i" data-pt-nome="${esc(l.nome)}"><div><b>${esc(l.nome)}</b>${ctx.r.todos ? ` <small>${esc(SECTORS[l.k])}</small>` : ''}<p>${esc(txt)}</p></div><div class="pt-lado">${tag ? `<span class="pt-tag ${nivel}">${esc(tag)}</span>` : ''}${extra || ''}</div></li>`;
  const lista = (its, vazio) => (its.length ? `<ul class="pt-l">${its.join('')}</ul>` : `<p class="pt-vazio">${vazio}</p>`);
  const card = (tit, ajuda, corpo, id) => `<section class="pt-card"${id ? ` id="${id}"` : ''}><h4>${tit}</h4>${ajuda ? `<p class="helper">${ajuda}</p>` : ''}${corpo}</section>`;
  const btFalta = (l) => (l.k && l.idx >= 0 ? `<button type="button" class="button outline afd-lanca" data-afd-lanca="${l.k}|${l.idx}">Lançar falta / atestado</button>` : '');
  const btCorrige = (l) => `<button type="button" class="button outline pt-cor" data-pt-cor="${l.k}|${l.idx}">✏️ Corrigir</button>`;

  function situacao(l) {
    if (l.sit === 'intervalo') return `<span class="pt-tag atenção">almoço · volta até ${hm(l.volta)}</span>`;
    if (l.sit === 'loja') return `<span class="pt-tag ok">na loja</span>`;
    if (l.sit === 'saiu') return `<span class="pt-tag ok">saiu ${hm(l.saida)}</span>`;
    if (l.sit === 'aberto') return `<span class="pt-tag ${ctx.parcial ? 'atenção' : 'erro'}">sem a saída</span>`;
    return '';
  }
  function linhaTabela(l) {
    const v = l.batidas,
      n = v.length;
    let e, sa, va, sf;
    if (n) e = v[0];
    if (n >= 3 || l.sit === 'intervalo') sa = v[1];
    if (n >= 3) va = v[2];
    if (n >= 4) sf = v[n - 1];
    else if (n === 2 && l.sit !== 'intervalo') sf = v[1];
    if (n > 4 && n % 2) sf = undefined;
    const c = (x) => (x === undefined ? '—' : hm(x));
    const saida = sf !== undefined ? `<b>${hm(sf)}</b>` : l.prev ? `<span class="pt-prev">${hm(l.prev)}</span><small>deve sair${l.obs ? ', ' + l.obs : ''}</small>` : '—';
    const sal = l.saldo === null || l.sit === 'intervalo' ? '—' : `<b class="${l.saldo < -TOL ? 'afd-menos' : l.saldo > TOL ? 'pt-extra' : ''}">${l.saldo > 0 ? '+' : ''}${dur(l.saldo)}</b>`;
    const al = [...l.agora.map((a) => [a.nivel, a.k + ': ' + a.t]), ...l.alertas];
    return `<tr class="afd-${l.nivel}" data-pt-nome="${esc(l.nome)}"><td>${esc(l.nome)}${l.aprendiz ? '<small>aprendiz 4h</small>' : ''}</td>${ctx.r.todos ? '<td>' + esc(SECTORS[l.k]) + '</td>' : ''}<td>${esc(l.prev0).replace(/ \((almoço [^)]*)\)/, '<small>$1</small>')}</td>${[['Entrada', c(e)], ['Almoço', c(sa)], ['Volta', c(va)], ['Saída', saida], ['Saldo', sal]].map(([t, x]) => `<td class="n${x === '—' ? ' nada' : ''}" data-l="${t}">${x}</td>`).join('')}<td>${situacao(l)}${al.map((a) => `<div class="afd-a afd-a-${a[0]}">${esc(a[1])}</div>`).join('') || (n ? '' : '✓')}${n > 4 ? `<small>batidas: ${v.map(hm).join(' ')}</small>` : ''}</td><td>${btCorrige(l)}</td></tr>`;
  }

  function corpo(c) {
    const r = c.r,
      ls = r.linhas,
      na = (s) => ls.filter((l) => l.sit === s);
    const ag = ls.flatMap((l) => l.agora.map((a) => ({ l, a }))).sort((x, y) => (x.a.nivel === 'erro' ? 0 : 1) - (y.a.nivel === 'erro' ? 0 : 1) || x.a.k.localeCompare(y.a.k) || x.l.nome.localeCompare(y.l.nome));
    const de = (re, tag) => ls.flatMap((l) => l.alertas.filter((a) => re.test(a[1])).map((a) => item(l, tag, a[0], a[1])));
    const almoco = de(/almoço|^Pausa extra/i),
      seisH = de(/^Mais de 6h seguidas|sem intervalo$|sem pausa registrada$/, 'intrajornada'),
      escala = ls.flatMap((l) => l.clt.map((a) => item(l, '', a[0], a[1]))).concat(de(/dia de folga|^Bateu ponto durante|troca de turno/));
    /* cada pessoa entra uma vez só nas perdas: "saiu antes" já está dentro do saldo negativo */
    const perdas = ls.filter((l) => l.batidas.length).flatMap((l) => {
      const t = l.alertas.filter((a) => /abaixo da jornada|^Saiu \d.*antes das|^Batida ímpar|^Chegou .*depois/.test(a[1])).map((a) => a[1]);
      return t.length ? [item(l, '', 'atenção', t.join(' · '))] : [];
    });
    const extras = ls.filter((l) => l.sit === 'saiu' && l.saldo > 0).sort((a, b) => b.saldo - a.saldo),
      totEx = extras.filter((l) => l.saldo > TOL).reduce((t, l) => t + l.saldo, 0);
    const semBater = ls.filter((l) => l.sit === 'sem' && l.escalado),
      deFolga = ls.filter((l) => l.sit === 'folga');
    const noite = na('loja').filter((l) => !l.aprendiz && l.prev >= l.fech - 60);
    const nAg = c.hoje ? ag.length : ls.filter((l) => l.nivel === 'erro').length;
    const errosDia = ls.filter((l) => l.nivel === 'erro').flatMap((l) => l.alertas.filter((a) => a[0] === 'erro').map((a) => item(l, '', 'erro', a[1], l.semBatida ? btFalta(l) : '')));
    const ordem = { loja: 0, intervalo: 1, aberto: 0, saiu: 3, sem: 2, folga: 4 };
    const tb = ls.filter((l) => !soProblemas || l.nivel === 'erro' || l.nivel === 'atenção').sort((a, b) => ordem[a.sit] - ordem[b.sit] || (a.prev || a.saida || 0) - (b.prev || b.saida || 0) || a.nome.localeCompare(b.nome));
    const velho = c.hoje && simula === null && r.corte && c.agoraReal.min - r.corte > VELHO;
    const avisos =
      (c.semNome.length
        ? `<div class="pt-aviso erro"><b>Quase ninguém foi reconhecido no arquivo.</b> ${c.semNome.map((x) => `${esc(SECTORS[x.k])}: ${x.achou} de ${x.total} <button type="button" class="button outline" data-pt-nomes="${x.k}">Ligar nomes</button>`).join(' ')}<br>Confira se o arquivo é do relógio desta loja${c.afd.empresa ? ' (este é de ' + esc(c.afd.empresa) + ')' : ''}. Se for, ligue os nomes uma vez e o app guarda.</div>`
        : '') +
      (velho ? `<div class="pt-aviso">⚠️ A última batida que o app conhece é das <b>${hm(r.corte)}</b>. Quem saiu ou voltou do almoço depois disso ainda não aparece. Gere o arquivo no relógio de novo e abra aqui.</div>` : '') +
      (c.parcial ? `<div class="pt-aviso">⚠️ O arquivo deste dia só vai até <b>${hm(r.corte)}</b>. Abra um mais novo para fechar o dia.</div>` : '');
    const kpi = (l, v, d, cls) => `<div class="pt-kpi ${cls || ''}"><small>${l}</small><strong>${v}</strong><span>${d}</span></div>`;
    return `${avisos}<p class="afd-coleta">${r.diaCompleto ? '✓ Ponto do dia inteiro' : r.corte ? '⏱️ Ponto coletado até <b>' + hm(r.corte) + '</b>' : 'Sem batidas neste dia'}${r.todos ? ' · Setores: ' + (r.setores.map((k) => esc(SECTORS[k])).join(', ') || 'nenhum') : ''}</p>
      <div class="pt-kpis">${kpi(c.hoje ? '🚨 Alertas agora' : '🚨 Pessoas com erro', nAg, nAg ? 'veja a lista logo abaixo' : 'tudo em ordem', 'destaque' + (nAg ? ' tem' : ''))}${
        c.hoje ? kpi('Na loja', na('loja').length, na('intervalo').length + ' no almoço · ' + na('saiu').length + ' já saíram') : kpi('Bateram ponto', ls.filter((l) => l.batidas.length).length, semBater.length + ' sem batida · ' + deFolga.length + ' de folga')
      }${kpi('Horas extras', dur(totEx), extras.filter((l) => l.saldo > TOL).length + ' pessoa(s) acima de 10 min')}${kpi('Perdas de horas', perdas.length, 'atraso, saída antes ou batida faltando')}</div>
      ${c.hoje && estouraAberto ? card('⏰ Quem estoura o ponto até ' + hm(estoura), 'Se não bater antes: jornada do dia ou 6h seguidas sem pausa.', tabelaEstouro(preverEstouro(c, estoura), r.todos), 'ptEstCard') : ''}
      ${c.hoje ? card('🚨 Alertas agora', 'Avisa 30 min antes de completar 6h sem pausa e 15 min antes de completar 2h de almoço.', lista(ag.map(({ l, a }) => item(l, a.k, a.nivel, a.t, a.k === 'Não chegou' ? btFalta(l) : '')), 'Nenhum alerta neste momento ✔'), 'ptAgoraCard') : card('🚨 Problemas do dia', '', lista(errosDia, 'Nenhum erro neste dia ✔'), 'ptAgoraCard')}
      ${A().copiaSetoresHtml(r)}
      ${card('🕒 Quem sai a que horas', `Pela jornada do dia e pelas batidas. <label class="check-row"><input type="checkbox" id="afdSo" ${soProblemas ? 'checked' : ''}/> Só quem tem problema</label>`, tb.length ? `<div class="afd-scroll pt-scroll"><table class="afd-tbl pt-tbl"><thead><tr><th>Colaboradora</th>${r.todos ? '<th>Setor</th>' : ''}<th>Escala</th><th>Entrada</th><th>Almoço</th><th>Volta</th><th>Saída</th><th>Saldo</th><th>Conferência</th><th></th></tr></thead><tbody>${tb.map(linhaTabela).join('')}</tbody></table></div>` : '<p class="pt-vazio">Nenhum problema encontrado neste dia ✔</p>')}
      <div class="pt-2">${card('🍽 Almoço e intervalo', 'Almoço entre 1h50 e 2h. No máximo 6h seguidas sem pausa.', lista([...seisH, ...almoco], 'Tudo certo ✔'))}${card('⏱ Horas extras', 'De quem já saiu. Até 10 min no dia não conta.', lista(extras.map((l) => item(l, '+' + dur(l.saldo), l.saldo > EXTRA_MAX ? 'erro' : l.saldo > TOL ? 'atenção' : 'info', 'saiu ' + hm(l.saida))), 'Ninguém fez hora extra.'))}
      ${card('📉 Perdas de horas', 'Teve atestado ou dispensa, ou falta lançar batida?', lista(perdas, 'Nenhuma ✔'))}${card('⚖️ CLT e escala', '11h de descanso entre um dia e outro, até ' + maxSeguidos() + ' dias seguidos e 2 folgas na semana.', lista(escala, 'Tudo certo ✔'))}
      ${c.hoje ? card('🌙 Turno da noite', 'Quem sai perto do fechamento.', lista(noite.map((l) => item(l, 'sai ' + hm(l.prev), l.prev > l.fech ? 'atenção' : 'ok', l.prev > l.fech ? 'se sair no fechamento (' + hm(l.fech) + ') fica ' + dur(l.prev - l.fech) + ' abaixo da jornada' : 'antes ou junto do fechamento (' + hm(l.fech) + ')')), 'Ninguém no fechamento.')) : ''}
      ${card('❔ Não bateram ponto', '', lista(semBater.map((l) => item(l, '', '', 'escala ' + l.prev0, btFalta(l) + btCorrige(l))), 'Todo mundo que trabalhava bateu ✔') + (deFolga.length ? `<details><summary>De folga ou ausentes: ${deFolga.length}</summary><p class="helper">${deFolga.map((l) => esc(l.nome) + ' (' + esc(l.prev0.toLowerCase()) + ')').join(' · ')}</p></details>` : ''))}</div>
      ${A().foraHtml(r)}`;
  }

  function mostra(c) {
    ctx = c;
    const temDia = !!c.r;
    if (temDia && c.r.pos) {
      /* o horário da escala fica em prev0: "prev" passa a ser a saída prevista */
      c.r.linhas.forEach((l) => {
        l.prev0 = l.prev;
        l.prev = null;
      });
      prepara(c);
      /* textoAlertas (WhatsApp) usa o horário da escala */
    }
    const hoje = temDia && c.r.pos && c.hoje;
    let miolo;
    if (!temDia)
      miolo = `<div class="pt-inicio"><h4>Nenhum ponto aberto ainda</h4><p>No programa do relógio, gere o arquivo <b>AFD</b> (termina em .txt e costuma ficar em Downloads) e abra aqui.</p><p class="helper">As batidas da sua equipe ficam guardadas na conta: depois dá para voltar a esta tela sem o arquivo.</p></div>`;
    else if (!c.r.pos) miolo = `<p class="adm-vazio">O dia ${br(c.iso)} está fora das 4 semanas desta escala (${range(0).split(' a ')[0]} a ${range(3).split(' a ')[1]}). Ajuste a data inicial ou escolha outro dia.</p>`;
    else miolo = corpo(c);
    const o = document.createElement('div');
    o.id = 'afdOv';
    o.className = 'afd-ov';
    const DS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
    const dias = temDia ? [...c.afd.dias].reverse() : [];
    o.innerHTML = `<div class="afd-box pt-box" role="dialog" aria-label="Conferência do ponto"><div class="afd-top"><h3>🕒 Conferir ponto${temDia && c.afd.empresa ? ' · ' + esc(c.afd.empresa) : ''}</h3><span class="pt-top-bt"><button type="button" class="button" id="ptAbrir">📥 Abrir arquivo do ponto</button><button type="button" class="button outline" id="afdFecha">Fechar</button></span></div>${
      temDia
        ? `<div class="afd-filtros"><label>Dia <select id="afdDia">${dias.map((d) => `<option value="${d}" ${d === c.iso ? 'selected' : ''}>${DS[new Date(d + 'T12:00:00').getDay()]} ${br(d)}</option>`).join('')}</select></label>${
            c.ks.length > 1 ? `<label>Setor <select id="afdSetor"><option value="__todos" ${c.setor === '__todos' ? 'selected' : ''}>Todos os setores</option>${c.ks.map((k) => `<option value="${k}" ${c.setor === k ? 'selected' : ''}>${esc(SECTORS[k])}</option>`).join('')}</select></label>` : ''
          }${hoje ? `<label>Conferir como se fossem <input type="time" id="ptAgora" value="${hm(c.NOW)}"></label>${simula !== null ? '<button type="button" class="button outline" id="ptJa">Voltar para agora</button>' : ''}` : ''}${
            c.r.pos ? `<span class="afd-acoes"><button type="button" class="button outline" id="afdCopia">📋 Copiar todos</button><button type="button" class="button outline" id="afdResumo">Resumo da semana</button><button type="button" class="button outline" id="afdRelMes">📊 Relatório do mês</button></span>` : ''
          }</div>${
            c.r.pos
              ? `<div class="afd-filtros pt-f2"><input type="search" id="ptBusca" placeholder="🔍 Pesquisar pelo nome…" value="${esc(busca)}">${hoje ? `<label>Quem estoura até <input type="time" id="ptEst" value="${hm(estoura)}"></label><button type="button" class="button outline" id="ptEstVer">${estouraAberto ? 'Fechar lista' : 'Ver lista'}</button><button type="button" class="button outline" id="ptEstImp">🖨 Imprimir</button>` : ''}</div>`
              : ''
          }`
        : ''
    }${miolo}</div>`;
    document.body.appendChild(o);
    liga(o, c);
    filtra(o);
    if (hoje && simula === null) relogio = setInterval(atualiza, 60000);
  }
  /* a cada minuto refaz a conta, sem atrapalhar quem está digitando ou com um balão aberto */
  function atualiza() {
    const o = document.getElementById('afdOv');
    if (!o) return para();
    if (document.querySelector('.ask-overlay,#ptCorOv,#afdNomesOv') || (o.contains(document.activeElement) && /INPUT|SELECT/.test(document.activeElement.tagName))) return;
    redesenha();
  }
  function redesenha() {
    const y = (document.getElementById('afdOv') || {}).scrollTop || 0,
      yt = (document.querySelector('.pt-scroll') || {}).scrollTop || 0;
    A().desenha(ctx.iso);
    const o = document.getElementById('afdOv'),
      t = document.querySelector('.pt-scroll');
    if (o) o.scrollTop = y;
    if (t) t.scrollTop = yt;
  }
  function para() {
    clearInterval(relogio);
    relogio = null;
  }
  const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function filtra(o) {
    const ps = norm(busca).split(/\s+/).filter(Boolean);
    o.querySelectorAll('[data-pt-nome]').forEach((el) => (el.hidden = !ps.every((p) => norm(el.dataset.ptNome).includes(p))));
  }
  const lerHora = (t) => (/^\d{2}:\d{2}$/.test(t) ? mins(t) : null);

  function liga(o, c) {
    const q = (s) => o.querySelector(s),
      on = (s, ev, f) => q(s) && q(s).addEventListener(ev, f);
    const sai = () => {
      simula = null;
      busca = '';
      A().fecha();
    };
    on('#afdFecha', 'click', sai);
    on('#ptAbrir', 'click', () => document.getElementById('afdFile').click());
    on('#afdDia', 'change', (e) => {
      simula = null;
      A().desenha(e.target.value);
    });
    on('#afdSetor', 'change', (e) => c.trocaSetor(e.target.value));
    on('#afdSo', 'change', (e) => {
      soProblemas = e.target.checked;
      redesenha();
    });
    on('#ptBusca', 'input', (e) => {
      busca = e.target.value;
      filtra(o);
    });
    on('#ptAgora', 'change', (e) => {
      simula = lerHora(e.target.value);
      redesenha();
    });
    on('#ptJa', 'click', () => {
      simula = null;
      redesenha();
    });
    on('#ptEst', 'change', (e) => {
      const h = lerHora(e.target.value);
      if (h === null) return;
      estoura = h;
      if (estouraAberto) redesenha();
    });
    on('#ptEstVer', 'click', () => {
      estouraAberto = !estouraAberto;
      redesenha();
    });
    on('#ptEstImp', 'click', () => imprimeEstouro(c));
    on('#afdCopia', 'click', () => A().copia(A().textoAlertas(c.r)));
    on('#afdResumo', 'click', () => A().resumoSemana(c.iso));
    on('#afdRelMes', 'click', () => window.afdRelatorio.abreRelatorio());
    o.addEventListener('click', (e) => {
      if (e.target === o) return sai();
      const b = e.target.closest('button');
      if (!b) return;
      const d = b.dataset;
      if (d.afdSetor) c.trocaSetor(d.afdSetor);
      else if (d.afdCopia) A().copia(A().textoAlertas(c.r, d.afdCopia), SECTORS[d.afdCopia]);
      else if (d.afdLanca) A().lancaFalta(d.afdLanca, c.iso);
      else if (d.ptNomes) A().ligaNomes(d.ptNomes, c.iso);
      else if (d.ptCor) corrige(d.ptCor, c.iso);
    });
  }

  /* ===== corrigir o ponto de uma pessoa no dia ===== */
  function corrige(ref, isoD) {
    const [k, i] = ref.split('|'),
      l = ctx.r.linhas.find((x) => x.k === k && x.idx === +i);
    if (!l) return;
    const sec = state.sectors[k],
      ficha = ((state.roster || {})[k] || [])[+i] || {},
      aj = ((sec.pontoAj || {})[isoD] || {})[l.nome] || {},
      mais = { ...(aj.mais || {}) },
      menos = { ...(aj.menos || {}) };
    const o = document.createElement('div');
    o.id = 'ptCorOv';
    o.className = 'afd-ov';
    const pinta = () => {
      const todas = [...new Set([...l.batidas.filter((h) => !(aj.mais || {})[h]), ...Object.keys(mais).map(Number), ...Object.keys(menos).map(Number)])].sort((a, b) => a - b);
      o.querySelector('.pt-bats').innerHTML =
        todas
          .map((h) => `<li><b class="${menos[h] ? 'pt-fora' : ''}">${hm(h)}</b><small>${mais[h] ? 'lançada à mão · ' + esc(mais[h]) : menos[h] ? 'tirada' : 'do relógio'}</small><button type="button" class="button outline" data-h="${h}">${menos[h] ? 'Voltar' : 'Tirar'}</button></li>`)
          .join('') || '<li>Sem batidas neste dia.</li>';
    };
    o.innerHTML = `<div class="afd-box pt-cor-box" role="dialog" aria-label="Corrigir ponto"><div class="afd-top"><h3>✏️ Corrigir ponto</h3></div><p><b>${esc(l.nome)}</b> · ${br(isoD)}</p><ul class="pt-bats"></ul>
      <div class="pt-add"><label>Batida que faltou <input type="time" id="ptcH"></label><label>Motivo <select id="ptcM"><option>Esqueceu de bater</option><option>Relógio com problema</option><option>Trabalho externo</option><option>Outro</option></select></label><button type="button" class="button outline" id="ptcAdd">+ Lançar</button></div>
      <label class="check-row"><input type="checkbox" id="ptcApr" ${ficha.aprendiz ? 'checked' : ''}> Aprendiz de 4h (sem hora extra; vale para todos os dias)</label>
      <p class="helper">Corrige só a conferência do app. O arquivo do relógio e a escala não mudam.</p><div class="ask-actions"><button type="button" class="button outline" id="ptcNao">Cancelar</button><button type="button" class="button" id="ptcSim">Salvar</button></div></div>`;
    document.body.appendChild(o);
    pinta();
    o.querySelector('.pt-bats').onclick = (e) => {
      const b = e.target.closest('[data-h]');
      if (!b) return;
      const h = b.dataset.h;
      if (mais[h]) delete mais[h];
      else if (menos[h]) delete menos[h];
      else menos[h] = 1;
      pinta();
    };
    const lanca = () => {
      const h = lerHora(o.querySelector('#ptcH').value);
      if (h === null) return false;
      if (menos[h]) delete menos[h];
      else if (!l.batidas.includes(h)) mais[h] = o.querySelector('#ptcM').value;
      o.querySelector('#ptcH').value = '';
      pinta();
      return true;
    };
    o.querySelector('#ptcAdd').onclick = () => lanca() || toast('Informe o horário da batida.');
    o.querySelector('#ptcNao').onclick = () => o.remove();
    o.querySelector('#ptcSim').onclick = () => {
      lanca(); /* horário digitado sem clicar em Lançar também vale */
      const P = (sec.pontoAj = sec.pontoAj || {}),
        D = (P[isoD] = P[isoD] || {});
      if (Object.keys(mais).length || Object.keys(menos).length) D[l.nome] = { mais, menos };
      else delete D[l.nome];
      if (!Object.keys(D).length) delete P[isoD];
      /* guarda pelo mesmo tempo das batidas (90 dias) */
      const corte = somaDia(agora().dia, -90);
      Object.keys(P).forEach((d) => d < corte && delete P[d]);
      if (o.querySelector('#ptcApr').checked) ficha.aprendiz = true;
      else delete ficha.aprendiz;
      o.remove();
      if (typeof save === 'function') save();
      render();
      redesenha();
      toast('Ponto corrigido.', true);
    };
  }

  window.pontoPainel = { mostra, para, preverEstouro: (H) => preverEstouro(ctx, H), dados: () => ctx };
})();
