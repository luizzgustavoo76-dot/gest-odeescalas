/* folgas.js — folgas: sugerir, completar, replicar, análise e rascunho
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
function repPar(kind, oque) {
  const ult = state.selectedWeek >= sector().weeks.length - 1;
  return `<div class="rep-par" role="group" aria-label="Levar ${escape(oque)} para outras semanas"><span class="rep-rot">${escape(oque)}:</span><button type="button" class="button outline" data-replicate="${kind}" data-alvo="todas" title="Copia da Semana ${state.selectedWeek + 1} para as outras semanas (semanas com cadeado não mudam)">⇉ Em todas as semanas</button><button type="button" class="button outline" data-replicate="${kind}" data-alvo="prox" ${ult ? 'disabled' : ''} title="Copia da Semana ${state.selectedWeek + 1} só para as semanas depois dela">↪ Nesta e nas próximas</button></div>`;
}
/* build 260: alvo = 'todas' (as outras 3 semanas) ou 'prox' (só as semanas depois desta) */
async function replicate(kind, alvo = 'todas') {
  const origem = state.selectedWeek,
    soSeguintes = kind === 'all' || alvo === 'prox'; /* preenchimento completo: só as semanas depois desta */
  if (soSeguintes) {
    const dest = sector().weeks.map((_, i) => i).filter((i) => i > origem);
    if (!dest.length) return toast('Esta é a última semana do ciclo: não há semanas depois dela para receber a cópia.', true);
  }
  if (kind === 'all') {
    const dest = sector().weeks.map((_, i) => i).filter((i) => i > origem);
    const nm = dest.map((i) => i + 1).join(', ');
    if (!(await askConfirm('Copiar o preenchimento completo da Semana ' + (origem + 1) + ' para a(s) semana(s) ' + nm + '?\n\nO que está nelas será substituído. As semanas anteriores não mudam. Dá para voltar com o botão Desfazer.')))
      return toast('Nada foi alterado.', true);
  }
  snapDesfazer();
  const source = clone(week());
  sector().weeks.forEach((target, index) => {
    if (index === state.selectedWeek) return;
    if (soSeguintes && index < origem) return;
    if (target.travada) return; /* semana travada (cadeado) não recebe cópia */
    normalizeWeek(target);
    if (kind === 'all') {
      sector().weeks[index] = clone(source);
      /* a cópia é escala planejada: não leva a marca de "veio do ponto" nem o plano antigo da semana de origem
         (senão, ao reaplicar o ponto, as semanas copiadas voltavam para o plano antigo e ficavam travadas) */
      delete sector().weeks[index].realizada;
      delete sector().weeks[index].travada;
      delete sector().weeks[index].planoAntes;
      delete sector().weeks[index].realizadaLiberada;
      delete sector().weeks[index].pdvDia; /* PDV trocado à mão num dia é só daquela semana */
      normalizeWeek(sector().weeks[index]);
      sortShifts(sector().weeks[index]);
      fixSundays(sector().weeks[index], source, index);
      return;
    }
    if (kind === 'team') {
      target.activeCount = source.activeCount;
      target.model = source.model;
      target.employees = clone(source.employees);
      target.shifts.forEach((s) => sync(s, target.model, undefined, target));
      fixSundays(target, source, index);
    }
    if (kind === 'shifts') {
      target.shifts = clone(source.shifts);
      target.sunday = clone(source.sunday);
      /* build 259: leva junto "Domingo com vários turnos" e os turnos do domingo (quem fica em cada turno continua de cada domingo) */
      const dv = betaDomTurnos(sector(), source);
      target.domVarios = dv;
      if (dv && Array.isArray(source.domTurnos) && source.domTurnos.length) {
        target.domTurnos = clone(source.domTurnos);
        if (source.domModo) target.domModo = source.domModo;
        else delete target.domModo;
        delete target.domTurnoSel;
      }
    }
    if (kind === 'rotation') {
      target.rotation = clone(source.rotation);
    }
    if (kind === 'pdvs' && hasPdv()) target.pdvCount = source.pdvCount;
    /* build 260: regras dos postos da semana (mínimo no domingo, pode ficar sem ninguém, evitar folga em) */
    if (kind === 'postos') {
      if (source.sundayPostMin) target.sundayPostMin = clone(source.sundayPostMin);
      else delete target.sundayPostMin;
      if (source.regrasPosto) target.regrasPosto = clone(source.regrasPosto);
      else delete target.regrasPosto;
    }
    /* build 265: números do rodízio dos postos (o rodízio é refeito depois da cópia) */
    if (kind === 'rodizioPostos') {
      if (source.postShifts) target.postShifts = clone(source.postShifts);
      else delete target.postShifts;
    }
    /* build 260: quantidade de colaboradoras e PDVs disponíveis (sem copiar folgas nem pessoas). Modelo: só existe o 5x2 (build 297) */
    if (kind === 'cfgEquipe') {
      target.activeCount = source.activeCount;
      if (source.pdvCount) target.pdvCount = source.pdvCount;
    }
    normalizeWeek(target);
    sortShifts(target);
  });
  if (hasPdv()) sector().weeks.forEach((ww, k) => corrigePdvRepetido(ww, k));
  ajustaTurnosDomDescanso(origem + 1);
  render();
}
/* Folgas equilibradas: escolhe os dias de folga de cada colaboradora para que cada turno (cedo, meio, tarde) fique com
   a quantidade de pessoas o mais parecida possível em todos os dias, sem sábado sempre que der, sem repetir o dia de folga
   de Recepção/Fiscal e sem passar de 6 dias seguidos de trabalho entre uma semana e outra (art. 67 da CLT). */
/* movimento esperado de atendimento por dia da semana (editável na aba Gerar): quanto maior o movimento, menos folgas naquele dia */
const MOVE_NOTE =
  ' As folgas seguem o movimento esperado de cada dia (aba Gerar): mais folgas nos dias fracos e menos nos de pico, sempre com ao menos metade de cada turno e alguém em cada posto.';
const MOV_LEVELS = [
  ['baixo', 'Baixo', 4],
  ['medio', 'Médio', 3],
  ['alto', 'Alto', 2],
  ['muito', 'Muito alto', 1],
];
const MOV_DEFAULT = {
  segunda: 'baixo',
  terça: 'baixo',
  quarta: 'medio',
  quinta: 'medio',
  sexta: 'alto',
  sábado: 'muito',
  domingo: 'alto',
};
function movement() {
  const s = sector(),
    m = s.movement || {},
    out = {};
  Object.keys(MOV_DEFAULT).forEach((k) => {
    out[k] = MOV_LEVELS.some((l) => l[0] === m[k]) ? m[k] : MOV_DEFAULT[k];
  });
  return out;
}
const movLabel = (k) => MOV_LEVELS.find((l) => l[0] === movement()[k])[1],
  movWeight = (k) => MOV_LEVELS.find((l) => l[0] === movement()[k])[2];
