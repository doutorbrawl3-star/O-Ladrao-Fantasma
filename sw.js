// sw.js — Service Worker de O Ladrão Fantasma.
// Estratégia: cache-first para os arquivos do jogo (app shell), com
// versionamento do cache. Ao publicar uma versão nova do index.html,
// suba o número em VERSAO: o navegador só troca o worker quando o
// arquivo sw.js muda — sem subir a versão, o celular continua servindo
// o index.html velho em cache. O cache é "melhor esforço" arquivo a
// arquivo: um 404 não derruba os outros. Navegações sem rede caem no
// index.html em cache. Nada aqui toca no save do jogador (localStorage).
const VERSAO = 103;
const CACHE = "ladrao-fantasma-v" + VERSAO;

// Arquivos do jogo, sempre relativos à raiz do app (o escopo do worker é
// a pasta onde ele está servido — no GitHub Pages, a raiz do repositório).
const NUCLEO = [
  "./",
  "./index.html",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./icons/favicon-48.png",
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        // Melhor esforço: cada arquivo é tentado sozinho; um 404 não
        // derruba os outros.
        Promise.all(
          NUCLEO.map((url) => cache.add(url).catch(function () {}))
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((chaves) =>
        Promise.all(
          chaves
            .filter((chave) => chave !== CACHE)
            .map((chave) => caches.delete(chave))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (evento) => {
  const req = evento.request;
  if (req.method !== "GET") return;
  // Só o que é do nosso domínio entra no cache.
  if (new URL(req.url).origin !== self.location.origin) return;
  evento.respondWith(
    caches.match(req, { ignoreSearch: true }).then((emCache) => {
      if (emCache) return emCache;
      return fetch(req)
        .then((resp) => {
          // Guarda uma cópia do que veio da rede para a próxima vez.
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copia));
          }
          return resp;
        })
        .catch(() => {
          // Sem rede e sem cache: a navegação abre o jogo em cache.
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("", { status: 504 });
        });
    })
  );
});
