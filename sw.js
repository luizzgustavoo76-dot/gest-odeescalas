/* Build 296: "service worker" — guarda os arquivos do app no aparelho.
   - O app abre mesmo sem internet (só para consulta; quem decide isso é o sync.js).
   - A partir da 2ª vez abre mais rápido: os arquivos vêm do aparelho, não da internet.
   - A página (index.html / escala.html) sempre tenta a internet primeiro, então versão nova chega na hora.
   - Nada da nuvem (Supabase) passa por aqui: só os arquivos do próprio site. */
const VERSAO = new URL(self.location).searchParams.get('v') || '0';
const CACHE = 'escalas-' + VERSAO;

/* lista do que guardar: tirada do próprio index.html (scripts, estilos, ícones), para não precisar manter outra lista */
async function arquivosDoApp() {
  const lista = new Set(['./', 'index.html', 'escala.html', 'manifest.webmanifest', 'vendor/supabase.js', 'supabase-config.js', 'admin.js', 'sync.js', 'logo.png']);
  try {
    const html = await (await fetch('index.html', { cache: 'no-store' })).text();
    for (const m of html.matchAll(/(?:src|href)="([^"#:]+)"/g)) lista.add(m[1]);
  } catch (e) {}
  /* os 3 que o index.html carrega por último levam a versão no endereço */
  ['supabase-config.js', 'admin.js', 'sync.js'].forEach((f) => lista.add(f + '?v=' + VERSAO));
  return [...lista];
}

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const c = await caches.open(CACHE);
      /* um por um: se algum falhar, os outros ficam guardados mesmo assim */
      await Promise.all((await arquivosDoApp()).map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => {})));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('escalas-') && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })()
  );
});

const ehPagina = (req, url) => req.mode === 'navigate' || /\/(index\.html|escala\.html)?$/.test(url.pathname);

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // Supabase e outros sites: direto pela internet
  if (url.searchParams.has('_')) return; // conferência de versão nova (sync.js): sempre na internet

  if (ehPagina(req, url)) {
    /* página: internet primeiro (até 4 s); sem internet, a cópia guardada */
    e.respondWith(
      (async () => {
        const c = await caches.open(CACHE);
        try {
          const ctl = new AbortController();
          const t = setTimeout(() => ctl.abort(), 4000);
          const r = await fetch(req, { signal: ctl.signal, cache: 'no-store' });
          clearTimeout(t);
          if (r.ok) c.put(url.pathname.endsWith('escala.html') ? 'escala.html' : './', r.clone());
          return r;
        } catch (err) {
          return (await c.match(url.pathname.endsWith('escala.html') ? 'escala.html' : './')) || (await c.match(req, { ignoreSearch: true })) || Response.error();
        }
      })()
    );
    return;
  }

  /* arquivos com versão no endereço (?v=295) nunca mudam: vêm do aparelho.
     Os sem versão (biblioteca, logo, ícones): vêm do aparelho e atualizam por trás. */
  e.respondWith(
    (async () => {
      const c = await caches.open(CACHE);
      const guardado = await c.match(req);
      const daRede = fetch(req)
        .then((r) => {
          if (r.ok) c.put(req, r.clone());
          return r;
        })
        .catch(() => null);
      if (guardado) {
        if (!url.searchParams.has('v')) e.waitUntil(daRede);
        return guardado;
      }
      return (await daRede) || (await c.match(req, { ignoreSearch: true })) || Response.error();
    })()
  );
});