function balanceOffs(w, chain) {
  const weeks = sector().weeks,
    wi = weeks.indexOf(w),
    prev = wi > 0 ? weeks[wi - 1] : null,
    next = !chain && wi >= 0 && wi < weeks.length - 1 ? weeks[wi + 1] : null;
  const dayKeys = DAYS.filter((d) => d[0] !== 'domingo').map((d) => d[0]),
    idx = (k) => dayKeys.indexOf(k);
  const emps = w.employees;
  const cnt = {},
    tot = dayKeys.map(() => 0),
    used = {};
  const get = (s, d) => cnt[s + '-' + d] || 0,
    put = (s, d) => {
      cnt[s + '-' + d] = get(s, d) + 1;
      tot[d]++;
    };
  const need = (e) => offLimit(e, '5x2', wi);
  const wts = dayKeys.map((k, d) => (closedDay(k, wi) ? 0 : movWeight(k))),
    wsum = wts.reduce((a, b) => a + b, 0) || 1;
  const totNeed = emps.reduce((t, e) => t + need(e), 0),
    shiftNeed = {},
    shiftMem = {},
    postMem = {};
  emps.forEach((e) => {
    shiftNeed[e.shift] = (shiftNeed[e.shift] || 0) + need(e);
    shiftMem[e.shift] = (shiftMem[e.shift] || 0) + 1;
    if (hasPosts()) postMem[e.station] = (postMem[e.station] || 0) + 1;
  });
  const tgt = (s, d) => ((shiftNeed[s] || 0) * wts[d]) / wsum,
    tgtTot = (d) => (totNeed * wts[d]) / wsum,
    postCnt = {};
  const lastOff = (x) => Math.max(-1, ...x.offDays.map(idx));
  const lims = emps.map((e, i) => {
    /* com a semana começando no domingo não há mais amarra entre semanas: cada semana tem a sua folga (o app avisa se passar de 6 dias seguidos) */
    return { ub: 5, lb: 0 };
  });
  /* feriado: ninguém recebe folga nele (não contaria); loja fechada também não entra na cobertura */
  const closedIdx = dayKeys.map((k) => diaFeriado(k, wi));
  /* férias/atestado: nesses dias a pessoa já está fora; não recebe folga neles e conta como ausente na cobertura */
  const ausD = emps.map((e) => dayKeys.map((k) => wi >= 0 && !!ausente(e, k, wi)));
  const allowed = (i) => dayKeys.map((k, d) => d).filter((d) => !closedIdx[d] && !ausD[i][d]);
  const order = emps
    .map((e, i) => i)
    .sort((a, b) => {
      const ga = noSameOff().includes(emps[a].station) ? 0 : 1,
        gb = noSameOff().includes(emps[b].station) ? 0 : 1;
      if (ga !== gb) return ga - gb;
      const ta = (lims[a].ub < 5 ? 0 : 1) + (lims[a].lb > 0 ? 0 : 1),
        tb = (lims[b].ub < 5 ? 0 : 1) + (lims[b].lb > 0 ? 0 : 1);
      return ta - tb || emps[a].shift - emps[b].shift || a - b;
    });
  /* descanso a cada 6 dias: depois de uma semana com domingo de folga, quem trabalha o domingo seguinte deve folgar cedo na semana (senão passa de 6 dias seguidos);
     e na semana do domingo de folga (5x2) a folga fica mais para o fim da semana */
  const seqCost = (e, d) => {
    let c = 0;
    const pe = prev && prev.employees[emps.indexOf(e)];
    if (e.sundayWork && pe && !pe.sundayWork) {
      const p2 = Math.max(0, ...pe.offDays.map((k) => idx(k) + 1));
      c += Math.max(0, d + 1 - p2 - 1) * 600;
    } else if (!e.sundayWork) c += (5 - d) * 120;
    return c;
  };
  const dayCost = (e, d, picked) => {
    const cs = get(e.shift, d) + picked.filter((x) => x === d).length;
    let c = (2 * (cs - tgt(e.shift, d)) + 1) * 100 + (2 * (tot[d] - tgtTot(d)) + 1) * 30; // segue o movimento esperado do dia
    if (!picked.length) c += seqCost(e, d);
    if (evitaDia(e.station, dayKeys[d], w)) c += 400; // evita os dias marcados para o posto (regra configurável; padrão: sábado)
    c += folgaColada(w, wi, e, dayKeys[d], picked.map((x) => dayKeys[x])) * 350; // folgas não seguidas (preferência da aba Regras)
    const M = shiftMem[e.shift] || 0;
    if (M >= 2 && M - (cs + 1) < Math.ceil(M / 2)) c += 8000; // pelo menos metade do turno presente
    if (noSameOff().includes(e.station) && used['nso-' + d]) c += 5000; // Fiscal/Recepção (todos os postos marcados formam um grupo): mesmo dia só se não houver saída
    if (hasPosts() && !podeVazio(e.station, w) && (postMem[e.station] || 0) >= 2 && (postCnt[e.station + '-' + d] || 0) + 1 >= postMem[e.station])
      c += 8000; // nunca deixar o posto sem ninguém
    return c + picked.filter((x) => x === d).length * 9999;
  };
  emps.forEach((e, i) =>
    ausD[i].forEach((a, d) => {
      if (a && !closedIdx[d]) {
        put(e.shift, d);
        postCnt[e.station + '-' + d] = (postCnt[e.station + '-' + d] || 0) + 1;
      }
    }),
  );
  order.forEach((i) => {
    const e = emps[i],
      n = Math.min(need(e), allowed(i).length),
      { ub, lb } = lims[i];
    let cand = allowed(i);
    if (!e.sundayWork) cand = cand.filter((d) => d <= ub);
    if (!cand.length) cand = allowed(i).filter((d) => d <= Math.max(ub, 0));
    if (!cand.length) cand = [0];
    let best = null;
    const tryPick = (picks) => {
      if (e.sundayWork && Math.max(...picks) < lb) return;
      // custo acumulado considerando as escolhas já feitas nesta combinação
      const t = {};
      let c = 0;
      picks.forEach((d, k) => {
        c += dayCost(e, d, picks.slice(0, k)) + (t[d] || 0) * 0;
        t[d] = 1;
      });
      // custo de desequilíbrio: soma dos quadrados das contagens depois de aplicar

      if (best === null || c < best.c) best = { c, picks };
    };
    if (n === 0) {
      e.offDays = [];
      return;
    }
    /* folga fixa: os dias travados entram primeiro; o gerador só escolhe o que faltar */
    const lock = (e.folgaFixa || []).map(idx).filter((d) => d >= 0 && allowed(i).includes(d)).slice(0, n);
    if (lock.length >= n) best = { c: 0, picks: lock.slice(0, n) };
    else if (lock.length) cand.filter((d) => !lock.includes(d)).forEach((d) => tryPick([...lock, d]));
    else if (n === 1) cand.forEach((d) => tryPick([d]));
    else for (let a = 0; a < cand.length; a++) for (let b = a + 1; b < cand.length; b++) tryPick([cand[a], cand[b]]);
    if (!best) {
      const f = (e.sundayWork && lb > 0 ? cand.filter((d) => d >= lb) : cand)[0] ?? cand[0];
      best = { picks: n === 1 ? [f] : [cand[0], cand[1] ?? cand[0]] };
    }
    best.picks.sort((a, b) => a - b);
    e.offDays = best.picks.map((d) => dayKeys[d]);
    best.picks.forEach((d) => {
      put(e.shift, d);
      postCnt[e.station + '-' + d] = (postCnt[e.station + '-' + d] || 0) + 1;
      if (noSameOff().includes(e.station)) used['nso-' + d] = 1;
    });
  });
}
function suggestOffFor(w) {
  balanceOffs(w, false);
}
function offForEmp(w, e, i) {
  const g = noSameOff().includes(e.station) ? w.employees.filter((x) => noSameOff().includes(x.station)) : null;
  return g ? offFor(e, g.indexOf(e), w.model, true) : offFor(e, i, w.model);
}
function offFor(e, i, model, grp) {
  const g = i % 3;
  if (grp) {
    const G = [
        [0, 3],
        [1, 4],
        [2, 5],
      ][i % 3],
      gp = [WD[G[0]], WD[G[1]]];
    return e.sundayWork ? gp : [gp[0]];
  }
  const P = [
      [0, 2],
      [1, 3],
      [2, 4],
      [0, 3],
      [1, 4],
    ],
    pr = P[i % 5],
    pair = [WD[pr[0]], WD[pr[1]]];
  return e.sundayWork ? pair : [pair[Math.floor(i / 5) % 2]];
}
/* ao copiar uma semana, as semanas a distância ímpar recebem o domingo de quem NÃO trabalhou na origem (mesma quantidade) */
function fixSundays(target, source, idx) {
  if (Math.abs(idx - state.selectedWeek) % 2 === 0) return;
  const k = source.employees.filter((e) => e.sundayWork).length,
    non = source.employees.map((e, i) => i).filter((i) => !source.employees[i].sundayWork),
    pick = new Set(non.slice(0, k));
  target.employees.forEach((e, i) => {
    const was = e.sundayWork;
    e.sundayWork = pick.has(i);
    if (was !== e.sundayWork) e.offDays = offForEmp(target, e, i);
  });
}
/* ===== análise de folgas: cobertura por dia, turno e posto, e o que acontece se mais 1 folgar ===== */
/* ===== resumo do ciclo (4 semanas) por colaboradora: domingos, folgas, dias e horas ===== */
function resumoCiclo() {
  const weeks = sector().weeks,
    /* build 337: quem entrou depois da Semana 1 também aparece */
    n = Math.max(...weeks.map((w) => w.employees.length));
  return Array.from({ length: n }, (_, i) => {
    const r = { name: weeks.find((w) => w.employees[i]).employees[i].name, sem: 0, domT: 0, domF: 0, folgas: 0, dias: 0, min: 0, aus: 0, ausDom: 0, seq: 0 };
    let run = 0;
    weeks.forEach((w, wi) => {
      const e = w.employees[i];
      if (!e) return;
      if (!foraSemana(e, wi)) r.sem++;
      DAYS.forEach((d) => {
        const a = ausente(e, d[0], wi),
          t = worksOn(e, d[0], wi);
        if (a && a.tipo === 'entra') return; /* ainda não tinha entrado */
        if (a && a.tipo === 'saiu') {
          /* build 275: saiu da escala não conta como férias */
          if (!r.saiuEm) r.saiuEm = a.de;
          return;
        }
        if (a) {
          r.aus++;
          if (d[0] === 'domingo') r.ausDom++;
        }
        else if (d[0] === 'domingo') t ? r.domT++ : closedDay('domingo', wi) || r.domF++;
        else if (e.offDays.includes(d[0]) && !closedDay(d[0], wi)) r.folgas++;
        if (t) {
          r.dias++;
          run++;
          r.seq = Math.max(r.seq, run);
        } else run = 0;
      });
      r.min += weekMin(e, w, wi);
    });
    return r;
  });
}
function renderResumo() {
  const el = document.getElementById('resumoCiclo');
  if (!el) return;
  const L = resumoCiclo(),
    lim = maxSeguidos(); /* build 337: o limite da aba Regras, igual ao aviso de erros */
  const rows = L.map(
    (r) =>
      `<tr><th class="oa-row">${escape(r.name)}${r.saiuEm ? ` <small class="saiu-tag">saiu em ${brData(r.saiuEm).slice(0, 5)}</small>` : ''}</th><td data-label="Domingos trabalhados">${r.domT}</td><td data-label="Domingos de folga" class="${(r.sem < 4 ? r.domT > 2 : r.domF + r.ausDom < 2) && !r.saiuEm ? 'oa-bad' : ''}">${r.domF}</td><td data-label="Folgas na semana">${r.folgas}</td><td data-label="Dias trabalhados">${r.dias}</td><td data-label="Horas no ciclo">${hm(r.min)}</td><td data-label="Média por semana">${hm(Math.round(r.min / (r.sem || 1)))}</td><td data-label="Maior sequência (dias)" class="${r.seq > lim ? 'oa-bad' : ''}">${r.seq}</td><td data-label="Férias / atestado">${r.aus || '—'}</td></tr>`,
  ).join('');
  el.innerHTML = `<div class="section-heading"><div><p class="eyebrow">RESUMO DO CICLO</p><h2>Resumo por colaboradora</h2><p>${short(date('domingo', 0))} a ${short(date('sábado', 3))} · 4 semanas de ${SECTORS[state.selectedSector]}. Em vermelho: menos de 2 domingos de folga no mês ou mais de ${lim} dias seguidos de trabalho.</p></div></div><div class="table-wrap"><table class="oa-table resumo-table"><thead><tr><th>Colaboradora</th><th>Domingos trabalhados</th><th>Domingos de folga</th><th>Folgas na semana</th><th>Dias trabalhados</th><th>Horas no ciclo</th><th>Média por semana</th><th>Maior sequência (dias)</th><th>Dias de férias / atestado</th></tr></thead><tbody>${rows}</tbody></table></div>`;
}
/* ===== Rascunho de folgas: no modo ajuste, + e − só mudam a QUANTIDADE desejada de folgas por posto/turno/dia (livre).
   Os erros aparecem na hora; "Aplicar" redistribui as folgas das pessoas para bater com o rascunho. ===== */
