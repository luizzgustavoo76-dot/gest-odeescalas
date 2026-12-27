/* build 292: link da escala para a equipe — página só de leitura (escala.html?t=...) que o encarregado manda no grupo.
   O que vai para o link é um resumo pronto das 4 semanas (quem trabalha em cada dia, horários, folgas), refeito a cada
   alteração salva. Atestado e falta aparecem só como "ausente" (não expõe o motivo). */
(function () {
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const hhmm = (m) => (m == null || isNaN(m) ? '' : String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  const limpa = (t) => String(t || '').replace(/<[^>]*>/g, '').trim();
  function como(k, fn) {
    const o = state.selectedSector;
    state.selectedSector = k;
    try {
      return fn();
    } finally {
      state.selectedSector = o;
    }
  }

  /* build 337: dois primeiros nomes; se outra pessoa do setor tem os mesmos dois, vai o nome com mais partes até ficar diferente
     (senão, no link, uma via a escala da outra) */
  function nomesCurtos(nomes) {
    const m = new Map(),
      partes = (n) => String(n || '').split(' ');
    nomes.forEach((n) => {
      let q = 2;
      const corta = (x) => partes(x).slice(0, q).join(' ');
      while (q < partes(n).length && nomes.some((o) => o !== n && corta(o) === corta(n))) q++;
      m.set(n, corta(n));
    });
    return m;
  }
  /* as 4 semanas que estão em sector() agora */
  function semanasDoLink() {
      const sem = [],
        curto = nomesCurtos([...new Set(sector().weeks.flatMap((w) => w.employees.map((e) => e.name)))]),
        nome2 = (n) => curto.get(n) || n;
      for (let wi = 0; wi < 4; wi++) {
        const dias = DAYS.map(([key]) => {
          const p = pessoasDoDia(wi, key);
          if (p.ferAberto) comEscalaDoFeriado(p, wi, key);
          return {
            key,
            iso: iso(date(key, wi)),
            fechado: p.fechado || null,
            feriado: p.ferAberto || null,
            trab: p.trab.map((t) => {
              const al = Array.isArray(t.alm) ? t.alm : t.alm != null ? [t.alm, t.alm + 120] : null;
              return { n: nome2(t.e.name), g: t.grupo || '', i: hhmm(t.ini), f: hhmm(t.fim), a: al && !isNaN(al[0]) ? hhmm(al[0]) + '–' + hhmm(al[1]) : '', p: limpa(t.posto) };
            }),
            folga: p.folga.map((x) => nome2(x.e.name)),
            aus: p.aus.map((x) => {
              const a = ausente(x.e, key, wi) || {};
              return { n: nome2(x.e.name), t: a.tipo === 'ferias' ? 'Férias' : 'Ausente' };
            }),
          };
        });
        sem.push({ n: wi + 1, dias, travada: !!(sector().weeks[wi] || {}).travada });
      }
      return sem;
  }
  /* feriado com escala própria: quem trabalha vem dela (o link mostrava só um traço nesse dia) */
  function comEscalaDoFeriado(p, wi, key) {
    const ef = escFeriado(iso(date(key, wi)));
    if (!ef || !ef.ok) return;
    sector().weeks[wi].employees.forEach((e, i) => {
      if (!e || !e.name || ausente(e, key, wi)) return;
      const t = (ef.turnos || [])[ef.pessoas[e.name]];
      if (t) p.trab.push({ e, i, grupo: t.nome || 'Feriado', ini: mins(t.ini), fim: mins(t.fim), alm: t.alm ? [mins(t.alm), mins(t.alm) + ALM_FER] : null, posto: hasPosts() ? POST_NAMES[e.station] || '' : '' });
      else p.folga.push({ e, i });
    });
  }
  /* o ciclo de hoje, quando está guardado e a tela mostra outro (ex.: já montando janeiro): entra no link também,
     senão a equipe deixava de ver a escala da semana em que está */
  function semanasDeHoje() {
    const hj = iso(new Date()),
      dentro = (ini) => ini <= hj && hj < addDias(ini, 28);
    if (dentro(state.baseMonday)) return [];
    const c = (sector().ciclos || []).find((x) => dentro(x.inicio));
    if (!c) return [];
    const sec = sector(),
      weeks = sec.weeks,
      base = state.baseMonday;
    try {
      sec.weeks = JSON.parse(JSON.stringify(c.semanas));
      state.baseMonday = c.inicio;
      return semanasDoLink();
    } finally {
      sec.weeks = weeks;
      state.baseMonday = base;
    }
  }

  window.snapshotPublico = function (k) {
    return como(k, () => {
      const sem = [...semanasDoLink(), ...semanasDeHoje()].sort((a, b) => (a.dias[0].iso < b.dias[0].iso ? -1 : 1));
      return { v: 1, setor: SECTORS[k], cidade: typeof cidadeNome === 'function' ? cidadeNome() : '', gerado: new Date().toISOString(), semanas: sem };
    });
  };

  const urlDe = (t) => location.origin + location.pathname.replace(/[^/]*$/, '') + 'escala.html?t=' + t;

  window.abreLinkEscala = function () {
    const k = state.selectedSector;
    if (!SECTORS[k] || !window.linksEscala) return toast('Escolha um setor primeiro.', true);
    const ov = document.createElement('div');
    ov.className = 'ask-overlay';
    document.body.appendChild(ov);
    const fecha = () => ov.remove();
    const desenha = () => {
      const t = window.linksEscala.get(k),
        u = t ? urlDe(t) : '';
      ov.innerHTML = `<div class="ask-box link-box" role="dialog" aria-modal="true"><p><b>📱 Link da escala · ${esc(SECTORS[k])}</b><br><small>Uma página só de leitura com as 4 semanas: cada pessoa escolhe o nome e vê os dias de trabalho, horários e folgas. Atualiza sozinha quando você salva. Atestado e falta aparecem só como "ausente".</small></p>${
        t
          ? `<input class="link-url" id="lkUrl" readonly value="${esc(u)}"><div class="link-bts"><button type="button" class="button" id="lkCopia">Copiar link</button><a class="button outline" id="lkZap" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent('Escala ' + SECTORS[k] + ': ' + u)}">Mandar no WhatsApp</a><a class="button outline" target="_blank" rel="noopener" href="${esc(u)}">Abrir</a></div><p class="link-obs"><small>Quem tiver o link consegue ver a escala. Se o link vazar ou alguém sair da equipe, use "Trocar link": o antigo para de funcionar.</small></p><div class="ask-actions"><button type="button" class="button outline" id="lkTroca">Trocar link</button><button type="button" class="button outline" id="lkApaga">Desligar link</button><button type="button" class="button" id="lkFecha">Fechar</button></div>`
          : `<div class="ask-actions"><button type="button" class="button outline" id="lkFecha">Cancelar</button><button type="button" class="button" id="lkCria">Criar link</button></div>`
      }</div>`;
      const q = (s) => ov.querySelector(s);
      q('#lkFecha').onclick = fecha;
      if (q('#lkCria'))
        q('#lkCria').onclick = async () => {
          try {
            await window.linksEscala.cria(k);
            desenha();
          } catch (e) {
            toast('Não consegui criar o link: ' + (e.message || e));
          }
        };
      if (q('#lkCopia'))
        q('#lkCopia').onclick = () => {
          const ok = () => toast('Link copiado. Cole no grupo da equipe.', true);
          window.__ultimaCopia = u;
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(u).then(ok, () => (q('#lkUrl').select(), document.execCommand('copy'), ok()));
          else (q('#lkUrl').select(), document.execCommand('copy'), ok());
        };
      if (q('#lkApaga'))
        q('#lkApaga').onclick = async () => {
          if (!(await askConfirm('Desligar o link de ' + SECTORS[k] + '? Quem tem o link não vai conseguir mais abrir a escala.'))) return;
          try {
            await window.linksEscala.apaga(k);
            desenha();
          } catch (e) {
            toast('Não consegui desligar: ' + (e.message || e));
          }
        };
      if (q('#lkTroca'))
        q('#lkTroca').onclick = async () => {
          if (!(await askConfirm('Trocar o link de ' + SECTORS[k] + '? O link antigo para de funcionar e você precisa mandar o novo para a equipe.'))) return;
          try {
            await window.linksEscala.apaga(k);
            await window.linksEscala.cria(k);
            desenha();
          } catch (e) {
            toast('Não consegui trocar: ' + (e.message || e));
          }
        };
    };
    desenha();
    ov.addEventListener('click', (e) => e.target === ov && fecha());
  };
})();
