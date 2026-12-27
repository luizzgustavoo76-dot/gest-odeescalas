/* build 342: no celular, as partes de baixo da página começam fechadas, só com o título; tocar no título (ou no atalho da faixa) abre.
   É só visual e fica guardado no aparelho. No computador nada muda. */
const PARTES_CEL = ['#sundaySchedule', '.operators', '.coverage-board:not(.off-analysis):not(.resumo-ciclo)', '.alerts-panel', '#offAnalysis', '#resumoCiclo', '#compliancePanel'],
  CHAVE_PARTES = 'bom-dia-partes-cel';
let partesAbertas = new Set();
try {
  partesAbertas = new Set(JSON.parse(localStorage.getItem(CHAVE_PARTES) || '[]'));
} catch (e) {}
const ehCel = () => matchMedia('(max-width:760px)').matches;
function pintaPartes() {
  PARTES_CEL.forEach((sel) => {
    const s = document.querySelector(sel);
    if (!s) return;
    const fechada = ehCel() && !partesAbertas.has(sel);
    s.classList.toggle('parte-cel', ehCel());
    s.classList.toggle('parte-fechada', fechada);
    const h = s.querySelector('.section-heading h2');
    if (!h) return;
    if (ehCel()) {
      h.setAttribute('role', 'button');
      h.tabIndex = 0;
      h.setAttribute('aria-expanded', String(!fechada));
    } else ['role', 'tabindex', 'aria-expanded'].forEach((a) => h.removeAttribute(a));
  });
}
function poeParte(sel, abrir) {
  abrir ? partesAbertas.add(sel) : partesAbertas.delete(sel);
  try {
    localStorage.setItem(CHAVE_PARTES, JSON.stringify([...partesAbertas]));
  } catch (e) {}
  pintaPartes();
  if (abrir) dicaRolagem();
}
/* quem leva a tela até um ponto da página abre antes a parte onde ele está */
function abreParteDe(el) {
  if (!el || !ehCel()) return;
  PARTES_CEL.forEach((sel) => {
    const s = document.querySelector(sel);
    if (s && s.contains(el) && !partesAbertas.has(sel)) poeParte(sel, true);
  });
}
document.addEventListener('click', (e) => {
  if (!ehCel() || !e.target.closest) return;
  const h = e.target.closest('.parte-cel>.section-heading');
  if (!h || e.target.closest('button,a,input,select,label,summary,.ajuda-btn')) return;
  const sel = PARTES_CEL.find((x) => document.querySelector(x) === h.parentElement);
  if (sel) poeParte(sel, !partesAbertas.has(sel));
});
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.parte-cel>.section-heading h2')) {
    e.preventDefault();
    e.target.click();
  }
});
matchMedia('(max-width:760px)').addEventListener('change', pintaPartes);
afterRender.push(pintaPartes);