let rascunho = null;
const chaveRasc = () => state.selectedSector + '/' + state.selectedWeek;
function gruposFolga(w = week(), wi = state.selectedWeek) {
  const emps = w.employees.filter((e) => !foraSemana(e, wi)),
    out = [];
  if (hasPosts())
    postKeys().forEach((k) =>
      w.shifts.forEach((s, i) => {
        const mem = emps.filter((e) => e.station === k && e.shift === i);
        if (mem.length) out.push({ g: 'pt:' + k + ':' + i, rot: (POST_NAMES[k] || k) + ' · ' + s.name, mem });
      }),
    );
  else
    w.shifts.forEach((s, i) => {
      const mem = emps.filter((e) => e.shift === i);
      if (mem.length) out.push({ g: 't:' + i, rot: s.name, mem });
    });
  return out;
}
const diasUteis = (wi = state.selectedWeek) => DAYS.filter((d) => d[0] !== 'domingo' && !diaFeriado(d[0], wi));
/* dias da semana que já vieram do ponto (já aconteceram): as folgas desses dias não mudam */
function diasDoPonto(wi = state.selectedWeek) {
  const w = sector().weeks && sector().weeks[wi];
  if (!w || !w.realizada) return [];
  const r = sector().realizado && sector().realizado[ymd(date('domingo', wi))],
    c = (r && r.cobertos) || [];
  return DAYS.map((d) => d[0]).filter((d) => c.includes(ymd(date(d, wi))));
}
/* quantas folgas de seg-sáb a pessoa tem que ter: com férias/atestado em parte da semana, as que ela já tem fora do afastamento */
const folgasDaPessoa = (e, dias, wi = state.selectedWeek) =>
  ausSemana(e, wi) ? dias.filter((d) => !ausente(e, d[0], wi) && !worksOn(e, d[0], wi)).length : Math.min(offLimit(e), dias.length);
