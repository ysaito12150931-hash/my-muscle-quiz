/**
 * 筋肉毎日4択 — オフライン対応 Service Worker
 *
 * - install: アプリシェル + precache-manifest.json（ビルド時生成）をキャッシュ
 * - navigate: ネットワーク優先 → 失敗時はキャッシュの index へ
 * - その他 GET: キャッシュ優先 → オンライン時は更新
 */
const CACHE_VERSION = "v2";
const PRECACHE_NAME = `muscle-quiz-precache-${CACHE_VERSION}`;
const RUNTIME_NAME = `muscle-quiz-runtime-${CACHE_VERSION}`;

const SHELL_PATHS = [".", "index.html", "manifest.json", "favicon.svg", "sw.js"];

function scopeUrl(path) {
  return new URL(path, self.registration.scope).href;
}

async function collectPrecacheUrls() {
  const urls = new Set(SHELL_PATHS.map(scopeUrl));

  try {
    const res = await fetch(scopeUrl("precache-manifest.json"), { cache: "no-store" });
    if (res.ok) {
      const { urls: buildUrls } = await res.json();
      if (Array.isArray(buildUrls)) {
        for (const path of buildUrls) {
          if (typeof path === "string" && !path.startsWith("http")) {
            urls.add(scopeUrl(path));
          }
        }
      }
    }
  } catch {
    /* 開発時など manifest が無い場合はシェルのみ */
  }

  return [...urls];
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(PRECACHE_NAME);
      const urls = await collectPrecacheUrls();
      await Promise.allSettled(
        urls.map((url) => cache.add(url).catch(() => undefined)),
      );
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys.map((key) => {
          if (key !== PRECACHE_NAME && key !== RUNTIME_NAME) {
            return caches.delete(key);
          }
          return undefined;
        }),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes("/@") || url.pathname.includes("/node_modules/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  event.respondWith(staleWhileRevalidate(request));
});

async function networkFirstNavigation(request) {
  const runtime = await caches.open(RUNTIME_NAME);
  const indexHref = scopeUrl("index.html");
  const scopeRoot = scopeUrl(".");

  try {
    const response = await fetch(request);
    if (response && response.ok) {
      await runtime.put(request, response.clone());
    }
    return response;
  } catch {
    const fromCache =
      (await runtime.match(request)) ||
      (await runtime.match(indexHref)) ||
      (await caches.match(indexHref)) ||
      (await caches.match(scopeRoot));
    if (fromCache) return fromCache;
    return new Response("オフラインです。一度オンラインで開いてから再度お試しください。", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
}

async function staleWhileRevalidate(request) {
  const runtime = await caches.open(RUNTIME_NAME);
  const cached = await runtime.match(request);

  const fetchPromise = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        runtime.put(request, response.clone());
      }
      return response;
    })
    .catch(() => undefined);

  if (cached) {
    fetchPromise.catch(() => undefined);
    return cached;
  }

  const network = await fetchPromise;
  if (network) return network;

  const precache = await caches.open(PRECACHE_NAME);
  const fromPrecache = await precache.match(request);
  if (fromPrecache) return fromPrecache;

  return new Response("", { status: 504 });
}
