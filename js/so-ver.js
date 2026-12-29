/* so-ver.js — build 363: nível "RH, só visualização" (papel 'rh').
   Vê as escalas e o ponto de todas as lojas e não muda nada. Quem garante isso é o banco (supabase/rh-so-ver-363.sql);
   aqui só somem os botões de mudar e aparece a lista de lojas. Quem entra e o que é lido fica no sync.js. */
window.SO_VER = false;
window.soVer = () => window.SO_VER === true;
window.ligaSoVer = (on) => {
  window.SO_VER = !!on;
  document.body.classList.toggle('so-ver', !!on);
  if (!on) document.getElementById('barraLojas')?.remove();
};
/* lojas: [{ id, nome, antiga }] — a conta em uso de cada cidade primeiro; as outras contas da cidade ficam num grupo à parte */
window.barraLojas = (lojas, alvo, troca) => {
  const main = document.querySelector('main');
  let b = document.getElementById('barraLojas');
  if (!b) {
    b = document.createElement('div');
    b.id = 'barraLojas';
    b.innerHTML = '<label>Loja <select id="lojaSel"></select></label><span>👁 Só visualização: nada pode ser alterado</span>';
    main.insertBefore(b, main.firstChild);
    b.querySelector('select').addEventListener('change', (e) => {
      const s = e.target;
      s.disabled = true;
      Promise.resolve(troca(s.value)).finally(() => (s.disabled = false));
    });
  }
  const op = (l) => `<option value="${escape(l.id)}"${l.id === alvo ? ' selected' : ''}>${escape(l.nome)}</option>`,
    velhas = lojas.filter((l) => l.antiga);
  b.querySelector('select').innerHTML = lojas.filter((l) => !l.antiga).map(op).join('') + (velhas.length ? '<optgroup label="Outras contas da mesma cidade">' + velhas.map(op).join('') + '</optgroup>' : '');
};
/* os campos continuam mostrando o valor, mas não abrem */
setTimeout(() => afterRender.push(() => {
  if (!window.soVer()) return;
  document.querySelectorAll('main select, main input, main textarea').forEach((el) => {
    if (!el.closest('#barraLojas')) el.disabled = true;
  });
}), 0); /* depois dos outros ganchos, que desenham mais campos */