const folgaReal = (mem, dk, wi = state.selectedWeek) => mem.filter((e) => !worksOn(e, dk, wi)).length;
function rascAtivo() {
  if (!rascunho || rascunho.chave !== chaveRasc()) return null;
  const gs = gruposFolga();
  /* equipe mudou (gente entrou/saiu do grupo): o rascunho perde o sentido */
  if (gs.length !== Object.keys(rascunho.g).length || gs.some((x) => !rascunho.g[x.g] || rascunho.g[x.g].ids.join() !== x.mem.map((e) => e.id).join())) {
    rascunho = null;
    return null;
  }
  return rascunho;
}
function rascIniciar() {
  const g = {};
  gruposFolga().forEach((x) => {
    const v = {};
    diasUteis().forEach((d) => (v[d[0]] = folgaReal(x.mem, d[0])));
    g[x.g] = { ids: x.mem.map((e) => e.id), v };
  });
  rascunho = { chave: chaveRasc(), g };
  return rascunho;
}
/* quantas folgas de seg-sáb o grupo precisa ter; quem está de férias/atestado num dia já conta como folga daquele dia */
function rascInfo(x, wi = state.selectedWeek) {
  const dias = diasUteis(wi),
    ausDia = {},
    fixoDia = {};
  const ponto = diasDoPonto(wi);
  dias.forEach((d) => {
    ausDia[d[0]] = x.mem.filter((e) => ausente(e, d[0], wi)).length;
    fixoDia[d[0]] = x.mem.filter((e) => !ausente(e, d[0], wi) && e.offDays.includes(d[0]) && (travada(e, d[0]) || ponto.includes(d[0]))).length;
  });
  const precisa = x.mem.reduce((t, e) => t + dias.filter((d) => ausente(e, d[0], wi)).length + folgasDaPessoa(e, dias, wi), 0);
  return { dias, ausDia, fixoDia, precisa, ponto };
}
/* bloqueiam o Aplicar: conta de folgas errada ou impossível. Posto sem ninguém num dia é só alerta (falta gente mesmo) */
function rascAvisos() {
  const r = rascAtivo();
  if (!r) return [];
  const out = [];
  gruposFolga().forEach((x) =>
    diasUteis().forEach((d) => {
      if (String(x.g).startsWith('pt:') && podeVazio(String(x.g).split(':')[1])) return;
      if ((r.g[x.g].v[d[0]] || 0) >= x.mem.length) out.push(x.rot + ' em ' + d[0] + ': ninguém trabalhando (vai faltar gente nesse dia).');
    }),
  );
  return out;
}
/* erros de um grupo com estas quantidades de folga por dia (v); usado pelo rascunho de folgas e pelo da cobertura por hora */
function errosGrupo(x, v, semSoma) {
  const out = [],
    inf = rascInfo(x),
    soma = inf.dias.reduce((t, d) => t + (v[d[0]] || 0), 0);
  if (!semSoma && soma !== inf.precisa)
    out.push(x.rot + ': ' + soma + ' folga' + (soma === 1 ? '' : 's') + ' de segunda a sábado, mas precisa de ' + inf.precisa + ' (' + (soma < inf.precisa ? 'faltam ' + (inf.precisa - soma) : 'sobram ' + (soma - inf.precisa)) + ').');
  inf.ponto.forEach((dk) => {
    const real = folgaReal(x.mem, dk);
    if (inf.dias.some((d) => d[0] === dk) && (v[dk] || 0) !== real)
      out.push(x.rot + ' em ' + dk + ': esse dia já aconteceu (veio do ponto), ficam ' + real + ' de folga.');
  });
  inf.dias.forEach((d) => {
    const n = v[d[0]] || 0;
    if (n < inf.ausDia[d[0]] + inf.fixoDia[d[0]])
      out.push(x.rot + ' em ' + d[0] + ': no mínimo ' + (inf.ausDia[d[0]] + inf.fixoDia[d[0]]) + ' de folga (férias/atestado ou folga fixa nesse dia).');
  });
  /* cada pessoa folga no máximo 1 vez por dia: com poucas pessoas não dá para concentrar tudo em poucos dias */
  inf.dias.forEach((d) => {
    const n = (v[d[0]] || 0) - inf.ausDia[d[0]];
    const cabe = x.mem.filter((e) => !ausente(e, d[0]) && folgasDaPessoa(e, inf.dias) > 0).length;
    if (n > cabe) out.push(x.rot + ' em ' + d[0] + ': ' + (v[d[0]] || 0) + ' de folga não cabe (só ' + (cabe + inf.ausDia[d[0]]) + ' pessoa(s) podem folgar nesse dia).');
  });
  return out;
}
function rascErros() {
  const r = rascAtivo();
  if (!r) return [];
  return gruposFolga().flatMap((x) => errosGrupo(x, r.g[x.g].v));
}
/* maior sequência de dias trabalhados da pessoa i com estas folgas na semana wi, contando antes e depois da semana */
function seqComFolgas(e, wi, folgas) {
  const weeks = sector().weeks,
    i = weeks[wi].employees.indexOf(e);
  let antes = 0;
  for (let k = wi - 1, para = false; k >= 0 && !para; k--) {
    const o = weeks[k].employees[i];
    for (let d = DAYS.length - 1; d >= 0; d--) {
      if (o && worksOn(o, DAYS[d][0], k)) antes++;
      else {
        para = true;
        break;
      }
    }
  }
  if (antes === 7 * wi) antes += diasAntesDoCiclo(i);
  let depois = 0;
  for (let k = wi + 1, para = false; k < weeks.length && !para; k++) {
    const o = weeks[k].employees[i];
    for (let d = 0; d < DAYS.length; d++) {
      if (o && worksOn(o, DAYS[d][0], k)) depois++;
      else {
        para = true;
        break;
      }
    }
  }
  const trab = DAYS.map((d) => !closedDay(d[0], wi) && !ausente(e, d[0], wi) && (d[0] === 'domingo' ? e.sundayWork : !folgas.has(d[0])));
  let run = antes,
    max = 0;
  trab.forEach((t) => {
    run = t ? run + 1 : 0;
    max = Math.max(max, run);
  });
  return Math.max(max, run + depois);
}
function melhoraSequencias(P, dias, wi, pode) {
  const lim = maxSeguidos(wi),
    orig = P.map((p) => new Set(p.e.offDays.filter((d) => dias.includes(d)))),
    todas = (p) => new Set([...p.fixos, ...p.tem]);
  const custo = (k) => {
    const sq = seqComFolgas(P[k].e, wi, todas(P[k]));
    let mud = 0;
    P[k].tem.forEach((d) => !orig[k].has(d) && mud++);
    return Math.max(0, sq - lim) * 1000 + mud * 10 + sq * sq * 0.01;
  };
  for (let volta = 0, melhorou = true; melhorou && volta < 50; volta++) {
    melhorou = false;
    for (let a = 0; a < P.length; a++)
      for (let b = 0; b < P.length; b++) {
        if (a === b) continue;
        for (const da of [...P[a].tem])
          for (const db of [...P[b].tem]) {
            if (da === db || P[a].tem.has(db) || P[b].tem.has(da) || !pode(P[a], db) || !pode(P[b], da)) continue;
            const antes = custo(a) + custo(b);
            P[a].tem.delete(da);
            P[a].tem.add(db);
            P[b].tem.delete(db);
            P[b].tem.add(da);
            if (custo(a) + custo(b) < antes - 1e-9) melhorou = true;
            else {
              P[a].tem.delete(db);
              P[a].tem.add(da);
              P[b].tem.delete(da);
              P[b].tem.add(db);
            }
          }
      }
  }
}
/* monta as folgas de seg-sáb do grupo x para bater com as quantidades v (por dia). Devolve a lista P (pessoa → folgas) ou uma mensagem de erro */
function planoGrupo(x, v, wi = state.selectedWeek) {
  const inf = rascInfo(x, wi),
    dias = inf.dias.map((d) => d[0]);
  /* todo mundo entra, inclusive quem tem férias/atestado em parte da semana (só nos dias fora do afastamento);
     folga fixa e folga de dia que já veio do ponto não mudam */
  const livres = x.mem;
  const need = {};
  dias.forEach((d) => (need[d] = (v[d] || 0) - inf.ausDia[d] - inf.fixoDia[d]));
  const P = livres.map((e) => {
    const fixos = e.offDays.filter((d) => dias.includes(d) && !ausente(e, d, wi) && (travada(e, d) || inf.ponto.includes(d)));
    return { e, fixos, q: Math.max(0, folgasDaPessoa(e, inf.dias, wi) - fixos.length), tem: new Set() };
  });
  const pode = (p, d) => !p.fixos.includes(d) && !closedDay(d, wi) && !ausente(p.e, d, wi) && !inf.ponto.includes(d);
  /* 1º: mantém as folgas atuais que cabem */
  P.forEach((p) =>
    p.e.offDays.forEach((d) => {
      if (dias.includes(d) && pode(p, d) && p.tem.size < p.q && need[d] > 0) {
        p.tem.add(d);
        need[d]--;
      }
    }),
  );
  /* 2º: completa com caminhos de aumento (troca em cadeia quando precisa) */
  const aumenta = (pi, visto) => {
    const p = P[pi];
    for (const d of dias) {
      if (!pode(p, d) || p.tem.has(d) || visto.has(d)) continue;
      visto.add(d);
      if (need[d] > 0) {
        p.tem.add(d);
        need[d]--;
        return true;
      }
      for (let j = 0; j < P.length; j++)
        if (j !== pi && P[j].tem.has(d)) {
          P[j].tem.delete(d);
          if (aumenta(j, visto)) {
            p.tem.add(d);
            return true;
          }
          P[j].tem.add(d);
        }
    }
    return false;
  };
  for (let pi = 0; pi < P.length; pi++) while (P[pi].tem.size < P[pi].q) if (!aumenta(pi, new Set())) break;
  if (P.some((p) => p.tem.size < p.q) || dias.some((d) => need[d] !== 0))
    return 'Erro: não consegui montar as folgas de ' + x.rot + ' com essas quantidades (cada pessoa só folga 1 vez por dia). Mude os números e tente de novo.';
  /* 3º: escolhe QUEM muda olhando os dias seguidos (com o fim da semana anterior e o começo da seguinte):
     troca folgas entre duas pessoas do grupo (as quantidades por dia não mudam) enquanto diminuir a sequência acima do limite;
     no empate, mexe em quem tem mais folga de dias (sequência menor) e muda o mínimo possível */
  melhoraSequencias(P, dias, wi, pode);
  return P;
}
/* grava as folgas do plano nas pessoas (os dias fora de seg-sáb úteis ficam como estão) */
function gravaPlano(P, wi = state.selectedWeek) {
  const ord = (s) => DAYS.findIndex((d) => d[0] === s);
  P.forEach((p) => {
    const fora = p.e.offDays.filter((d) => !diasUteis(wi).some((y) => y[0] === d));
    p.e.offDays = [...new Set([...fora, ...p.fixos, ...p.tem])].sort((a, b) => ord(a) - ord(b));
  });
}
/* distribui as folgas: mantém o que já está certo e completa por caminhos de aumento (fluxo), sem mexer em folga fixa nem em quem tem férias/atestado */
function rascAplicar() {
  const r = rascAtivo();
  if (!r) return toast('Nada para aplicar.', true);
  if (week().travada) return toast('Semana ' + (state.selectedWeek + 1) + ' está travada 🔒: destrave para aplicar as folgas.');
  const err = rascErros();
  if (err.length) return toast('Erro: corrija antes de aplicar — ' + err[0]);
  const w = week(),
    wi = state.selectedWeek;
  const planos = [];
  for (const x of gruposFolga()) {
    const P = planoGrupo(x, r.g[x.g].v, wi);
    if (typeof P === 'string') return toast(P);
    planos.push(P);
  }
  snapDesfazer();
  planos.forEach((P) => gravaPlano(P, wi));
  if (hasPdv()) assignPdvs(w, wi, true);
  rascunho = null;
  render();
  atualizaDesfazer();
  const seqs = compliance().filter((x) => /dias seguidos/.test(x.text) && (x.weeks || []).includes(wi));
  if (seqs.length) toast('Folgas aplicadas na Semana ' + (wi + 1) + ', mas com essas quantidades não deu para evitar dias seguidos acima do limite: ' + seqs[0].text.split(';')[0] + '. Mude os números ou use Desfazer.');
  else toast('Folgas aplicadas na Semana ' + (wi + 1) + ' conforme as quantidades (escolhi quem muda para ninguém passar do limite de dias seguidos). Se não gostou, use Desfazer.', true);
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('#rascAplicar,#rascDescartar');
  if (!t) return;
  if (t.id === 'rascAplicar') rascAplicar();
  else {
    rascunho = null;
    render();
    toast('Alterações descartadas.', true);
  }
});
function rascPainel() {
  const r = rascAtivo();
  if (!r) return '<p class="rasc-bar">Use <b>+</b> e <b>−</b> nas células para montar as quantidades de folga. Depois clique em <b>Aplicar</b>.</p>';
  const err = rascErros(),
    av = rascAvisos();
  return `<div class="rasc-bar ${err.length ? 'tem-erro' : av.length ? 'tem-aviso' : 'ok'}"><div class="rasc-msgs">${err.length ? `<ul class="rasc-erros">${err.map((x) => '<li>' + escape(x) + '</li>').join('')}</ul>` : `<p><b>Quantidades conferidas.</b> ${av.length ? 'Dá para aplicar, mas atenção:' : 'Clique em Aplicar para refazer as folgas da semana.'}</p>`}${av.length ? `<ul class="rasc-avisos">${av.map((x) => '<li>' + escape(x) + '</li>').join('')}</ul>` : ''}</div><div class="rasc-acoes"><button type="button" class="button outline" id="rascDescartar">Descartar</button><button type="button" class="button" id="rascAplicar" ${err.length ? 'disabled title="Corrija os erros em vermelho primeiro"' : ''}>Aplicar alterações</button></div></div>`;
}
/* ===== build 310: rascunho da Cobertura por hora (igual ao das folgas).
   No modo ajuste, + e − nas células só anotam a mudança ("−1 na segunda", "+1 na sexta") e o quadro mostra como vai ficar.
   Nada muda na escala até clicar em "Aplicar": aí as folgas de quem cobre aquela faixa são trocadas de dia.
   Cada faixa precisa fechar a conta: quem sai de um dia entra em outro (a folga só muda de dia). ===== */
