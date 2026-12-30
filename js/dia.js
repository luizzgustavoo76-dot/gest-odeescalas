/* dia.js — escala do dia (botões dos 7 dias e impressão do dia)
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* ===== build 242: escala do dia — 7 botões com os dias da semana; cada um abre quem trabalha naquele dia, por nome ===== */
function pessoasDoDia(wi, key) {
  const w = sector().weeks[wi],
    out = { trab: [], folga: [], aus: [], fechado: null, ferAberto: null };
  if (!w) return out;
  normalizeWeek(w);
  const d = date(key, wi),
    h = holiday(d);
  if (h && h.closed) out.fechado = h.name || 'Feriado';
  else if (feriadoAberto(d)) out.ferAberto = (h && h.name) || 'Feriado';
  w.employees.forEach((e, i) => {
    if (!e || !e.name) return;
    {
      const a = ausente(e, key, wi);
      if (a && (a.tipo === 'saiu' || a.tipo === 'entra')) return;
      if (a) return out.aus.push({ e, i });
    }
    if (out.fechado || out.ferAberto) return;
    if (!worksOn(e, key, wi)) return out.folga.push({ e, i, fixa: (e.folgaFixa || []).includes(key) });
    if (key === 'domingo') {
      const pl = sundayPlan(w, e);
      out.trab.push({ e, i, grupo: pl.nome || 'Domingo', ini: pl.st, alm: pl.brk, fim: pl.en, posto: hasPosts() ? (e.station === 'caixa' && hasPdv() && wi === state.selectedWeek ? sundayStationText(e) : POST_NAMES[e.station] || '') : '' });
    } else {
      const s = w.shifts[e.shift];
      if (!s) return;
      out.trab.push({ e, i, ord: e.shift, grupo: s.name, cor: s.color, ini: mins(s.start), alm: [mins(s.lunchStart), mins(s.lunchEnd)], fim: mins(s.end), posto: hasPosts() ? stationText(e) : '' });
    }
  });
  out.trab.sort((a, b) => (a.ord ?? 0) - (b.ord ?? 0) || a.ini - b.ini || a.fim - b.fim || a.e.name.localeCompare(b.e.name));
  if (key !== 'domingo' && hasPdv() && out.trab.length) pdvDoDia(w, out, key);
  return out;
}
/* build 251: PDV de cada operadora NO DIA. Quem está num PDV fora dos marcados para o turno, ou dividindo o PDV com alguém
   no mesmo horário, passa para um PDV marcado que está livre naquele dia (a dona está de folga/férias) — primeiro os do
   próprio turno, depois os do 1º turno em diante. Os outros dias e a escala da semana não mudam. */
