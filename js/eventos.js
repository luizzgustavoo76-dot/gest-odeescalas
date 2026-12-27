/* eventos.js — cliques e mudanças nos campos da tela
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* build 337: mudar o horário de funcionamento leva os turnos junto em várias semanas, então pergunta antes */
async function perguntaHorario(oque, antes, novo, verbo, daAbertaEmDiante) {
  const ok = await confirmaAntes(
    oque + ' em ' + SECTORS[state.selectedSector] + ': mudar de ' + antes + ' para ' + novo + '?\n\nO turno que ' + verbo + ' nesse horário muda junto ' + (daAbertaEmDiante ? 'da semana aberta em diante' : 'nas 4 semanas') + '. Os outros setores não mudam.',
    () => 'sim',
  );
  if (ok === 'sim') snapDesfazer();
  else render(); /* cancelou: o campo volta a mostrar o horário que vale */
  return ok === 'sim';
}
/* build 351: na semana travada, o botão que só mexeria nela avisa na hora, em vez de perguntar e dizer "Pronto" sem mudar nada */
const SO_TRAVADA = [
  ['[data-sun-rem],#addSunBtn', 'mudar o domingo', 'aberta'],
  ['[data-suggest-off]', 'sugerir folgas', 'aberta'],
  ['[data-ajuste]', 'ajustar a escala por aqui', 'aberta'],
  ['#addEmpBtn', 'adicionar colaboradora', 'daqui'],
  ['[data-complete],[data-replicate][data-alvo="prox"],[data-replicate="all"]', 'copiar para as próximas semanas', 'proximas'],
  ['[data-replicate]', 'copiar para as outras semanas', 'outras'],
  ['[data-suggest-off-all]', 'recalcular as folgas', 'todas'],
  ['[data-suggest-sundays]', 'sugerir os domingos', 'todas'],
];
document.addEventListener(
  'click',
  (ev) => {
    const r = ev.target.closest && SO_TRAVADA.find(([sel]) => ev.target.closest(sel));
    if (!r) return;
    const aberta = state.selectedWeek,
      alvo = sector()
        .weeks.map((w, i) => ({ w, i }))
        .filter(({ i }) => ({ aberta: i === aberta, daqui: i >= aberta, proximas: i > aberta, outras: i !== aberta, todas: true })[r[2]]);
    if (!alvo.length || !alvo.every(({ w }) => w.travada)) return;
    /* desligar o ajuste que já estava ligado continua valendo */
    if (r[0] === '[data-ajuste]' && modoAjuste) return;
    ev.stopImmediatePropagation();
    ev.preventDefault();
    alertaTravada(alvo.map(({ i }) => i + 1), r[1]);
  },
  true,
);
document.addEventListener('change', async (event) => {
  const t = event.target,
    w = week();
  if (t.id === 'cadTravaChk') {
    if (t.checked) w.cadTravado = { em: new Date().toISOString() };
    else delete w.cadTravado;
    render();
    toast(t.checked ? '🔒 Cadastro da Semana ' + (state.selectedWeek + 1) + ' travado: nomes, quantidade, turno, folgas, domingo, posto e restrição não mudam.' : 'Cadastro da Semana ' + (state.selectedWeek + 1) + ' destravado.', true);
    return;
  }
  /* cadastro travado: nada muda na ficha das colaboradoras nem no nome/posto da tabela desta semana */
  if (cadTravado(w) && t.closest && (t.closest('.operator-card') || (t.closest('#scheduleTable') && ['name', 'station', 'restricted'].includes(t.dataset.field)) || t.id === 'activeEmployees')) {
    avisaCadTravado();
    render();
    return;
  }
  /* semana travada (cadeado): não aceita edição da escala */
  if (w.travada && t.closest && t.closest('#scheduleTable,.operator-card,#shiftsEditor,#sundaySchedule') && t.dataset.field !== 'name') {
    toast('Semana ' + (state.selectedWeek + 1) + ' está travada 🔒. Para mudar, clique em "Semana travada · destravar".');
    render();
    return;
  }
  /* semana já realizada (conforme o ponto): só altera com confirmação */
  if (w.realizada && semanaReal() && !w.realizadaLiberada && t.closest && t.closest('#scheduleTable,.operator-card,#shiftsEditor') && (t.dataset.employee !== undefined || t.dataset.shift !== undefined || t.dataset.sunday !== undefined || t.dataset.sunToggle !== undefined) && t.dataset.field !== 'name') {
    if (!(await askConfirm('Esta semana já aconteceu (conforme o ponto do relógio). Alterar mesmo assim? O que foi realizado deixa de valer nesta semana.'))) {
      render();
      return;
    }
    w.realizadaLiberada = true;
  }
  if (t.dataset.sunToggle !== undefined) {
    /* chip do domingo: marcada = folga; desmarcar = trabalha (respeita as regras de domingo e recalcula as folgas) */
    const i = +t.dataset.sunToggle;
    if (t.checked) removeSundayWorker(i);
    else addSundayWorker(i);
    render();
    return;
  }
  if (t.id === 'sectorSelect') {
    state.selectedSector = t.value;
    render();
    return;
  }
  if (t.id === 'weekClose' || t.id === 'sundayClose') {
    /* fechamento é de cada setor: grava só neste setor e leva junto os turnos que fechavam, só neste setor */
    const campo = t.id === 'weekClose' ? 'sem' : 'dom',
      atual = fechaSetor(),
      antes = atual[campo];
    const novo = t.value;
    if (!novo || novo === antes) return;
    const oque = campo === 'sem' ? 'Fechamento de segunda a sábado' : 'Fechamento do domingo';
    if (!(await perguntaHorario(oque, antes, novo, 'fechava', false))) return;
    sector().fechamento = { ...fechaSetor(), [campo]: novo };
    const r = acompanhaFechamento(t.id, antes, novo, state.selectedSector);
    render();
    toast(
      oque + ' em ' + SECTORS[state.selectedSector] + ': ' + novo + '.' +
        (r.turnos.length ? ' ' + r.turnos.join(', ') + ' passa' + (r.turnos.length > 1 ? 'm' : '') + ' a terminar no novo horário em ' + r.semanas + ' semana(s). Semanas travadas 🔒 e já realizadas pelo ponto não mudam.' : '') +
        ' Os outros setores não mudam.',
      true,
    );
    return;
  }
  if (t.id === 'pdvInicio') {
    /* build 351: o número vale para todas as semanas, então com semana travada pergunta antes */
    const fechadas = sector().weeks.map((x, i) => (x.travada ? i + 1 : 0)).filter(Boolean);
    if (fechadas.length && Math.floor(+t.value) !== pdvInicio() && !(await askConfirm('Mudar o número do 1º PDV?\n\nO número dos PDVs muda em todas as semanas, também nas travadas (' + fechadas.join(', ') + '). Se a escala já foi impressa, ela fica diferente do papel.'))) return render();
    state.settings.pdvInicio = Math.max(1, Math.min(999, Math.floor(+t.value) || 1));
    render();
    toast('PDVs numerados a partir do ' + pdvInicio() + ' (PDV 1 = ' + pdvN(1) + ', PDV 2 = ' + pdvN(2) + '…).', true);
    return;
  }
  if (t.id === 'extraHolidays') {
    state.settings.extraText = t.value;
    render();
    return;
  }
  if (t.dataset.post !== undefined) {
    setPostCfg(t.dataset.post, t.dataset.per, t.value);
    render();
    return;
  }
  if (t.dataset.pshift !== undefined) {
    setPostShift(t.dataset.ppost, +t.dataset.pshift, t.value);
    setTimeout(render, 0);
    return;
  }
  if (t.id === 'postEarly') {
    if (t.value) state.settings.earlyBefore = t.value;
    render();
    return;
  }
  if (t.id === 'abSem' || t.id === 'abDom') {
    const campo = t.id === 'abSem' ? 'sem' : 'dom',
      ab = aberturaSetor(),
      antes = ab[campo];
    const novo = t.value;
    if (!novo || novo === antes) return;
    const oque = 'Abertura ' + (campo === 'sem' ? 'de segunda a sábado' : 'do domingo');
    if (!(await perguntaHorario(oque, antes, novo, 'abria', true))) return;
    aberturaSetor()[campo] = novo;
    const n = acompanhaAbertura(campo, antes, novo);
    render();
    toast(
      oque + ' em ' + SECTORS[state.selectedSector] + ': ' + novo + '.' +
        (n ? ' ' + (campo === 'sem' ? 'O turno que abria às ' : 'O domingo que começava às ') + antes + ' passou para ' + novo + ' em ' + n + ' semana(s), da semana aberta em diante. Semanas travadas 🔒 e do ponto não mudam.' : ''),
      true,
    );
    return;
  }
  if (t.id === 'prefFolgasSep' || t.id === 'prefAutoCorrigir' || t.id === 'prefDomIguais') {
    const r = regraDoSetor(),
      campo = { prefFolgasSep: 'folgasSeparadas', prefAutoCorrigir: 'autoCorrigir', prefDomIguais: 'domingosIguais' }[t.id];
    r[campo] = t.checked;
    render();
    toast(
      {
        folgasSeparadas: t.checked ? 'Folgas não seguidas ligado em ' + SECTORS[state.selectedSector] + ': vale no próximo Gerar, Sugerir folgas ou Corrigir.' : 'Folgas não seguidas desligado em ' + SECTORS[state.selectedSector] + '.',
        autoCorrigir: t.checked ? 'O Gerar volta a corrigir sozinho em ' + SECTORS[state.selectedSector] + '.' : 'Em ' + SECTORS[state.selectedSector] + ' o Gerar agora só avisa: corrija na caixinha de erros.',
        domingosIguais: t.checked ? 'Domingos divididos por igual ligado em ' + SECTORS[state.selectedSector] + ': vale no próximo Gerar e no ciclo novo.' : 'Domingos divididos por igual desligado em ' + SECTORS[state.selectedSector] + '.',
      }[campo],
      true,
    );
    return;
  }
  if (t.id === 'domVarios') {
    week().domVarios = t.checked;
    render();
    toast(
      t.checked
        ? 'Domingo com vários turnos ligado só na Semana ' + (state.selectedWeek + 1) + '. No cartão Domingo use "Dividir este domingo em turnos". Para as outras semanas: botões "Turnos e domingo" embaixo dos turnos.'
        : 'Domingo com vários turnos desligado só na Semana ' + (state.selectedWeek + 1) + ': esse domingo volta ao horário único. Os turnos montados ficam guardados e voltam se ligar de novo.',
      true,
    );
    return;
  }
  if (t.id === 'usaPdv') {
    state.settings.semPdv = !t.checked;
    if (t.checked) sector().weeks.forEach((w, wi) => !(w.realizada || w.travada) && assignPdvs(w, wi));
    render();
    toast(t.checked ? 'PDVs de volta na escala.' : 'PDV desligado: não aparece mais na escala, na impressão, no domingo nem no WhatsApp.', true);
    return;
  }
  if (t.id === 'rodizioPeriodo') {
    sector().rodizio = t.value;
    render();
    toast((t.value === 'nenhum' ? 'Sem rodízio: cada pessoa fica sempre no mesmo turno.' : 'Rodízio ' + t.value + '.') + ' Use "Gerar" para refazer as 4 semanas com esse modelo.', true);
    return;
  }
  if (t.id === 'genShifts') {
    state.gen.shifts = t.value;
    render();
    return;
  }
  if (t.id === 'genPdv') {
    state.gen.pdv = t.checked;
    return;
  }
  if (t.id === 'genPosts') {
    state.gen.posts = t.checked;
    return;
  }
  if (t.id === 'weekStart') {
    if (!podeAlterarData()) {
      t.value = monday(state.baseMonday);
      toast('Só o administrador pode alterar a data de início do ciclo.');
      return;
    }
    /* build 337: data apagada ou pela metade não vale (a data do ciclo virava "NaN") */
    if (!/^20\d\d-\d\d-\d\d$/.test(t.value)) {
      t.value = monday(state.baseMonday);
      toast('Escolha uma data válida. A data do ciclo continua a mesma.');
      return;
    }
    if (monday(t.value) !== state.baseMonday) state.undo = {};
    if (window.afdRealizado) window.afdRealizado.troca(monday(t.value));
    else state.baseMonday = monday(t.value);
    render();
    return;
  }
  if (t.id === 'activeEmployees') {
    setActive(t.value);
    return;
  }
  if (t.id === 'pdvCount') {
    setPdv(t.value);
    return;
  }
  if (t.id === 'shiftCount') {
    setShiftCount(t.value);
    return;
  }
  if (t.id === 'rotationEnabled') {
    w.rotation.enabled = t.checked;
    w.rotation.message = t.checked
      ? 'Rodízio ativado. Configure as quantidades e aplique quando desejar.'
      : 'Rodízio desativado; a escala permanece manual.';
    render();
    return;
  }
  if (t.dataset.rotationCount !== undefined) {
    w.rotation.counts[+t.dataset.rotationCount] = Math.max(0, +t.value || 0);
    w.rotation.message = '';
    render();
    return;
  }
  if (t.dataset.mov !== undefined) {
    const s = sector();
    s.movement = { ...movement(), [t.dataset.mov]: t.value };
    render();
    return;
  }
  if (t.dataset.sunday !== undefined) {
    const sd = w.sunday,
      f = t.dataset.sunday;
    if (f === 'mode') {
      sd.mode = t.value;
      if (t.value === 'meio') {
        sd.start = '07:40';
        sd.end = '12:00';
      } else {
        sd.start = '07:00';
        sd.lunchStart = '11:00';
        sd.end = plus('07:00', workDuration(w.model, state.selectedWeek) + 120);
      }
    } else if (t.value) {
      if (f === 'start' && sd.mode === 'dia') {
        const delta = mins(t.value) - mins(sd.start);
        sd.end = time((mins(sd.end) + delta + 1440) % 1440);
      }
      sd[f] = t.value;
    }
    if (sd.mode === 'dia') {
      const st = mins(sd.start),
        ls = mins(sd.lunchStart),
        c = Math.min(st + 360, Math.max(st + 60, ls));
      if (c !== ls) {
        toast('Almoço do domingo ajustado para ' + time(c) + ': não pode haver mais de 6h seguidas sem intervalo.');
        sd.lunchStart = time(c);
      }
    }
    render();
    return;
  }
  if (t.dataset.porposto) {
    const on = t.checked;
    setPorPosto(on);
    render();
    toast(
      on
        ? 'Turnos por posto ligados em ' + SECTORS[state.selectedSector] + ': cada posto começou com uma cópia dos turnos atuais (ninguém mudou de horário). Ajuste em "Editar turnos deste posto". Os turnos gerais ficaram guardados.'
        : 'Turnos por posto desligados: voltaram os turnos gerais que estavam guardados. Os turnos de cada posto também ficaram guardados para quando ligar de novo.',
      true,
    );
    return;
  }
  if (t.dataset.autoflag) {
    const k = t.dataset.autoflag;
    snapDesfazer();
    sector().weeks.forEach((x, j) => {
      x[k] = t.checked;
      if (t.checked && k === 'autoSaida') x.shifts.forEach((sh) => sync(sh, x.model, j, x));
      if (t.checked && k === 'autoAlmoco') autoLunch(x, j, 0);
    });
    render();
    toast((k === 'autoAlmoco' ? 'Almoço' : 'Saída') + (t.checked ? ' automático ligado.' : ' automático desligado: edite à mão.'), true);
    return;
  }
  if (t.dataset.shift !== undefined && t.dataset.field === 'end') {
    const s = w.shifts[+t.dataset.shift];
    if (!t.value || mins(t.value) > closeMin() + TOL_FECH) {
      toast('Saída depois de ' + plus(fechaSem(), TOL_FECH) + ' (fechamento + tolerância de ' + TOL_FECH + ' min) não é permitida.');
    } else s.end = t.value;
    render();
    return;
  }
  if (t.dataset.shift !== undefined) {
    const s = w.shifts[+t.dataset.shift],
      f = t.dataset.field,
      dur = workDuration(w.model),
      wi = state.selectedWeek,
      oldStart = s.start;
    if (!t.value) {
      render();
      return;
    }
    /* entrada tarde demais: a jornada passaria do fechamento e a pessoa ficaria devendo horas */
    if (f === 'start' && mins(t.value) > maxStartTol(w.model, wi)) {
      toast(
        'Entrada das ' + t.value + ' não é permitida: com a jornada do ' + w.model + ' (' + hm(dur) + ' + 2h de almoço) o ' + s.name + ' terminaria às ' + plus(t.value, dur + 120) + ', depois do fechamento (' + fechaSem() + '), e a colaboradora ficaria devendo horas. Entrada máxima: ' + time(maxStartTol(w.model, wi)) + ' (já com a tolerância de ' + TOL_FECH + ' min após o fechamento).',
      );
      render();
      return;
    }
    const gap0 = gapOf(w),
      snap = clone({ shifts: w.shifts, employees: w.employees });
    s[f] = t.value;
    let ls = mins(s.lunchStart);
    if (f === 'start') ls += mins(s.start) - mins(oldStart);
    const [lo, hi] = lunchWin(mins(s.start), w.model, wi),
      c = Math.min(hi, Math.max(lo, ls));
    if (c !== ls && f === 'lunchStart')
      toast(
        'Almoço ajustado para ' +
          time(c) +
          ': não pode haver mais de 6h seguidas sem intervalo e a jornada deve cumprir a carga de ' +
          hm(dur) +
          '.',
      );
    s.lunchStart = time(c);
    const endAntes = s.end;
    sync(s, w.model, wi, w);
    if (!autoSaida(w) && f === 'start') s.end = plus(endAntes, mins(s.start) - mins(oldStart));
    /* build 220: não força mais o almoço do 2º turno para depois da volta do 1º; o alerta amarelo abaixo avisa se a loja ficar sem ninguém */
    s.lunchEnd = plus(s.lunchStart, 120);
    /* os turnos seguintes acompanham o almoço deste (1h de diferença; com 2 turnos, quando o 1º volta) */
    sortShifts(w);
    autoLunch(w, wi, w.shifts.indexOf(s));
    const gap = gapOf(w);
    /* build 220: não bloqueia mais — só alerta (amarelo) que a loja fica sem ninguém nesse intervalo */
    if (gap) w.almocoLivre = true;
    else delete w.almocoLivre;
    if (gap && !gap0)
      toast(
        'Atenção: das ' + time(gap[0]) + ' às ' + time(gap[1]) + (gap.posto ? ' o posto ' + (POST_NAMES[gap.posto] || gap.posto) : '') + ' fica sem nenhuma colaboradora trabalhando (todos os turnos em almoço ou sem cobertura). O horário foi gravado; se não for isso, ajuste o almoço de outro turno.',
        'aviso',
      );
    render();
    return;
  }
  if (t.dataset.off !== undefined) {
    const e = w.employees[+t.dataset.employee],
      day = t.dataset.off,
      need = offLimit(e);
    if (t.checked && !e.offDays.includes(day)) {
      if (diaFeriado(day)) {
        t.checked = false;
        toast('Erro: ' + day + ' é feriado com a loja fechada (' + holiday(date(day)).name + '). Folga em feriado fechado não conta como folga da semana: marque ' + (need === 1 ? 'a folga' : 'as ' + need + ' folgas') + ' em outros dias.');
        return;
      }
      if (e.offDays.filter((d) => !diaFeriado(d)).length >= need) {
        t.checked = false;
        toast(
          'Limite de ' +
            need +
            ' folga' +
            (need === 1 ? '' : 's') +
            ' nesta semana (' +
            w.model +
            '). Desmarque outro dia antes.',
        );
        return;
      }
      if (noSameOff().includes(e.station)) {
        const grp = w.employees.filter((x) => noSameOff().includes(x.station)),
          other = grp.find((x) => x !== e && x.offDays.includes(day));
        if (other && grp.length <= 3) {
          t.checked = false;
          toast(
            'Não é permitido: ' +
              other.name +
              ' (' +
              POST_NAMES[other.station] +
              ') já folga ' +
              day +
              '. ' +
              noSameOff().map((k) => POST_NAMES[k]).join(' e ') +
              ' não podem folgar no mesmo dia.',
          );
          return;
        }
      }
      e.offDays = [...e.offDays, day];
    }
    if (!t.checked) e.offDays = e.offDays.filter((x) => x !== day);
    render();
    return;
  }
  if (t.dataset.employee !== undefined) {
    const e = w.employees[+t.dataset.employee],
      f = t.dataset.field;
    if (f === 'name') {
      const antigo = e.name,
        novo = formataNome(t.value) || 'Colaboradora ' + e.id;
      trocaNome(state.selectedSector, +t.dataset.employee, antigo, novo);
      render();
      return;
    }
    if (f === 'restricted') {
      roster()[+t.dataset.employee].restricted = t.checked;
      render();
      return;
    }
    if (f === 'folgaFixa') {
      const rr = roster()[+t.dataset.employee],
        dias = e.offDays.filter((d) => !closedDay(d, state.selectedWeek));
      if (t.checked && !dias.length) {
        t.checked = false;
        toast('Erro: marque primeiro os dias de folga de ' + e.name + '; depois ative "Folga fixa" para travá-los em todas as semanas.');
        return;
      }
      let comDom = false;
      if (t.checked && !e.sundayWork) {
        const esc = await askEscolha(
          formataNome(e.name) + ' está de folga no domingo nesta semana.\n\nO domingo também fica fixo como folga? (aí ela não trabalha em nenhum domingo e o gerador não coloca no domingo)',
          [['nao', 'Não: só ' + dias.join(', ') + ' (domingo continua revezando)'], ['sim', 'Sim: domingo também (não trabalha aos domingos)']],
        );
        if (esc === null) {
          t.checked = false;
          return;
        }
        comDom = esc === 'sim';
      }
      if (t.checked) rr.folgaFixa = comDom ? ['domingo', ...dias] : dias.slice();
      else delete rr.folgaFixa;
      let tirados = 0;
      if (comDom)
        sector().weeks.forEach((w, k) => {
          const x = w.employees[+t.dataset.employee];
          if (x && x.sundayWork && !(w.realizada && semanaReal(k))) {
            x.sundayWork = false;
            tirados++;
          }
        });
      render();
      toast(
        t.checked
          ? 'Folga de ' + e.name + ' fixada (' + (comDom ? 'domingo, ' : '') + dias.join(', ') + ') em todas as semanas. O gerador não mexe nela; para trocar, desmarque "Folga fixa".' +
              (tirados ? ' Saiu de ' + tirados + ' domingo(s) em que estava escalada: confira se o domingo ficou com o mínimo do posto.' : '')
          : 'Folga de ' + e.name + ' liberada: o gerador pode trocar os dias se for preciso.',
        true,
      );
      return;
    }
    if (f === 'fixo') {
      const rr = roster()[+t.dataset.employee];
      if (t.checked) rr.fixo = e.shift;
      else delete rr.fixo;
      render();
      toast(
        t.checked
          ? e.name + ' ficou fixa no ' + (e.shift + 1) + 'º turno em todas as semanas. Para trocar, desmarque “Turno fixo”.'
          : e.name + ' voltou ao rodízio de turnos.',
        true,
      );
      return;
    }
    /* turno: a linha fica no lugar (aviso "Reordenar agora"); posto: a linha já vai para a faixa do novo posto */
    if (f === 'shift' && t.classList.contains('tbl-sel')) congelaOrdem();
    else if (f === 'station' && t.classList.contains('tbl-sel')) soltaOrdem();
    if (f === 'shift') e.shift = +t.value;
    else if (f === 'station') {
      if (POST_NAMES[t.value]) {
        e.station = t.value;
        roster()[+t.dataset.employee].station = t.value;
      }
    } else if (f === 'pdv') e.pdv = +t.value;
    else if (f === 'sundayWork' && t.value === 'true' && sundayConflict(e) >= 0) {
      const k = sundayConflict(e);
      toast(
        'Não é permitido: ' +
          e.name +
          ' já trabalha no domingo da semana ' +
          (k + 1) +
          ' (' +
          short(date('domingo', k)) +
          '). Ninguém pode trabalhar dois domingos seguidos.',
      );
      render();
      return;
    } else e[f] = f === 'sundayWork' ? t.value === 'true' : t.value;
    if (f === 'sundayWork') e.offDays = e.offDays.slice(0, offLimit(e));
    render();
  }
});
document.addEventListener('click', (event) => {
  const wb = event.target.closest('[data-week]'),
    sb = event.target.closest('[data-sort]'),
    ppb = event.target.closest('[data-pp-edit],[data-pp-add],[data-pp-del],[data-pp-rep],[data-pp-close]'),
    dsb = event.target.closest('[data-dom-sort]'),
    jump = event.target.closest('[data-jump]'),
    tab = event.target.closest('.tab'),
    apply = event.target.closest('#applyRotation'),
    copy = event.target.closest('[data-replicate]'),
    suggest = event.target.closest('[data-suggest-off]'),
    sun = event.target.closest('[data-suggest-sundays]'),
    allOff = event.target.closest('[data-suggest-off-all]'),
    comp = event.target.closest('[data-complete]'),
    posts = event.target.closest('#applyPosts'),
    postsSem = event.target.closest('#applyPostsSemana'),
    clearPosts = event.target.closest('#clearPosts'),
    gen = event.target.closest('#genRun'),
    und = event.target.closest('#genUndo');
  if (wb) {
    state.selectedWeek = +wb.dataset.week;
    render();
    return;
  }
  if (sb) {
    setSort(sb.dataset.sort);
    return;
  }
  if (ppb) {
    const d = ppb.dataset;
    if (d.ppEdit) abrePpModal(d.ppEdit);
    else if (d.ppAdd) ppAddTurno(d.ppAdd);
    else if (d.ppDel !== undefined) ppDelTurno(+d.ppDel);
    else if (d.ppRep) ppReplica(d.ppRep);
    else fechaPpModal();
    return;
  }
  if (dsb) {
    setDomSort(dsb.dataset.domSort);
    return;
  }
  if (jump) {
    abreFicha(jump.dataset.jump);
    return;
  }
  if (tab) {
    activateTab(tab.dataset.tab);
    return;
  }
  if (apply) {
    confirmaAntes('Aplicar o rodízio de turnos nas 4 semanas?\n\nOs turnos de todas mudam conforme o rodízio.', applyRotation);
    return;
  }
  if (copy) {
    const tipo = copy.dataset.replicate,
      alvo = copy.dataset.alvo || 'todas',
      faz = () => replicate(tipo, alvo);
    /* "Copiar tudo" já faz a própria pergunta; na última semana não há "próximas" e replicate só avisa */
    if (tipo === 'all' || (alvo === 'prox' && state.selectedWeek >= sector().weeks.length - 1)) faz();
    else
      confirmaAntes(
        'Levar ' + ({ shifts: 'os turnos e o domingo', postos: 'as regras dos postos', cfgEquipe: 'a quantidade de colaboradoras' + (hasPdv() ? ' e de PDVs' : ''), rodizioPostos: 'os números do rodízio' }[tipo] || 'os dados') + ' da Semana ' + (state.selectedWeek + 1) + ' para ' + (alvo === 'prox' ? 'as próximas semanas' : 'as outras semanas') + '?\n\nO que está nelas nessa parte será substituído.',
        faz,
      );
    return;
  }
  if (suggest) confirmaAntes('Sugerir folgas nesta semana?\n\nAs folgas de todas desta semana são recalculadas (o que você marcou à mão pode mudar).', suggestOffDays);
  if (sun) confirmaAntes('Sugerir os domingos?\n\nQuem trabalha no domingo e as folgas podem mudar nas semanas abertas.', suggestSundays);
  if (allOff) confirmaAntes('Recalcular as folgas das 4 semanas?\n\nAs folgas e os domingos de todas são refeitos (o que você marcou à mão pode mudar).', suggestOffAll);
  if (comp) completarSemanas();
  /* build 265: "Em todas as semanas" e "Nesta e nas próximas" levam os números da semana aberta junto */
  const levaPlano = (desde) => {
    const sec = sector(),
      wi = state.selectedWeek,
      base = sec.weeks[wi],
      plano = Object.fromEntries(postKeys().map((k) => [k, (base.postShifts && base.postShifts[k]) || (sec.postShifts && sec.postShifts[k]) || null]).filter(([, v]) => v));
    sec.weeks.forEach((x, i) => {
      if (i < desde || i === wi || x.travada || x.realizada) return;
      if (Object.keys(plano).length) x.postShifts = clone(plano);
      else delete x.postShifts;
    });
  };
  if (posts)
    confirmaAntes('Aplicar o rodízio dos postos em todas as semanas?\n\nOs turnos das colaboradoras são refeitos com os números da Semana ' + (state.selectedWeek + 1) + '.', () => {
      snapDesfazer();
      levaPlano(0);
      applyPostPlan(false);
    });
  const aplicaProximas = () => {
    const sec = sector(),
      wi = state.selectedWeek;
    snapDesfazer();
    levaPlano(wi);
    const antes = clone(sec.weeks);
    const ok = applyPostPlan(true);
    if (ok === false) {
      sec.weeks = antes;
      render();
      return;
    }
    const novas = sec.weeks;
    sec.weeks = antes.map((x, i) => (i >= wi ? novas[i] : x));
    if (hasPdv()) sec.weeks.forEach((x, i) => i >= wi && !x.travada && !x.realizada && assignPdvs(x, i, true));
    render();
    toast('Rodízio da Semana ' + (wi + 1) + ' aplicado nela e nas próximas. As semanas antes dela não mudaram.', true);
  };
  if (event.target.closest('#applyPostsProx'))
    confirmaAntes('Aplicar o rodízio dos postos na Semana ' + (state.selectedWeek + 1) + ' e nas próximas?\n\nOs turnos das colaboradoras são refeitos nessas semanas.', aplicaProximas);
  /* build 256: rodízio só na semana aberta — calcula o rodízio normal e guarda o resultado só nesta semana; as outras não mudam */
  const aplicaSoSemana = () => {
    const sec = sector(),
      wi = state.selectedWeek,
      w = sec.weeks[wi];
    snapDesfazer();
    const antes = clone(sec.weeks);
    const ok = applyPostPlan(true);
    if (ok === false) {
      sec.weeks = antes;
      render();
      return;
    }
    const nova = sec.weeks[wi];
    sec.weeks = antes;
    sec.weeks[wi] = nova;
    render();
    toast('Rodízio aplicado só na Semana ' + (wi + 1) + '. As outras semanas não mudaram.', true);
  };
  if (postsSem) {
    if (week().travada || week().realizada) toast('Semana travada: o rodízio não muda nada nela.');
    else confirmaAntes('Aplicar o rodízio dos postos só na Semana ' + (state.selectedWeek + 1) + '?\n\nOs turnos das colaboradoras desta semana são refeitos.', aplicaSoSemana);
  }
  if (clearPosts)
    confirmaAntes('Limpar os números do rodízio dos postos?\n\nEles voltam ao automático. Os turnos já montados não mudam até você aplicar de novo.', () => {
      const sec = sector();
      snapDesfazer();
      delete sec.postShifts;
      delete sec.posts;
      sec.weeks.forEach((x) => !x.travada && delete x.postShifts);
      render();
      toast('Rodízio dos postos voltou ao automático.', true);
    });
  if (gen) generateAll();
  if (und || event.target.closest('#undoTopBtn')) undoGenerate();
});
document.getElementById('decreaseActive').addEventListener('click', () => setActive(week().activeCount - 1));
document.getElementById('increaseActive').addEventListener('click', () => setActive(week().activeCount + 1));
document.getElementById('decreasePdv').addEventListener('click', () => setPdv(week().pdvCount - 1));
document.getElementById('increasePdv').addEventListener('click', () => setPdv(week().pdvCount + 1));
const pb = document.getElementById('printButton');
window.addEventListener('afterprint', () => delete document.body.dataset.printMode);
document.getElementById('resetAllButton').addEventListener('click', async () => {
  {
    const tv = sector().weeks.map((w, wi) => (w.travada ? wi + 1 : 0)).filter(Boolean);
    if (tv.length) return alertaTravada(tv, 'restaurar as 4 semanas');
    const cad = sector().weeks.findIndex((w) => cadTravado(w));
    if (cad >= 0) return avisaCadTravado(cad);
  }
  if (
    await await askConfirm(
      'Restaurar as 4 semanas de ' +
        SECTORS[state.selectedSector] +
        '? Toda a escala deste setor será apagada (os outros setores não mudam).',
    )
  ) {
    /* build 337: a equipe continua do mesmo tamanho (voltava sempre com 12 pessoas) */
    snapDesfazer();
    sector().weeks = sector().weeks.map((w) => ({ ...newWeek(), activeCount: w.employees.length }));
    state.selectedWeek = 0;
    state.notice = '';
    render();
    toast('As 4 semanas de ' + SECTORS[state.selectedSector] + ' foram restauradas.', true);
  }
});
document.getElementById('resetButton').addEventListener('click', async () => {
  if (week().travada) return alertaTravada([state.selectedWeek + 1], 'restaurar esta semana');
  if (cadTravado()) return avisaCadTravado();
  if (await await askConfirm('Restaurar somente a semana aberta? Esta ação não muda as outras semanas.')) {
    sector().weeks[state.selectedWeek] = { ...newWeek(), activeCount: week().employees.length };
    render();
    toast('A semana ' + (state.selectedWeek + 1) + ' foi restaurada.', true);
  }
});