let cobRasc = null;
const cobChave = () => state.selectedSector + '/' + state.selectedWeek;
const cobRot = (g) => (g.post ? (POST_NAMES[g.post] || g.post) + ' · ' : '') + g.ini + '–' + g.fim;
function cobMembros(post, ini, fim, w = week(), wi = state.selectedWeek) {
  return w.employees.filter((x) => !foraSemana(x, wi) && (!post || x.station === post) && cobreFaixa(x, ini, fim));
}
function cobRascAtivo() {
  if (!cobRasc || cobRasc.chave !== cobChave()) return null;
  Object.keys(cobRasc.g).forEach((k) => {
    const g = cobRasc.g[k],
      ids = cobMembros(g.post, g.ini, g.fim).map((e) => e.id).join();
    /* equipe ou turnos mudaram: essa parte do rascunho perde o sentido */
    if (ids !== g.ids || !Object.keys(g.delta).length) delete cobRasc.g[k];
  });
  if (!Object.keys(cobRasc.g).length) return (cobRasc = null);
  return cobRasc;
}
/* clique em + ou − numa célula da cobertura por hora (modo ajuste) */
function cobRascClique(dKey, ini, fim, post, dl, troca) {
  const w = week(),
    wi = state.selectedWeek,
    D = DAYS.find((d) => d[0] === dKey);
  if (w.travada) return toast('Semana ' + (wi + 1) + ' está travada 🔒: nada foi alterado nela. Para mudar, clique no cadeado da semana e destrave.');
  if (!D || D[0] === 'domingo') return toast('Erro: o domingo se ajusta pela lista de quem trabalha no domingo, não por aqui.');
  if (closedDay(D[0], wi)) return toast('Erro: a loja está fechada nesse dia.');
  if (diaFeriado(D[0], wi)) return toast('Erro: ' + D[0] + ' é feriado com a loja fechada. Escolha outro dia.');
  if (diasDoPonto(wi).includes(D[0])) return toast('Erro: ' + D[0] + ' já aconteceu (veio do ponto): as folgas desse dia não mudam.');
  const mem = cobMembros(post, ini, fim),
    rot = cobRot({ post, ini, fim });
  if (!mem.length) {
    if (troca) return troca();
    return toast('Erro: nenhuma colaboradora' + (post ? ' de ' + POST_NAMES[post] : '') + ' tem turno que cubra ' + ini + '–' + fim + '.');
  }
  const r = cobRascAtivo() || (cobRasc = { chave: cobChave(), g: {} }),
    k = (post || '') + '|' + ini + '|' + fim,
    g = r.g[k] || { post, ini, fim, ids: mem.map((e) => e.id).join(), delta: {} },
    agora = (g.delta[D[0]] || 0) + mem.filter((e) => worksOn(e, D[0], wi)).length,
    podem = mem.filter((e) => !ausente(e, D[0], wi)).length;
  if (dl > 0 && agora + 1 > podem) {
    /* sem folga nesse dia para trazer: tenta trocar o turno de quem foi marcada em "Quem pode trocar de turno" (aplica na hora) */
    if (troca && !(g.delta[D[0]] > 0)) return troca();
    return toast('Erro: todas (' + rot + ') já trabalham em ' + D[0] + ': não há folga nesse dia para trazer para cá.');
  }
  if (dl < 0 && agora - 1 < 0) return toast('Erro: ninguém (' + rot + ') trabalha em ' + D[0] + ' para tirar.');
  g.delta[D[0]] = (g.delta[D[0]] || 0) + dl;
  if (!g.delta[D[0]]) delete g.delta[D[0]];
  r.g[k] = g;
  if (!Object.keys(g.delta).length) delete r.g[k];
  if (!Object.keys(r.g).length) cobRasc = null;
  render();
}
/* monta as folgas do rascunho em cima da escala (de verdade). Com fn: roda fn com a escala já mudada e depois desfaz.
   Sem fn e sem erros: a escala fica mudada (é o Aplicar). Devolve os erros e quem muda. */