function pdvDoDia(w, out, key) {
  const plan = planoPdv(w),
    act = activePdvs(w),
    cx = out.trab.filter((x) => x.e.station === 'caixa'),
    mao = (w.pdvDia && w.pdvDia[key]) || {};
  /* PDV trocado à mão só neste dia (janela "Escala do dia"): vale primeiro e não muda a escala da semana */
  cx.forEach((x) => {
    x.auto = +x.e.pdv;
    x.manual = mao[x.e.id] != null && act.includes(+mao[x.e.id]);
    x.pdv = x.manual ? +mao[x.e.id] : +x.e.pdv;
  });
  const junto = (a, b) => a.ini < b.fim && b.ini < a.fim,
    ocupado = (n, x) => cx.some((o) => o !== x && o.pdv === n && junto(o, x)),
    turnos = Object.keys(plan)
      .map(Number)
      .filter((k) => w.shifts[k] && (!w.shifts[k].posto || w.shifts[k].posto === 'caixa'))
      .sort((a, b) => mins(w.shifts[a].start) - mins(w.shifts[b].start) || a - b),
    folgados = [...out.folga, ...out.aus].map((y) => y.e).filter((e) => e.station === 'caixa');
  /* quem está fora dos PDVs do próprio turno muda primeiro (a dona do PDV fica nele).
     build 263: PDV marcado para OUTRO turno também conta como "fora" (ex.: 2º turno no PDV 1 do 1º turno), e no empate
     quem entra mais tarde é quem muda — antes a operadora do 1º turno, dona do PDV, era tirada dele e ia para um PDV extra (11). */
  const doOutro = (x) => {
      const m = plan[x.e.shift] || [];
      return !m.includes(x.pdv) && Object.keys(plan).some((k) => +k !== x.e.shift && (plan[k] || []).includes(x.pdv));
    },
    fora = (x) => {
      const m = plan[x.e.shift] || [];
      return (m.length && !m.includes(x.pdv)) || doOutro(x) ? 0 : 1;
    };
  cx.slice()
    .sort((a, b) => fora(a) - fora(b) || b.ini - a.ini)
    .forEach((x) => {
      const mine = plan[x.e.shift] || [];
      if (x.manual) return;
      if (!((mine.length && !mine.includes(x.pdv)) || ocupado(x.pdv, x))) return;
      const cand = [...mine, ...turnos.filter((k) => k !== x.e.shift).flatMap((k) => plan[k])].filter((n, i, a) => act.includes(n) && a.indexOf(n) === i);
      /* build 263: sem PDV marcado livre, abre um PDV livre (de preferência não marcado para ninguém) em vez de deixar duas no mesmo PDV ao mesmo tempo */
      const marcadosTodos = new Set(Object.values(plan).flat().map(Number)),
        n = cand.find((m) => !ocupado(m, x)) || (ocupado(x.pdv, x) ? act.find((m) => !ocupado(m, x) && !marcadosTodos.has(m)) || act.find((m) => !ocupado(m, x)) : 0);
      if (!n || n === x.pdv) return;
      const dona = folgados.find((e) => +e.pdv === n);
      x.troca = { de: x.pdv, dona: dona ? dona.name : '' };
      x.pdv = n;
    });
  cx.forEach((x) => {
    x.posto = 'Operadora Caixa · PDV ' + pdvN(x.pdv);
    if (x.troca) x.nota = 'hoje no PDV ' + pdvN(x.pdv) + (x.troca.dona ? ', no lugar de ' + x.troca.dona.split(' ')[0] : '') + ' (na semana: PDV ' + pdvN(x.troca.de) + ')';
    if (x.manual) {
      const junto2 = cx.find((o) => o !== x && o.pdv === x.pdv && junto(o, x));
      x.nota = 'trocado à mão só neste dia (na semana: PDV ' + pdvN(x.e.pdv) + ')' + (junto2 ? ' · ⚠ mesmo PDV de ' + junto2.e.name.split(' ')[0] + ' no mesmo horário' : '');
    }
  });
}
function renderDiasSemana() {
  const el = document.getElementById('diasSemana');
  if (!el) return;
  const wi = state.selectedWeek;
  if (!sector().weeks[wi]) return void (el.innerHTML = '');
  el.innerHTML =
    '<span class="ds-rot">Escala do dia:</span>' +
    DAYS.map((d) => {
      const p = pessoasDoDia(wi, d[0]),
        dt = date(d[0], wi),
        info = p.fechado ? 'fechado' : p.ferAberto ? 'feriado' : p.trab.length + ' 👤';
      return `<button type="button" class="ds-dia${p.fechado ? ' fechado' : ''}${d[0] === 'domingo' ? ' dom' : ''}" data-dia="${d[0]}" title="Ver quem trabalha ${d[0]}, ${short(dt).slice(0, 5)}"><b>${d[1].replace('.', '')}<span> ${String(dt.getDate()).padStart(2, '0')}</span></b><small>${info}</small></button>`;
    }).join('');
}
function abreDia(key) {
  const wi = state.selectedWeek,
    p = pessoasDoDia(wi, key),
    dt = date(key, wi),
    idx = DAYS.findIndex((d) => d[0] === key),
    nomeDia = key.charAt(0).toUpperCase() + key.slice(1),
    hm = (m) => (m == null ? '—' : time(m)),
    trav = window.soVer() || !!(sector().weeks[wi] && sector().weeks[wi].travada),
    pdvOpcoesDia = (x) => {
      const auto = x.manual ? x.auto : x.pdv;
      return `<option value="">Automático (PDV ${pdvN(auto)})</option>` + activePdvs(sector().weeks[wi]).map((n) => `<option value="${n}" ${x.manual && x.pdv === n ? 'selected' : ''}>PDV ${pdvN(n)}</option>`).join('');
    },
    nome = (x) => `<button type="button" class="ds-nome" data-emp="${escape(String(x.e.id))}">${escape(x.e.name)}</button>`;
  let corpo = '';
  if (p.fechado) corpo = `<p class="ds-aviso">Loja fechada: ${escape(p.fechado)}. Ninguém trabalha e o dia não conta como folga.</p>`;
  else if (p.ferAberto) corpo = `<p class="ds-aviso">${escape(p.ferAberto)} com horário especial: quem trabalha está na escala do feriado (botão "Escalar feriado").</p>`;
  else if (!p.trab.length) corpo = '<p class="ds-aviso">Ninguém escalado neste dia.</p>';
  else {
    const grupos = [];
    p.trab.forEach((x) => {
      let g = grupos.find((y) => y.nome === x.grupo);
      if (!g) grupos.push((g = { nome: x.grupo, cor: x.cor, l: [] }));
      g.l.push(x);
    });
    corpo = grupos
      .map(
        (g) =>
          `<h4 class="ds-grupo">${g.cor ? `<i class="shift-pill" style="background:${g.cor}"></i>` : ''}${escape(g.nome)} <small>${g.l.length} pessoa${g.l.length === 1 ? '' : 's'}</small></h4><table class="ds-tab${hasPosts() ? ' com-posto' : ''}"><thead><tr><th>Nome</th>${hasPosts() ? '<th>Posto</th>' : ''}<th>Entra</th><th>Almoço</th><th>Sai</th></tr></thead><tbody>${g.l
            .map((x) => `<tr><td>${nome(x)}</td>${hasPosts() ? `<td>${x.pdv != null && !trav ? `Operadora Caixa · <select class="ds-pdv" data-ds-pdv="${escape(String(x.e.id))}" aria-label="PDV de ${escape(x.e.name)} neste dia">${pdvOpcoesDia(x)}</select>` : escape(x.posto || '—')}${x.nota ? `<small class="ds-nota${x.manual ? ' mao' : ''}">${x.manual ? '✎' : '↺'} ${escape(x.nota)}</small>` : ''}</td>` : ''}<td>${hm(x.ini)}</td><td>${x.alm ? hm(x.alm[0]) + '–' + hm(x.alm[1]) : '—'}</td><td>${hm(x.fim)}</td></tr>`)
            .join('')}</tbody></table>`,
      )
      .join('');
  }
  const lista = (rot, l, cls) =>
    l.length ? `<p class="ds-outros ${cls}"><b>${rot} (${l.length}):</b> ${l.map((x) => escape(x.e.name) + (x.fixa ? ' 🔒' : '')).join(', ')}</p>` : '';
  const resumo = p.fechado ? '' : `${p.trab.length} trabalhando · ${p.folga.length} de folga${p.aus.length ? ' · ' + p.aus.length + ' de férias/atestado' : ''}`;
  let ov = document.getElementById('diaModal');
  if (!ov) {
    ov = document.createElement('div');
    ov.id = 'diaModal';
    ov.className = 'ask-overlay';
    document.body.appendChild(ov);
  }
  ov.dataset.dia = key;
  ov.innerHTML = `<div class="ask-box ds-box" role="dialog" aria-modal="true" aria-label="Escala do dia"><div class="ds-topo"><button type="button" class="ds-nav" data-ds-nav="-1" ${idx === 0 ? 'disabled' : ''} aria-label="Dia anterior">‹</button><div><h3>${nomeDia}, ${short(dt)}</h3><p class="ds-resumo">${escape(SECTORS[state.selectedSector] || '')} · Semana ${wi + 1}${resumo ? ' · ' + resumo : ''}</p></div><button type="button" class="ds-nav" data-ds-nav="1" ${idx === 6 ? 'disabled' : ''} aria-label="Próximo dia">›</button></div>${corpo}${lista('De folga', p.folga, 'folga')}${lista('Férias / atestado', p.aus, 'aus')}<div class="ask-actions"><button type="button" class="button outline" data-ds-print>🖨 Imprimir o dia</button><button type="button" class="button" data-ds-fecha>Fechar</button></div></div>`;
}
/* build 258: folha de um dia (usada no "Imprimir" da janela do dia e nas "folhas por dia" do Baixar para imprimir) */
const FOLHA_DIA_CSS = `
@page{size:A4;margin:12mm}*{box-sizing:border-box}body{font:12.5px/1.35 Arial,Helvetica,sans-serif;color:#111;margin:0}
.top{display:flex;align-items:center;gap:14px;border-bottom:3px solid #c8102e;padding-bottom:8px;margin-bottom:6px}.top img{height:46px}
.top h1{margin:0;font-size:20px;color:#173766}.top p{margin:2px 0 0;color:#555}
h3{display:flex;align-items:center;gap:6px;margin:14px 0 4px;font-size:14px;color:#173766}h3 i{width:10px;height:10px;border-radius:50%;display:inline-block}h3 small{font-weight:400;color:#666}
table{width:100%;border-collapse:collapse;page-break-inside:avoid}th{text-align:left;font-size:10px;text-transform:uppercase;color:#173766;font-weight:bold;border-bottom:2px solid #173766;padding:4px 6px}
td{border-bottom:1px solid #666;padding:6px;vertical-align:top;font-weight:bold}td small{color:#333;font-weight:bold}
/* build 340: as tabelas dos turnos ficam com as colunas na mesma linha; a do visto tem onde assinar */
.dia-t{table-layout:fixed}.dia-t .cn{width:26%}.dia-t .ch{width:10%}.dia-t .ca{width:14%}.dia-t .vis{width:14%}.dia-t td.vis{border-left:1px solid #bbb}
.outros{margin:12px 0 0}.aviso{padding:10px;background:#f3f4f6}.rod{margin-top:18px;font-size:10px;color:#777}
`;
/* build 262: cada folha cabe numa página só — encolhe (zoom) o que passar da altura da folha. Vai junto no HTML impresso. */
const ENCAIXA_JS = `<script>(function(){var px=function(mm){return mm*96/25.4};
function fit(){var l=document.querySelectorAll('.fit');for(var i=0;i<l.length;i++){var el=l[i],W=px(+el.getAttribute('data-w')),H=px(+el.getAttribute('data-h'))*0.97,z=1;
el.style.zoom=1;el.style.width=W+'px';for(var k=0;k<3;k++){var h=el.scrollHeight*z;if(h<=H&&z===1)break;z=Math.max(0.35,Math.min(1,z*H/h));el.style.zoom=z;el.style.width=(W/z)+'px';}
/* build 355: folha com sobra cresce até encher a página (no máximo data-max), para ler de longe na parede */
var M=+el.getAttribute('data-max')||1;if(z===1&&M>1){var a=1,b=M;for(var j=0;j<9;j++){var m=j?(a+b)/2:M;el.style.zoom=m;el.style.width=(W/m)+'px';if(el.scrollHeight*m<=H&&el.scrollWidth<=Math.ceil(W/m)){a=m;if(!j)break}else b=m}
z=a;el.style.zoom=z;el.style.width=(W/z)+'px';}
el.style.overflow='hidden';el.style.maxHeight=(H/z)+'px';}}
window.__encaixa=fit;fit();window.addEventListener('load',fit);window.addEventListener('beforeprint',fit);})();<\/script>`;
function folhaDiaHtml(key, logo) {
  const wi = state.selectedWeek,
    p = pessoasDoDia(wi, key),
    dt = date(key, wi),
    esc = (x) => String(x == null ? '' : x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]),
    hm = (m) => (m == null ? '—' : time(m)),
    nomeDia = key.charAt(0).toUpperCase() + key.slice(1),
    posts = hasPosts();
  let corpo = '';
  if (p.fechado) corpo = `<p class="aviso">Loja fechada: ${esc(p.fechado)}.</p>`;
  else if (p.ferAberto) corpo = `<p class="aviso">${esc(p.ferAberto)} com horário especial: veja a escala do feriado.</p>`;
  else {
    const grupos = [];
    p.trab.forEach((x) => {
      let g = grupos.find((y) => y.nome === x.grupo);
      if (!g) grupos.push((g = { nome: x.grupo, cor: x.cor, l: [] }));
      g.l.push(x);
    });
    corpo = grupos
      .map(
        (g) =>
          `<h3><i style="background:${g.cor || '#173766'}"></i>${esc(g.nome)} <small>${g.l.length} pessoa${g.l.length === 1 ? '' : 's'}</small></h3><table class="dia-t"><thead><tr><th${posts ? ' class="cn"' : ''}>Nome</th>${posts ? '<th>Posto</th>' : ''}<th class="ch">Entra</th><th class="ca">Almoço</th><th class="ch">Sai</th><th class="vis">Visto</th></tr></thead><tbody>${g.l
            .map((x) => `<tr><td><b>${esc(x.e.name)}</b></td>${posts ? `<td>${esc(x.posto || '—')}${x.nota ? `<br><small>↺ ${esc(x.nota)}</small>` : ''}</td>` : ''}<td>${hm(x.ini)}</td><td>${x.alm ? hm(x.alm[0]) + '–' + hm(x.alm[1]) : '—'}</td><td>${hm(x.fim)}</td><td class="vis"></td></tr>`)
            .join('')}</tbody></table>`,
      )
      .join('');
  }
  const lista = (rot, l) => (l.length ? `<p class="outros"><b>${rot} (${l.length}):</b> ${l.map((x) => esc(x.e.name)).join(', ')}</p>` : '');
  return `<div class="top">${logo ? `<img src="${logo}" alt="">` : ''}<div><h1>${comCidade('Escala do dia · ' + nomeDia + ', ' + short(dt))}</h1><p>${esc(SECTORS[state.selectedSector] || '')} · ${p.trab.length} trabalhando · ${p.folga.length} de folga${p.aus.length ? ' · ' + p.aus.length + ' de férias/atestado' : ''}</p></div></div>${corpo}${lista('De folga', p.folga)}${lista('Férias / atestado', p.aus)}<p class="rod">Impresso em ${new Date().toLocaleString('pt-BR')}</p>`;
}
async function logoWebData() {
  try {
    const b = await (await fetch('logo-web.png')).blob();
    return await new Promise((ok) => {
      const f = new FileReader();
      f.onload = () => ok(f.result);
      f.onerror = () => ok('');
      f.readAsDataURL(b);
    });
  } catch (_) {
    return '';
  }
}
/* build 251: imprimir o dia (mesmo conteúdo da janela, numa folha A4) */
async function imprimeDia(key) {
  const dt = date(key, state.selectedWeek),
    logo = await logoWebData(),
    html = `<!DOCTYPE html><html lang="pt-BR"><head><meta charset="utf-8"><title>Escala do dia ${short(dt)}</title><style>${FOLHA_DIA_CSS}</style></head><body><div class="fit" data-w="186" data-h="273">${folhaDiaHtml(key, logo)}</div>${ENCAIXA_JS}</body></html>`;
  const f = document.createElement('iframe');
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1200px;height:900px;border:0';
  document.body.appendChild(f);
  const d = f.contentDocument;
  d.open();
  d.write(html);
  d.close();
  setTimeout(() => {
    try {
      f.contentWindow.focus();
      f.contentWindow.print();
    } catch (_) {}
    setTimeout(() => f.remove(), 60000);
  }, 350);
}
function fechaDia() {
  const ov = document.getElementById('diaModal');
  if (ov) ov.remove();
}
document.addEventListener('click', (ev) => {
  const t = ev.target;
  if (!t.closest) return;
  const b = t.closest('#diasSemana .ds-dia');
  if (b) return abreDia(b.dataset.dia);
  const ov = t.closest('#diaModal');
  if (!ov) return;
  if (t === ov || t.closest('[data-ds-fecha]')) return fechaDia();
  if (t.closest('[data-ds-print]')) return imprimeDia(ov.dataset.dia);
  const nv = t.closest('[data-ds-nav]');
  if (nv) {
    const i = DAYS.findIndex((d) => d[0] === ov.dataset.dia) + +nv.dataset.dsNav;
    if (DAYS[i]) abreDia(DAYS[i][0]);
    return;
  }
  const nm = t.closest('.ds-nome');
  if (nm) {
    fechaDia();
    const lk = [...document.querySelectorAll('#scheduleTable .employee-link')].find((x) => x.dataset.jump === nm.dataset.emp);
    if (lk) lk.click();
  }
});
document.addEventListener('change', (ev) => {
  const sel = ev.target.closest && ev.target.closest('#diaModal [data-ds-pdv]');
  if (!sel) return;
  const ov = document.getElementById('diaModal'),
    key = ov.dataset.dia,
    rolou = ov.querySelector('.ds-box').scrollTop,
    w = week();
  if (w.travada) return abreDia(key);
  snapDesfazer();
  w.pdvDia = w.pdvDia || {};
  const dia = (w.pdvDia[key] = w.pdvDia[key] || {});
  if (sel.value === '') delete dia[sel.dataset.dsPdv];
  else dia[sel.dataset.dsPdv] = +sel.value;
  if (!Object.keys(dia).length) delete w.pdvDia[key];
  if (!Object.keys(w.pdvDia).length) delete w.pdvDia;
  render();
  abreDia(key);
  ov.querySelector('.ds-box').scrollTop = rolou; /* build 353: a lista continua no lugar */
  toast(sel.value === '' ? 'PDV voltou para o automático neste dia.' : 'PDV trocado só neste dia; a escala da semana continua igual.', true);
});
document.addEventListener('keydown', (ev) => {
  const ov = document.getElementById('diaModal');
  if (!ov) return;
  if (ev.key === 'Escape') fechaDia();
  else if (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight') {
    const i = DAYS.findIndex((d) => d[0] === ov.dataset.dia) + (ev.key === 'ArrowLeft' ? -1 : 1);
    if (DAYS[i]) abreDia(DAYS[i][0]);
  }
});
