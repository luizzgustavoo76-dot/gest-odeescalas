/* importar.js — importar planilha (.xlsx/.csv)
   (parte do antigo app.js; os arquivos carregam na ordem: base, comum, equipe, importar, gerar, ciclo, turnos, folgas, domingos, feriados, pdv, erros, regras, dia, telas, impressao, eventos, inicio) */
/* ===== importar planilha (.xlsx ou .csv): Nome, Setor, Posto (e, se houver, Restrição) ===== */
const normTxt = (s) =>
  String(s == null ? '' : s)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
function mapSector(t) {
  const n = normTxt(t);
  if (!n) return null;
  if (SECTORS[t]) return t;
  if (/caixa|frente|pdv/.test(n)) return 'frente-caixa';
  if (/acougue|frios/.test(n)) return 'acougue-frios';
  if (/horti|fruit|hortifruti/.test(n)) return 'horti-fruit';
  if (/padaria/.test(n)) return 'padaria';
  if (/loja|deposito|reposicao/.test(n)) return 'loja-deposito';
  return null;
}
function mapPost(sec, t) {
  const n = normTxt(t),
    keys = postosDoSetor(sec);
  if (sec === 'frente-caixa' && (!n || /^(pdv|caixa|operador)/.test(n)))
    return { station: 'caixa', pdv: +(n.match(/\d+/) || [0])[0] || 0 };
  if (!n) return null;
  const k = keys.find((k) => normTxt(POST_NAMES[k]) === n) || keys.find((k) => n.includes(normTxt(POST_NAMES[k])));
  return k ? { station: k } : null;
}
function parseCsv(text) {
  const first = text.split(/\r?\n/)[0] || '',
    d = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ';' : ',',
    rows = [];
  let row = [],
    cell = '',
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === d) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}
/* leitor mínimo de .xlsx (zip + XML) sem bibliotecas externas */
async function unzip(buf) {
  const dv = new DataView(buf),
    u8 = new Uint8Array(buf),
    td = new TextDecoder();
  let e = u8.length - 22;
  while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0) throw new Error('zip');
  const n = dv.getUint16(e + 10, true);
  let p = dv.getUint32(e + 16, true);
  const out = {};
  for (let k = 0; k < n; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const method = dv.getUint16(p + 10, true),
      csize = dv.getUint32(p + 20, true),
      nl = dv.getUint16(p + 28, true),
      xl = dv.getUint16(p + 30, true),
      cl = dv.getUint16(p + 32, true),
      off = dv.getUint32(p + 42, true),
      name = td.decode(u8.slice(p + 46, p + 46 + nl));
    p += 46 + nl + xl + cl;
    if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name))
      continue;
    const ls = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true),
      data = u8.slice(ls, ls + csize);
    out[name] = td.decode(
      method === 0
        ? data
        : await new Response(
            new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')),
          ).arrayBuffer(),
    );
  }
  return out;
}
async function readXlsx(buf) {
  const f = await unzip(buf),
    dp = new DOMParser(),
    xml = (s) => dp.parseFromString(s, 'application/xml'),
    all = (d, t) => [...d.getElementsByTagNameNS('*', t)];
  const ss = f['xl/sharedStrings.xml']
    ? all(xml(f['xl/sharedStrings.xml']), 'si').map((si) =>
        all(si, 't')
          .map((t) => t.textContent)
          .join(''),
      )
    : [];
  const wb = xml(f['xl/workbook.xml'] || '<a/>'),
    rels = xml(f['xl/_rels/workbook.xml.rels'] || '<a/>'),
    relMap = {};
  all(rels, 'Relationship').forEach((r) => {
    relMap[r.getAttribute('Id')] = r.getAttribute('Target');
  });
  let sheets = all(wb, 'sheet')
    .map((s) => {
      const id =
          s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
          s.getAttribute('r:id'),
        t = (relMap[id] || '').replace(/^\/?(xl\/)?/, '');
      return { name: s.getAttribute('name'), path: 'xl/' + t };
    })
    .filter((s) => f[s.path]);
  if (!sheets.length)
    sheets = Object.keys(f)
      .filter((k) => k.startsWith('xl/worksheets/'))
      .sort()
      .map((k, i) => ({ name: 'Planilha ' + (i + 1), path: k }));
  const col = (r) => {
    let n = 0;
    for (const ch of r.replace(/\d/g, '')) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  };
  return sheets.map((s) => {
    const rows = [];
    all(xml(f[s.path]), 'row').forEach((r) => {
      const arr = [];
      all(r, 'c').forEach((c) => {
        const t = c.getAttribute('t'),
          v = all(c, 'v')[0],
          val =
            t === 's'
              ? ss[+(v && v.textContent)]
              : t === 'inlineStr'
                ? all(c, 't')
                    .map((x) => x.textContent)
                    .join('')
                : v
                  ? v.textContent
                  : '';
        arr[col(c.getAttribute('r'))] = val == null ? '' : val;
      });
      rows.push([...arr].map((x) => (x == null ? '' : x)));
    });
    return { name: s.name, rows };
  });
}
/* departamento (ex.: da folha de pagamento) -> setor + posto */
const DEPT_MAP = [
  [/frente|caixa/, 'frente-caixa', 'caixa'],
  [/pacote/, 'frente-caixa', 'pacote'],
  [/fiscal/, 'frente-caixa', 'fiscal'],
  [/recepc/, 'frente-caixa', 'recepcao'],
  [/repositor.*frios/, 'acougue-frios', 'repositorfrios'],
  [/acougue/, 'acougue-frios', 'acougue'],
  [/frios/, 'acougue-frios', 'frios'],
  [/producao/, 'padaria', 'producao'],
  [/atendimento/, 'padaria', 'atendimento'],
  [/padaria/, 'padaria', null],
  [/etiqueta/, 'loja-deposito', 'trocaetiqueta'],
  [/cartaz/, 'loja-deposito', 'cartaz'],
  [/reposic/, 'loja-deposito', 'reposicao'],
  [/deposito/, 'loja-deposito', 'deposito'],
  [/limpeza/, 'loja-deposito', 'limpeza'],
  [/flv|horti|fruit|hortifruti/, 'horti-fruit', 'equipe'],
  [/administrativ|geral|escritorio|loja/, 'loja-deposito', null],
];
function mapDept(t) {
  const n = normTxt(t);
  if (!n) return null;
  const m = DEPT_MAP.find((d) => d[0].test(n));
  return m ? { sec: m[1], post: m[2] } : null;
}
/* nome digitado do jeito que for (MARIA DA SILVA, maria da silva…) fica "Maria da Silva" */
function formataNome(n) {
  return String(n || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('pt-BR')
    .split(' ')
    .filter(Boolean)
    .map((w, i) => (i > 0 && /^(de|da|do|das|dos|e|di|du)$/.test(w) ? w : w.charAt(0).toLocaleUpperCase('pt-BR') + w.slice(1)))
    .join(' ');
}
function nomeBonito(n) {
  n = String(n).trim().replace(/\s+/g, ' ');
  if (n !== n.toUpperCase()) return n;
  return n
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && /^(de|da|do|das|dos|e)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}
function planilhaParaLista(sheets) {
  const bySector = {},
    warn = [],
    semSetor = [],
    cur = state.selectedSector;
  sheets.forEach((sh) => {
    let rows = sh.rows.filter((r) => r.some((c) => String(c).trim()));
    if (!rows.length) return;
    /* o cabeçalho pode não estar na 1ª linha (ex.: "Empresa: ..." no topo) */
    const hi = rows
      .slice(0, 10)
      .findIndex((r) => r.some((c) => /^(nome|colaborador|colaboradora|funcionario|funcionaria)s?$/.test(normTxt(c))));
    const hasHead = hi >= 0 || rows[0].some((c) => /setor|posto|departamento/.test(normTxt(c)));
    const hr = Math.max(0, hi),
      head = (rows[hr] || []).map(normTxt),
      find = (re) => head.findIndex((h) => re.test(h));
    const ci = {
      name: hasHead ? find(/^(nome|colaborador|funcionario)/) : 0,
      sector: hasHead ? find(/setor|secao|departamento/) : 1,
      post: hasHead ? find(/posto|funcao|cargo/) : 2,
      restr: hasHead ? find(/restri|estudante|mae/) : -1,
    };
    if (hasHead && ci.name < 0) ci.name = 0;
    const fallback = mapSector(sh.name) || cur;
    rows.slice(hasHead ? hr + 1 : 0).forEach((r) => {
      const name = nomeBonito(r[ci.name] || '');
      if (!name || /^\d/.test(name) || /^(total|empresa)\b/i.test(name)) return;
      const secTxt = ci.sector >= 0 ? String(r[ci.sector] || '').trim() : '',
        postTxt = ci.post >= 0 ? String(r[ci.post] || '').trim() : '';
      let sec = null,
        post = null;
      const dep = secTxt ? mapDept(secTxt) : null;
      if (dep) {
        sec = dep.sec;
        if (dep.post && postosDoSetor(sec).includes(dep.post)) post = { station: dep.post };
      } else if (secTxt) {
        sec = mapSector(secTxt);
        /* setor que não existe: pergunta na hora de importar em qual setor colocar (ou não importar) */
        if (!sec) {
          const rs0 = ci.restr >= 0 ? /^(s|sim|x|1|estudante|mae|true)/.test(normTxt(r[ci.restr])) : false;
          semSetor.push({ name, secTxt, postTxt, restricted: rs0 });
          return;
        }
      } else sec = fallback;
      let postoNovo = '';
      if (postTxt) {
        const m = mapPost(sec, postTxt);
        if (m) post = m;
        else {
          post = null;
          postoNovo = postTxt; /* posto que não existe no setor: pergunta antes de importar */
        }
      } else if (!post && sec === 'frente-caixa') post = { station: 'caixa', pdv: 0 };
      const rs = ci.restr >= 0 ? /^(s|sim|x|1|estudante|mae|true)/.test(normTxt(r[ci.restr])) : false;
      if (!secTxt && ci.sector >= 0) warn.push(name + ': sem departamento (colocada em ' + SECTORS[sec] + ')');
      (bySector[sec] = bySector[sec] || []).push({ name, post, restricted: rs, postoNovo });
    });
  });
  return { bySector, warn, semSetor };
}
/* cria (ou acha) um posto no setor; devolve a chave */
function criaPosto(sec, nome) {
  const ja = todosPostos(sec).find((k) => normTxt(POST_NAMES[k] || k) === normTxt(nome));
  if (ja) {
    const r = regraDoSetor(sec);
    if (Array.isArray(r.posts) && !r.posts.includes(ja)) r.posts = [...r.posts, ja];
    return ja;
  }
  const r = regraDoSetor(sec),
    ativos = postosDoSetor(sec),
    k = 'x_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  r.custom = [...(r.custom || []), { k, name: nome }];
  r.posts = [...ativos, k];
  POST_NAMES[k] = nome;
  return k;
}
/* antes de importar: o que fazer com setor e posto que não existem (pergunta uma vez por nome) */
async function resolvePendencias(res) {
  const nomes = (l) => l.slice(0, 4).map((x) => x.name).join(', ') + (l.length > 4 ? ' e mais ' + (l.length - 4) : '');
  /* 1º setores desconhecidos */
  const porSetor = {};
  res.semSetor.forEach((x) => (porSetor[x.secTxt] = porSetor[x.secTxt] || []).push(x));
  for (const txt of Object.keys(porSetor)) {
    const l = porSetor[txt];
    const esc = await askEscolha(
      'Setor "' + txt + '" não existe no sistema (' + l.length + ' pessoa' + (l.length === 1 ? '' : 's') + ': ' + nomes(l) + ').\n\nEm qual setor colocar?',
      [...Object.keys(SECTORS).map((k) => [k, SECTORS[k]]), ['__nao', 'Não importar essas pessoas']],
    );
    if (esc === null) return false;
    if (esc === '__nao') {
      res.warn.push(l.length + ' pessoa(s) do setor "' + txt + '" não importada(s)');
      continue;
    }
    l.forEach((x) => {
      let post = null,
        postoNovo = '';
      if (x.postTxt) {
        const m = mapPost(esc, x.postTxt);
        if (m) post = m;
        else postoNovo = x.postTxt;
      } else if (esc === 'frente-caixa') post = { station: 'caixa', pdv: 0 };
      (res.bySector[esc] = res.bySector[esc] || []).push({ name: x.name, post, restricted: x.restricted, postoNovo });
    });
  }
  /* 2º postos desconhecidos, por setor */
  for (const sec of Object.keys(res.bySector)) {
    const pend = {};
    res.bySector[sec].forEach((x) => x.postoNovo && (pend[x.postoNovo] = pend[x.postoNovo] || []).push(x));
    for (const txt of Object.keys(pend)) {
      const l = pend[txt],
        nome = nomeBonito(txt);
      const esc = await askEscolha(
        'Posto "' + nome + '" não existe em ' + SECTORS[sec] + ' (' + l.length + ' pessoa' + (l.length === 1 ? '' : 's') + ': ' + nomes(l) + ').\n\nO que fazer?',
        [['__novo', 'Criar o posto "' + nome + '"'], ...postosDoSetor(sec).map((k) => [k, 'Colocar em ' + (POST_NAMES[k] || k)]), ['__indef', 'Deixar como "Não definido" (ajusto depois)']],
      );
      if (esc === null) return false;
      const k = esc === '__novo' ? criaPosto(sec, nome) : esc === '__indef' ? criaPosto(sec, 'Não definido') : esc;
      l.forEach((x) => {
        x.post = { station: k };
        delete x.postoNovo;
      });
    }
  }
  return true;
}
/* build 259: importar planilha casando pelo NOME (não pela posição). Antes a planilha regravava a lista na ordem dela e
   as escalas ficavam no lugar antigo — as pessoas trocavam de folga/PDV entre si e as semanas travadas também mudavam.
   Agora: quem já existe fica no mesmo lugar com a escala dela; nome parecido (ex.: Kauanny/Kauany) só atualiza o nome;
   quem é novo entra no fim; quem não veio na planilha NÃO é tirado (só avisa); semana travada não muda (só o nome). */
const normNome = (t) =>
  String(t || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z ]/g, ' ')
    .replace(/(.)\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
const ehVaga = (r) => !r || !r.name || /^Colaboradora \d+$/.test(r.name);
function planoImportacao(sec, L) {
  const orig = state.selectedSector;
  state.selectedSector = sec;
  const r = roster(),
    weeks = sector().weeks;
  let base = 0;
  r.forEach((x, i) => !ehVaga(x) && (base = i + 1));
  const usados = new Set(),
    acha = (x) => {
      const n = normNome(x.name),
        tk = n.split(' ');
      let i = r.findIndex((y, k) => k < base && !usados.has(k) && !ehVaga(y) && normNome(y.name) === n);
      if (i < 0 && tk.length > 1)
        i = r.findIndex((y, k) => {
          if (k >= base || usados.has(k) || ehVaga(y)) return false;
          const t2 = normNome(y.name).split(' ');
          return t2[0] === tk[0] && t2[t2.length - 1] === tk[tk.length - 1];
        });
      return i;
    };
  const casa = [],
    novos = [];
  L.forEach((x) => {
    const i = acha(x);
    if (i >= 0) {
      usados.add(i);
      casa.push({ i, x, renomeia: r[i].name !== x.name ? r[i].name : null });
    } else novos.push(x);
  });
  /* build 344: o setor aceita até 50 pessoas; o que passa disso fica de fora com aviso (antes o texto dizia que entrava) */
  const sobra = novos.splice(Math.max(0, 50 - base));
  const fora = r.slice(0, base).map((y, i) => (!ehVaga(y) && !usados.has(i) ? y.name : null)).filter(Boolean),
    travadas = weeks.map((w, wi) => (w.travada || w.realizada || w.cadTravado ? wi + 1 : 0)).filter(Boolean),
    curtas = weeks.map((w, wi) => (!(w.travada || w.realizada || w.cadTravado) && novos.length && w.employees.length < base ? wi + 1 : 0)).filter(Boolean);
  state.selectedSector = orig;
  return { sec, base, casa, novos, sobra, fora, travadas, curtas, cad: weeks.some((w) => w.cadTravado) };
}
function textoPlanoImportacao(pl) {
  const nm = SECTORS[pl.sec],
    lst = (a) => a.slice(0, 8).join(', ') + (a.length > 8 ? ' e mais ' + (a.length - 8) : ''),
    sem = (a) => (a.length === 1 ? 'Semana ' + a[0] : 'Semanas ' + a.join(', '));
  const l = ['— ' + nm + ' —', pl.casa.length + ' já estão no app e continuam com a escala delas.'];
  if (pl.novos.length) l.push('Entram ' + pl.novos.length + ' novas: ' + lst(pl.novos.map((x) => x.name)) + '.');
  if (pl.sobra.length) l.push('⚠ NÃO entram ' + pl.sobra.length + ', porque cada setor aceita até 50 pessoas: ' + lst(pl.sobra.map((x) => x.name)) + '.');
  const ren = pl.casa.filter((c) => c.renomeia);
  if (ren.length && pl.cad) l.push('🔒 Cadastro travado: os nomes ficam como estão no app.');
  else if (ren.length) l.push('Nome atualizado: ' + lst(ren.map((c) => c.renomeia + ' → ' + c.x.name)) + '.');
  if (pl.fora.length) l.push('⚠ NÃO vieram na planilha (continuam no app; tire à mão se saíram): ' + lst(pl.fora) + '.');
  if (pl.travadas.length) l.push('🔒 ' + sem(pl.travadas) + ' travada' + (pl.travadas.length > 1 ? 's' : '') + ': não muda nada (com o cadastro travado, nem o nome).');
  if (pl.curtas.length) l.push('⚠ ' + sem(pl.curtas) + ' tem menos ativas que a lista: as novas não entram nela (aumente a quantidade lá se precisar).');
  return l.join('\n');
}
function aplicarPlanilha(res) {
  const orig = state.selectedSector,
    secs = Object.keys(res.bySector),
    entrou = {};
  marcaMudanca();
  secs.forEach((sec) => {
    const L = res.bySector[sec],
      pl = planoImportacao(sec, L);
    entrou[sec] = L.length - pl.sobra.length;
    state.selectedSector = sec;
    const weeks = sector().weeks,
      r = roster();
    state.undo = {
      ...(state.undo || {}),
      [sec]: { at: new Date().toISOString(), weeks: clone(weeks), roster: clone(r) },
    };
    const livre = (w) => !(w.travada || w.realizada || w.cadTravado);
    /* quem já existe: nome, posto e restrição (posto/restrição só nas semanas não travadas) */
    /* com alguma semana de cadastro travado, a ficha (nome, posto, restrição) de quem já existe não muda */
    const algumaCad = weeks.some((w) => w.cadTravado);
    pl.casa.forEach(({ i, x }) => {
      if (algumaCad) return;
      r[i].name = x.name;
      r[i].restricted = x.restricted;
      if (x.post) r[i].station = x.post.station;
      weeks.forEach((w) => {
        const e = w.employees[i];
        if (!e || w.cadTravado) return;
        e.name = x.name;
        if (w.travada && w.travada.foto && w.travada.foto.emp && w.travada.foto.emp[i]) w.travada.foto.emp[i].name = x.name;
        if (!livre(w)) return;
        e.restricted = x.restricted;
        if (x.post) {
          e.station = x.post.station;
          if (x.post.station === 'caixa' && x.post.pdv) e.pdv = Math.min(w.pdvCount, x.post.pdv);
        }
      });
    });
    /* novas: no fim da lista; entram nas semanas não travadas que já têm todo mundo */
    pl.novos.forEach((x, t) => {
      const j = pl.base + t;
      if (j >= 50) return;
      r[j] = { ...(r[j] || {}), name: x.name, restricted: x.restricted, station: x.post ? x.post.station : stationOk(null, j + 1) };
      delete r[j].aus;
    });
    weeks.forEach((w, wi) => {
      if (!livre(w) || !pl.novos.length || w.employees.length < pl.base) return;
      pl.novos.forEach((x, t) => {
        const j = pl.base + t;
        if (j >= 50) return;
        while (w.employees.length <= j) w.employees.push(worker(w.employees.length + 1, w.shifts.length));
        const e = w.employees[j];
        e.name = x.name;
        e.restricted = x.restricted;
        if (x.post) {
          e.station = x.post.station;
          if (x.post.station === 'caixa' && x.post.pdv) e.pdv = Math.min(w.pdvCount, x.post.pdv);
        }
      });
      w.activeCount = Math.max(w.activeCount, w.employees.length);
      w.rotation = rotation(w.activeCount, w.shifts.length);
    });
    normalize();
  });
  state.selectedSector = secs.includes(orig) ? orig : secs[0];
  state.selectedWeek = 0;
  const msg =
    'Planilha importada: ' +
    secs.map((s) => SECTORS[s] + ' (' + entrou[s] + ')').join(', ') +
    '. Quem já estava no app ficou com a escala dela; as novas entraram no fim da lista; semanas travadas não mudaram. Dá para desfazer na aba Gerar.' +
    (res.warn.length ? ' Avisos: ' + res.warn.slice(0, 5).join('; ') + (res.warn.length > 5 ? '…' : '') + '.' : '');
  state.notice = msg;
  render();
  toast('Planilha importada.', true);
}
async function importarPlanilha(file) {
  try {
    let sheets;
    if (/\.csv$/i.test(file.name)) {
      const b = await file.arrayBuffer();
      let t;
      try {
        t = new TextDecoder('utf-8', { fatal: true }).decode(b);
      } catch (_) {
        t = new TextDecoder('windows-1252').decode(b);
      }
      sheets = [{ name: '', rows: parseCsv(t.replace(/^﻿/, '')) }];
    } else if (/\.xlsx$/i.test(file.name)) sheets = await readXlsx(await file.arrayBuffer());
    else {
      toast('Use um arquivo .xlsx ou .csv (se for .xls, salve como .xlsx).');
      return;
    }
    const res = planilhaParaLista(sheets),
      regrasAntes = clone((state.settings && state.settings.rules) || {}),
      volta = () => {
        state.settings.rules = regrasAntes;
        registraPostos();
        render();
      };
    if (!(await resolvePendencias(res))) return volta();
    const secs = Object.keys(res.bySector);
    if (!secs.length) {
      toast('Não encontrei colaboradoras na planilha. Use as colunas Nome, Setor e Posto.');
      return;
    }
    /* build 259: alerta com o que vai acontecer em cada setor antes de importar */
    const planos = secs.map((s) => planoImportacao(s, res.bySector[s]));
    if (
      !(await askConfirm(
        '⚠ ATENÇÃO: importar planilha de funcionárias\n\n' +
          planos.map(textoPlanoImportacao).join('\n\n') +
          '\n\nNinguém é tirado e ninguém troca de escala. Dá para desfazer na aba Gerar.' +
          (res.warn.length ? '\n\nAvisos da planilha:\n- ' + res.warn.slice(0, 6).join('\n- ') : '') +
          '\n\nContinuar com a importação?',
      ))
    )
      return volta();
    aplicarPlanilha(res);
  } catch (err) {
    console.error(err);
    toast('Não consegui ler a planilha. Confira se é um .xlsx ou .csv válido.');
  }
}
async function baixarModelo() {
  const rows = [
      ['Nome', 'Setor', 'Posto', 'Estudante/Mãe (sim ou vazio)'],
      ['Maria Souza', 'Frente de Caixa', 'Operadora Caixa', ''],
      ['Ana Lima', 'Frente de Caixa', 'Fiscal', ''],
      ['João Silva', 'Açougue e Frios', 'Frios', ''],
      ['Paula Reis', 'Padaria', 'Limpeza', 'sim'],
    ],
    text = '\uFEFF' + rows.map((r) => r.join(';')).join('\r\n');
  try {
    const d = window.claude && claude.use ? await claude.use('downloads') : null;
    if (d) {
      await d.save({ filename: 'modelo-colaboradoras.csv', data: text });
      return;
    }
  } catch (err) {
    if (err && err.code === 'declined') return;
  }
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8' }),
    a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'modelo-colaboradoras.csv';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
document.addEventListener('change', (e) => {
  if (e.target.id === 'xlsxFile' && e.target.files[0]) {
    if (/\.(txt|afd)$/i.test(e.target.files[0].name) && window.afdImportar) window.afdImportar(e.target.files[0]);
    else importarPlanilha(e.target.files[0]);
    e.target.value = '';
  }
});
document.addEventListener('click', (e) => {
  if (e.target.closest('#modelButton')) baixarModelo();
});
