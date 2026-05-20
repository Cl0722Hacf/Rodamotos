/**
 * sw.js — Service Worker de Roda Motos
 * Estrategia: Cache-First para assets estáticos, Network-First para HTML.
 */

const CACHE = "rodamotos-v1";
const STATIC = [
  "/css/styles.css",
  "/app.js",
  "/RODAMOTOS.html",
  "/detalle.html",
];

/* Instalación: precachear assets críticos */
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE).then((c) => c.addAll(STATIC))
  );
  self.skipWaiting();
});

/* Activación: limpiar cachés viejas */
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

/* Fetch: Cache-First para CSS/JS/imágenes; Network-First para HTML */
self.addEventListener("fetch", (e) => {
  const { request } = e;
  const url = new URL(request.url);

  // Solo interceptar mismo origen
  if (url.origin !== location.origin) return;

  const isHTML = request.destination === "document";

  if (isHTML) {
    // Network-First: siempre intenta red, cae a caché si falla
    e.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE).then((c) => c.put(request, clone));
          return res;
        })
        .catch(() => caches.match(request))
    );
  } else {
    // Cache-First: sirve desde caché, actualiza en segundo plano
    e.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request).then((res) => {
          caches.open(CACHE).then((c) => c.put(request, res.clone()));
          return res;
        });
        return cached || networkFetch;
      })
    );
  }
});