function cobRascSimula(fn) {
  const r = cobRascAtivo(),
    w = week(),
    wi = state.selectedWeek,
    guarda = w.employees.map((e) => e.offDays.slice()),
    erros = [];
  if (!r) return { erros, mud: [] };
  const desfaz = () => w.employees.forEach((e, i) => (e.offDays = guarda[i]));
  try {
    Object.values(r.g).forEach((g) => {
      const mem = cobMembros(g.post, g.ini, g.fim),
        x = { mem, rot: cobRot(g) },
        soma = Object.values(g.delta).reduce((t, n) => t + n, 0);
      if (soma < 0) return erros.push(x.rot + ': você tirou ' + -soma + ' pessoa' + (soma === -1 ? '' : 's') + ' e falta escolher o dia que ganha (use + nesse dia). A folga só muda de dia.');
      if (soma > 0) return erros.push(x.rot + ': você colocou ' + soma + ' pessoa' + (soma === 1 ? '' : 's') + ' e falta escolher o dia que perde (use − nesse dia). A folga só muda de dia.');
      const v = {};
      diasUteis(wi).forEach((d) => (v[d[0]] = folgaReal(mem, d[0], wi) - (g.delta[d[0]] || 0)));
      const e1 = errosGrupo(x, v, true);
      if (e1.length) return erros.push(...e1);
      const P = planoGrupo(x, v, wi);
      if (typeof P === 'string') return erros.push(P.replace(/^Erro: /, ''));
      gravaPlano(P, wi);
    });
    const mud = [];
    w.employees.forEach((e, i) => {
      const a = guarda[i].filter((d) => !e.offDays.includes(d)),
        b = e.offDays.filter((d) => !guarda[i].includes(d));
      if (a.length || b.length) mud.push({ e, de: a, para: b });
    });
    if (fn && !erros.length) fn();
    if (fn || erros.length) desfaz();
    return { erros, mud };
  } catch (err) {
    desfaz();
    throw err;
  }
}
function cobRascAplicar() {
  const r = cobRascAtivo();
  if (!r) return toast('Nada para aplicar.', true);
  if (week().travada) return toast('Semana ' + (state.selectedWeek + 1) + ' está travada 🔒: nada foi alterado nela. Para mudar, clique no cadeado da semana e destrave.');
  const prev = cobRascSimula(() => {});
  if (prev.erros.length) return toast('Erro: corrija antes de aplicar — ' + prev.erros[0]);
  const sec = sector(),
    wi = state.selectedWeek,
    antes = errosAtuais(),
    snap = clone(sec.weeks),
    undo = state.undo && state.undo[state.selectedSector];
  snapDesfazer();
  const res = cobRascSimula();
  if (hasPdv()) assignPdvs(week(), wi, true);
  const novos = [...errosAtuais()].filter((t) => !antes.has(t));
  if (res.erros.length || novos.length) {
    sec.weeks = snap;
    if (undo) state.undo[state.selectedSector] = undo;
    else delete state.undo[state.selectedSector];
    render();
    return toast('Erro: a mudança quebraria uma regra e não foi aplicada. ' + (res.erros[0] || novos[0]));
  }
  cobRasc = null;
  render();
  atualizaDesfazer();
  const txt = res.mud.map((m) => m.e.name + ' (folga ' + (m.de.join(', ') || '—') + ' → ' + (m.para.join(', ') || '—') + ')').join('; ');
  toast('Cobertura aplicada na Semana ' + (wi + 1) + (txt ? ': ' + txt : '') + '. Se não gostou, use Desfazer.', true);
}
document.addEventListener('click', (ev) => {
  const t = ev.target.closest && ev.target.closest('#cobAplicar,#cobDescartar');
  if (!t) return;
  if (t.id === 'cobAplicar') cobRascAplicar();
  else {
    cobRasc = null;
    render();
    toast('Alterações descartadas.', true);
  }
});
const DIA_CURTO = (dk) => (DAYS.find((d) => d[0] === dk) || [dk, dk])[1].replace('.', '');
function cobRascPainel(sim) {
  const r = cobRascAtivo();
  if (!r) return '<p class="rasc-bar">Use <b>+</b> e <b>−</b> nas células para tirar a pessoa de um dia e colocar em outro (ex.: − na segunda e + na sexta). Nada muda até você clicar em <b>Aplicar</b>.</p>';
  const err = sim.erros,
    pend = Object.values(r.g)
      .map((g) => cobRot(g) + ': ' + DAYS.filter((d) => g.delta[d[0]]).map((d) => (g.delta[d[0]] > 0 ? '+' : '−') + Math.abs(g.delta[d[0]]) + ' ' + DIA_CURTO(d[0])).join(', '))
      .join(' · '),
    mud = sim.mud.map((m) => '<li>' + escape(m.e.name) + ': folga de <b>' + (m.de.join(', ') || '—') + '</b> passa para <b>' + (m.para.join(', ') || '—') + '</b></li>').join('');
  return `<div class="rasc-bar cob-rasc ${err.length ? 'tem-erro' : 'ok'}"><div class="rasc-msgs"><p><b>Rascunho:</b> ${escape(pend)}</p>${err.length ? `<ul class="rasc-erros">${err.map((x) => '<li>' + escape(x) + '</li>').join('')}</ul>` : `<p>O quadro já mostra como vai ficar (contorno azul = muda). Clique em Aplicar para gravar:</p><ul class="rasc-avisos cob-mud">${mud}</ul>`}</div><div class="rasc-acoes"><button type="button" class="button outline" id="cobDescartar">Descartar</button><button type="button" class="button" id="cobAplicar" ${err.length ? 'disabled title="Corrija os erros em vermelho primeiro"' : ''}>Aplicar alterações</button></div></div>`;
}
function renderOffAnalysis() {
  const el = document.getElementById('offAnalysis');
  if (!el) return;
  const w = week(),
    wi = state.selectedWeek,
    emps = w.employees.filter((e) => !foraSemana(e, wi)),
    N = emps.length;
  const works = (e, d) => worksOn(e, d[0], wi),
    closed = (d) => closedDay(d[0], wi);
  const cls = (n) => (n <= 1 ? 'crit' : n === 2 ? 'warn' : 'ok');
  /* a célula mostra a QUANTIDADE DE FOLGAS do grupo naquele dia (e quantas trabalham); a cor segue quem trabalha */
  const R = modoAjuste ? rascAtivo() : null,
    pontoDias = diasDoPonto(wi);
  /* folgas do grupo no dia: do rascunho (se houver) ou da escala */
  const offDe = (mem, d, g) => {
    if (R && d[0] !== 'domingo') {
      const ks = g && R.g[g] ? [g] : Object.keys(R.g).filter((k) => R.g[k].ids.some((id) => mem.some((e) => e.id === id)));
      if (ks.length && ks.every((k) => R.g[k].ids.every((id) => mem.some((e) => e.id === id)))) return ks.reduce((t, k) => t + (R.g[k].v[d[0]] || 0), 0);
    }
    return mem.length - mem.filter((e) => works(e, d)).length;
  };
  const cell = (mem, d, attrs, g) => {
    if (closed(d)) return '<td class="oa-closed">Fechado</td>';
    if (!mem.length) return '<td class="oa-closed">—</td>';
    const real = mem.length - mem.filter((e) => works(e, d)).length,
      off = offDe(mem, d, g),
      trab = mem.length - off,
      mudou = R && off !== real;
    return `<td class="oa-${trab <= 0 && R ? 'crit' : cls(trab)}${mudou ? ' oa-draft' : ''}"><b>${off}</b><small>${trab} trabalhando${mudou ? ' · era ' + real : ''}</small>${modoAjuste && attrs && d[0] !== 'domingo' ? (pontoDias.includes(d[0]) ? '<small class="oa-ponto">já aconteceu (ponto)</small>' : ctlBtns(attrs, true)) : ''}</td>`;
  };
  const dayHead = '<th></th>' + DAYS.map((d) => `<th>${d[1]}<small>${short(date(d[0]))}</small></th>`).join('');
  const total = DAYS.map((d) => (closed(d) ? null : N - offDe(emps, d)));
  const offN = DAYS.map((d, i) => (total[i] === null ? null : N - total[i]));
  const movRow = `<tr><th class="oa-row">Movimento esperado<small>editável em Gerar</small></th>${DAYS.map((d) => `<td class="oa-mov oa-mov-${movement()[d[0]]}">${movLabel(d[0])}</td>`).join('')}</tr>`;
  const totalRow = `<tr class="oa-total"><th class="oa-row">Total<small>${N} colab.</small></th>${DAYS.map((d, i) => (closed(d) ? '<td class="oa-closed">Fechado</td>' : `<td class="oa-${total[i] < Math.ceil(N * 0.5) ? 'warn' : 'ok'}"><b>${total[i]}</b><small>${offN[i]} de folga</small></td>`)).join('')}</tr>`;
  // por posto
  const posts = hasPosts()
    ? postKeys()
        .map((k) => ({ k, mem: emps.filter((e) => e.station === k) }))
        .filter((p) => p.mem.length)
    : [];
  const grpAttrs = (g, d) => `data-oa="dia" data-g="${g}" data-day="${d[0]}"`;
  const linhaTurno = (mem, s, i, rotulo, g) =>
    `<tr><th class="oa-row"><i class="shift-pill" style="background:${s.color}"></i>${rotulo}<small>${s.name} · ${s.start}–${s.end} · ${mem.length} colab.</small></th>${DAYS.map((d) => cell(mem, d, grpAttrs(g, d), g)).join('')}</tr>`;
  const unified = posts.length
    ? posts
        .map((q) => {
          /* turnos por posto: o quadro do posto só lista os turnos dele */
          const rows = w.shifts.map((s, i) => (s.posto && s.posto !== q.k ? '' : linhaTurno(q.mem.filter((e) => e.shift === i), s, i, escape(POST_NAMES[q.k]), 'pt:' + q.k + ':' + i))).join('');
          const tot = `<tr class="oa-subtotal"><th class="oa-row">${escape(POST_NAMES[q.k])} · todos os turnos<small>${q.mem.length} colab.</small></th>${DAYS.map((d) => cell(q.mem, d, modoAjuste ? null : grpAttrs('p:' + q.k, d))).join('')}</tr>`;
          return `<tr class="oa-grp"><th colspan="8">${escape(POST_NAMES[q.k])}</th></tr>` + rows + tot;
        })
        .join('')
    : w.shifts.map((s, i) => linhaTurno(emps.filter((e) => e.shift === i), s, i, escape(s.name), 't:' + i)).join('');
  // quem folga
  const whoRows = DAYS.map((d, i) => {
    if (closed(d)) return `<tr><th class="oa-row">${d[1]} ${short(date(d[0]))}</th><td>Fechado (feriado)</td></tr>`;
    const off = emps.filter((e) => !works(e, d));
    return `<tr><th class="oa-row">${d[1]} ${short(date(d[0]))}<small>${off.length} de folga</small></th><td>${off.length ? off.map((e) => escape(e.name) + (hasPosts() ? ' <small>(' + escape(POST_NAMES[e.station] || '') + ')</small>' : '')).join(', ') : '—'}</td></tr>`;
  }).join('');
  // observações
  const obs = [],
    weekdays = DAYS.map((d, i) => ({ d, i })).filter((x) => x.d[0] !== 'domingo' && total[x.i] !== null);
  if (weekdays.length) {
    const mn = weekdays.reduce((a, b) => (total[b.i] < total[a.i] ? b : a)),
      mx = weekdays.reduce((a, b) => (total[b.i] > total[a.i] ? b : a));
    obs.push(
      `Dia com menos gente: <b>${mn.d[0]}</b> (${total[mn.i]} trabalhando, ${offN[mn.i]} de folga). Dia com mais gente: <b>${mx.d[0]}</b> (${total[mx.i]}).`,
    );
    if (total[mx.i] - total[mn.i] > 2)
      obs.push(
        `As folgas estão desiguais: <b>${mn.d[0]}</b> tem ${total[mx.i] - total[mn.i]} pessoas a menos que <b>${mx.d[0]}</b>. Mover uma folga de ${mn.d[0]} para ${mx.d[0]} equilibra a semana.`,
      );
    const lowShare = weekdays.filter((x) => offN[x.i] > N / 3);
    if (lowShare.length)
      obs.push(
        `Mais de um terço da equipe folga em: ${lowShare.map((x) => x.d[0] + ' (' + offN[x.i] + ')').join(', ')}.`,
      );
  }
  const SAB = DAYS.find((d) => d[0] === 'sábado'),
    sat = emps.filter((e) => !works(e, SAB));
  if (!closed(SAB)) obs.push(`Folgas no sábado: <b>${sat.length}</b> de ${N}${evitaSabado() ? ' (o ideal é evitar o sábado)' : ''}.`);
  const si = DAYS.findIndex((d) => d[0] === "domingo");
  if (total[si] !== null) {
    const mn = sundayMin() || 0;
    obs.push(
      `Domingo: <b>${total[si]}</b> colaboradora(s) trabalhando` +
        (mn ? ` (mínimo sugerido ${mn})` : '') +
        `.${total[si] < mn ? ' <b>Abaixo do mínimo.</b>' : ''}`,
    );
  }
  posts.forEach((p) => {
    if (podeVazio(p.k)) return; /* posto liberado para ficar sem ninguém (aba Regras) */
    if (p.mem.length === 1)
      obs.push(`<b>${POST_NAMES[p.k]}</b> tem só 1 colaboradora: na folga dela o posto fica sem ninguém.`);
    else {
      const low = DAYS.filter(
        (d) => !closed(d) && d[0] !== 'domingo' && p.mem.filter((e) => works(e, d)).length <= 1,
      ).map((d) => d[0]);
      if (low.length) obs.push(`<b>${POST_NAMES[p.k]}</b> fica com 1 ou nenhuma pessoa em: ${low.join(', ')}.`);
    }
  });
  w.shifts.forEach((s, i) => {
    const mem = emps.filter((e) => e.shift === i),
      low = DAYS.filter(
        (d) => !closed(d) && d[0] !== 'domingo' && mem.length && mem.filter((e) => works(e, d)).length <= 1,
      ).map((d) => d[0]);
    if (low.length) obs.push(`${s.posto ? escape(POST_NAMES[s.posto] || s.posto) + ' · ' : ''}${escape(s.name)} fica com 1 ou nenhuma pessoa em: ${low.join(', ')}.`);
  });
  const perPerson = emps.filter((e) => !ausSemana(e, wi) && effOff(e, wi).length !== 2).length;
  if (perPerson) obs.push(`${perPerson} colaboradora(s) sem a quantidade de folgas do modelo ${w.model}.`);
  // conferência: cada colaboradora tem 2 folgas por semana no 5x2 (o domingo não trabalhado conta como folga)
  const per = emps.map((e) => ({
    e,
    n: DAYS.filter((d) => !closed(d) && !works(e, d)).length,
    hol: DAYS.filter((d) => closed(d)).length,
  }));
  const sumOff = per.reduce((t, x) => t + x.n, 0),
    expected = 2;
  const holN = DAYS.filter((d) => closed(d)).length;
  {
    const bad = per.filter((x) => x.n !== expected);
    obs.push(
      `Conferência: ${N} colaboradoras × 2 folgas = <b>${2 * N}</b>; a soma das folgas da semana é <b>${sumOff}</b>.` +
        (sumOff === 2 * N && !bad.length ? ' Está certo (o domingo não trabalhado conta como uma das 2 folgas).' : '') +
        (bad.length ? ' Fora do padrão: ' + bad.map((x) => escape(x.e.name) + ' (' + x.n + ')').join(', ') + '.' : '') +
        (holN ? ' Feriado com loja fechada não entra nessa conta.' : ''),
    );
  }
  if (!obs.length) obs.push('Sem pontos de atenção nesta semana.');
  el.innerHTML = `<div class="section-heading"><div><p class="eyebrow">ANÁLISE DE FOLGAS · SEMANA ${wi + 1}</p><h2>Quantidade de folgas por turno e posto</h2><p>Cada linha é um posto em um turno e mostra quantas colaboradoras estão de <b>folga</b> em cada dia (embaixo, quantas trabalham). Verde: 3 ou mais trabalhando; amarelo: 2; vermelho: 0 ou 1.</p></div><div class="op-head-actions"><button type="button" class="button ${modoAjuste ? 'secondary' : 'outline'} adj-toggle" data-ajuste>${modoAjuste ? 'Ajuste ligado: use + e − nas células' : 'Ajustar escala por aqui'}</button><button type="button" class="button outline" data-imprime="folgas" title="Imprime quem está de folga em cada dia da semana aberta (só este setor)">🖨 Imprimir folgas</button><button class="button outline" id="toggleOff" type="button" aria-expanded="true">Recolher configuração ▴</button></div></div>
  ${modoAjuste ? '<p class="oa-dica">Modo ajuste: em "Folgas por dia, posto e turno" o <b>+</b> e o <b>−</b> mudam livremente quantas pessoas folgam em cada dia (ex.: 2 na segunda no 1º turno e 4 no 2º). Nada muda na escala até você clicar em <b>Aplicar</b>; enquanto isso, os erros aparecem em vermelho logo acima da tabela. Em "Pessoas por posto e turno" o + e − continuam aplicando na hora e refazem o rodízio das 4 semanas.</p>' : ''}
  <div class="oa-obs"><h3>Pontos de atenção</h3><ul>${obs.map((o) => '<li>' + o + '</li>').join('')}</ul></div>
  <h3 class="oa-title">Folgas por dia, posto e turno</h3>${modoAjuste ? rascPainel() : ''}<div class="table-wrap"><table class="oa-table oa-unif"><thead><tr>${dayHead}</tr></thead><tbody>${movRow}${unified}${totalRow}</tbody></table></div>
  ${posts.length && w.shifts.some((s) => s.posto) ? pessoasPorPostoTurno(w, posts) : ''}${posts.length && !w.shifts.some((s) => s.posto) ? `<h3 class="oa-title">Pessoas por posto e turno</h3><div class="table-wrap"><table class="oa-table oa-turnos"><thead><tr><th></th>${w.shifts.map((s) => `<th>${escape(s.name)}<small>${horarioTurno(s)}</small></th>`).join('')}<th>Total</th></tr></thead><tbody>${posts.map((q) => `<tr><th class="oa-row">${POST_NAMES[q.k]}<small>${q.mem.length} colab.</small></th>${w.shifts.map((s, i) => { const n = q.mem.filter((e) => e.shift === i).length; const rg = postShiftsCustom(q.k); return `<td class="oa-${n ? 'ok' : 'warn'}"><b>${n}</b>${rg ? `<small>regra do rodízio: ${Math.floor(+rg[i]) || 0}</small>` : ''}${q.k === 'caixa' && hasPdv() ? `<small>máx. ${activePdvs(w).length} (PDVs)</small>` : ''}${modoAjuste ? ctlBtns(`data-oa="turno" data-post="${q.k}" data-turno="${i}"`) : ''}</td>`; }).join('')}<td><b>${q.mem.length}</b></td></tr>`).join('')}</tbody></table></div>` : ''}
  <h3 class="oa-title">Quem está de folga em cada dia</h3><div class="table-wrap"><table class="oa-table oa-who"><tbody>${whoRows}</tbody></table></div>`;
}
/* turnos por posto: tabela "Pessoas por posto e turno" com uma linha por posto e só os turnos dele */
function pessoasPorPostoTurno(w, posts) {
  return `<h3 class="oa-title">Pessoas por posto e turno</h3><div class="table-wrap"><table class="oa-table oa-turnos"><tbody>${posts
    .map((q) => {
      const g = w.shifts.map((s, i) => ({ s, i })).filter((x) => x.s.posto === q.k);
      return `<tr><th class="oa-row">${POST_NAMES[q.k]}<small>${q.mem.length} colab.</small></th>${g
        .map(({ s, i }) => {
          const n = q.mem.filter((e) => e.shift === i).length;
          return `<td class="oa-${n ? 'ok' : 'warn'}"><small>${escape(s.name)} · ${horarioTurno(s)}</small><b>${n}</b></td>`;
        })
        .join('')}</tr>`;
    })
    .join('')}</tbody></table></div>`;
}
function loadInfo() {
  const row = (m) => `<li class="current"><strong>${m}</strong>: ${hm(workDuration(m))} por dia · ${hm(workDuration(m) * 5)} por semana</li>`;
  return `<div class="load-info"><strong>Carga horária obrigatória (limite semanal hoje: ${weeklyLimit()}h)</strong><ul>${row('5x2')}</ul><p class="helper">${autoSaida(week()) ? 'A saída é calculada (entrada + carga' + (autoAlmoco(week()) ? ' + 2h de almoço' : '') + ') para nunca ficar abaixo da carga. ' : ''}Hora extra: no máximo 1h30 por dia, em qualquer modelo.</p></div>`;
}
function sundayConflict(e) {
  const ws = sector().weeks,
    i = state.selectedWeek;
  for (const k of [i - 1, i + 1]) {
    const o = ws[k] && ws[k].employees[e.id - 1];
    if (o && o.sundayWork) return k;
  }
  return -1;
}

