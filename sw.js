// sw.js — Service Worker de Meu Aprendiz.
// A versão 104 substitui o cache do jogo anterior neste repositório.
// Estratégia cache-first para o app shell, com melhor esforço por arquivo.
// O save do jogador fica em localStorage e nunca é tocado aqui.
const VERSAO = 104;
const CACHE = "meu-aprendiz-v" + VERSAO;

const NUCLEO = [
  "./",
  "./index.html",
  "./manifest.json",
  "./capa.png",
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
        Promise.all(NUCLEO.map((url) => cache.add(url).catch(function () {})))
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
  if (new URL(req.url).origin !== self.location.origin) return;
  evento.respondWith(
    caches.match(req, { ignoreSearch: true }).then((emCache) => {
      if (emCache) return emCache;
      return fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copia = resp.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copia));
          }
          return resp;
        })
        .catch(() => {
          if (req.mode === "navigate") return caches.match("./index.html");
          return new Response("", { status: 504 });
        });
    })
  );
});