/* ===== ajustes feitos direto na Análise de folgas e na Cobertura por hora ===== */
const errosAtuais = () => new Set(compliance().filter((x) => x.level === 'erro').map((x) => x.text));
function tentaVarias(opcoes, okMsg, semOpcaoMsg) {
  const antes = errosAtuais(),
    sec = sector(),
    snap = JSON.stringify(sec.weeks),
    ps = JSON.stringify(sec.postShifts || null),
    plano = null;
  let ultimo = '';
  const volta = () => {
    sec.weeks = JSON.parse(snap);
    const o = JSON.parse(ps);
    if (o) sec.postShifts = o;
    else delete sec.postShifts;
  };
  for (const op of opcoes.slice(0, 40)) {
    const r = op();
    if (r && r.erro) {
      ultimo = r.erro;
      volta();
      continue;
    }
    const novos = [...errosAtuais()].filter((t) => !antes.has(t));
    if (!novos.length) {
      render();
      toast(typeof okMsg === 'function' ? okMsg(r) : okMsg, true);
      return true;
    }
    ultimo = novos[0];
    volta();
  }
  render();
  toast('Erro: ' + (opcoes.length ? 'a mudança quebraria uma regra e não foi aplicada. ' + ultimo : semOpcaoMsg));
  return false;
}
/* mexe nas folgas da semana aberta: delta=+1 → mais uma pessoa do grupo trabalhando nesse dia; −1 → uma a menos */
function moveFolga(G, rotulo, dKey, delta, senao) {
  const w = week(),
    wi = state.selectedWeek,
    D = DAYS.find((d) => d[0] === dKey),
    dias = DAYS.filter((d) => d[0] !== 'domingo' && !diaFeriado(d[0], wi)),
    trab = (e, d) => worksOn(e, d[0], wi),
    cov = (d) => G.filter((e) => trab(e, d)).length,
    livre = (e, d) =>
      !noSameOff().includes(e.station) || !w.employees.some((o) => o !== e && noSameOff().includes(o.station) && !trab(o, d));
  if (!D || D[0] === 'domingo') return toast('Erro: o domingo se ajusta pela lista de quem trabalha no domingo, não por aqui.');
  if (closedDay(D[0], wi)) return toast('Erro: a loja está fechada nesse dia.');
  if (diaFeriado(D[0], wi)) return toast('Erro: ' + D[0] + ' é feriado com a loja fechada. Escolha outro dia.');
  const pares = [];
  if (delta > 0) {
    G.filter((e) => !trab(e, D) && e.offDays.includes(D[0]) && !travada(e, D[0])).forEach((e) =>
      dias.filter((y) => y !== D && trab(e, y) && cov(y) > 1 && livre(e, y)).forEach((y) => pares.push({ e, y, score: cov(y) - (evitaDia(e.station, y[0]) ? 100 : 0) })),
    );
    pares.sort((a, b) => b.score - a.score);
  } else {
    G.filter((e) => trab(e, D) && livre(e, D)).forEach((e) =>
      e.offDays.filter((x) => x !== D[0] && !travada(e, x)).forEach((x) => pares.push({ e, y: DAYS.find((d) => d[0] === x), score: cov(DAYS.find((d) => d[0] === x)) })),
    );
    pares.sort((a, b) => a.score - b.score);
    const so = G.filter((e) => trab(e, D)).length;
    if (so <= 1 && G.length > 1 && cov(D) <= 1) return toast('Erro: ' + rotulo + ' ficaria sem ninguém em ' + D[0] + '.');
  }
  /* build 258: sem folga para trazer, tenta trocar o turno de quem foi marcada em "Quem pode trocar de turno" */
  if (!pares.length && senao) return senao();
  if (!pares.length && delta > 0 && !G.some((e) => !trab(e, D)))
    return toast('Erro: todas (' + rotulo + ') já trabalham em ' + D[0] + ': não há folga nesse dia para trazer para cá.');
  if (!pares.length)
    return toast(
      delta > 0
        ? 'Erro: ninguém de folga em ' + D[0] + ' (' + rotulo + ') pode trocar de dia sem deixar o outro dia vazio ou repetir folga no mesmo posto.'
        : 'Erro: ninguém trabalhando em ' + D[0] + ' (' + rotulo + ') tem uma folga para trocar de dia.',
    );
  /* depois de desfazer uma tentativa, os objetos da semana são recriados: por isso cada tentativa busca a colaboradora de novo pelo número */
  const ops = pares.map((par) => () => {
    const idx = w.employees.indexOf(par.e),
      w2 = week(),
      e = w2.employees[idx];
    e.offDays = delta > 0 ? e.offDays.filter((x) => x !== D[0]).concat(par.y[0]) : e.offDays.filter((x) => x !== par.y[0]).concat(D[0]);
    e.offDays.sort((a, b) => DAYS.findIndex((d) => d[0] === a) - DAYS.findIndex((d) => d[0] === b));
    if (hasPdv()) assignPdvs(w2, wi, true);
    return { e, y: par.y };
  });
  tentaVarias(
    ops,
    (r) =>
      delta > 0
        ? 'Mais 1 em ' + D[0] + ' (' + rotulo + '): a folga de ' + r.e.name + ' passou de ' + D[0] + ' para ' + r.y[0] + '.'
        : 'Menos 1 em ' + D[0] + ' (' + rotulo + '): ' + r.e.name + ' folga em ' + D[0] + ' e passa a trabalhar em ' + r.y[0] + '.',
    'não encontrei troca possível.',
  );
}
