/* ===========================================================
 * sw.js
 * ===========================================================
 * Copyright 2016 @huxpro
 * Licensed under Apache 2.0 
 * Register service worker.
 * ========================================================== */

const PRECACHE = 'precache-v3';
const RUNTIME = 'runtime-v3';
const MAX_CACHE_BYTES = 1048576; // 1MB
const SKIP_CACHE_EXT_RE = /\.(gif|mp4|webm|pdf)$/i;
const HOSTNAME_WHITELIST = [
  self.location.hostname,
  "cdnjs.cloudflare.com"
]


// The Util Function to hack URLs of intercepted requests
const getFixedUrl = (req, bustCache = false) => {
  const url = new URL(req.url);

  // 1. fixed http URL
  // Just keep syncing with location.protocol 
  // fetch(httpURL) belongs to active mixed content. 
  // And fetch(httpRequest) is not supported yet.
  url.protocol = self.location.protocol;

  // 2. add query for cache-busting only on mutable HTML / search index requests
  if (bustCache) {
    url.search += (url.search ? '&' : '?') + 'cache-bust=' + Date.now();
  }
  return url.href;
}

const shouldCacheResponse = (req, resp) => {
  if (!resp || !resp.ok) return false;
  const pathname = new URL(req.url).pathname;
  if (SKIP_CACHE_EXT_RE.test(pathname)) return false;
  const len = resp.headers.get('content-length');
  if (len && Number(len) > MAX_CACHE_BYTES) return false;
  return true;
}

// The Util Function to detect and polyfill req.mode="navigate"
// request.mode of 'navigate' is unfortunately not supported in Chrome
// versions older than 49, so we need to include a less precise fallback,
// which checks for a GET request with an Accept: text/html header.
const isNavigationReq = (req) => (
  req.mode === 'navigate' ||
  (req.method === 'GET' && (req.headers.get('accept') || '').includes('text/html'))
)

// The Util Function to detect if a req is end with extension
// Accordin to Fetch API spec <https://fetch.spec.whatwg.org/#concept-request-destination>
// Any HTML's navigation has consistently mode="navigate" type="" and destination="document" 
// including requesting an img (or any static resources) from URL Bar directly.
// So It ends up with that regExp is still the king of URL routing ;)
// P.S. An url.pathname has no '.' can not indicate it ends with extension (e.g. /api/version/1.2/)
const endWithExtension = (req) => Boolean(new URL(req.url).pathname.match(/\.\w+$/))

// Redirect in SW manually fixed github pages arbitray 404s on things?blah 
// what we want:
//    repo?blah -> !(gh 404) -> sw 302 -> repo/?blah 
//    .ext?blah -> !(sw 302 -> .ext/?blah -> gh 404) -> .ext?blah 
// If It's a navigation req and it's url.pathname isn't end with '/' or '.ext'
// it should be a dir/repo request and need to be fixed (a.k.a be redirected)
// Tracking https://twitter.com/Huxpro/status/798816417097224193
const shouldRedirect = (req) => (isNavigationReq(req) && new URL(req.url).pathname.substr(-1) !== "/" && !endWithExtension(req))

// The Util Function to get redirect URL
// `${url}/` would mis-add "/" in the end of query, so we use URL object.
// P.P.S. Always trust url.pathname instead of the whole url string.
const getRedirectUrl = (req) => {
  const url = new URL(req.url)
  url.pathname += "/"
  return url.href
}

/**
 *  @Lifecycle Install
 *  Precache anything static to this version of your app.
 *  e.g. App Shell, 404, JS/CSS dependencies...
 *
 *  waitUntil() : installing ====> installed
 *  skipWaiting() : waiting(installed) ====> activating
 */
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(PRECACHE).then(cache => {
      return cache.add('offline.html')
      .then(self.skipWaiting())
      .catch(err => console.log(err))
    })
  )
});


/**
 *  @Lifecycle Activate
 *  New one activated when old isnt being used.
 *
 *  waitUntil(): activating ====> activated
 */
self.addEventListener('activate',  event => {
  console.log('service worker activated.')
  // Drop caches from previous versions so stale pages/posts can't be served anymore.
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(key => key !== PRECACHE && key !== RUNTIME).map(key => caches.delete(key))
      ))
      .then(_ => self.clients.claim())
  );
});


/**
 *  @Functional Fetch
 *  All network requests are being intercepted here.
 * 
 *  void respondWith(Promise<Response> r);
 */
self.addEventListener('fetch', event => {
  // logs for debugging
  // console.log(`fetch ${event.request.url}`)
  //console.log(` - type: ${event.request.type}; destination: ${event.request.destination}`)
  //console.log(` - mode: ${event.request.mode}, accept: ${event.request.headers.get('accept')}`)

  // Skip some of cross-origin requests, like those for Google Analytics.
  if (HOSTNAME_WHITELIST.indexOf(new URL(event.request.url).hostname) > -1) {
    const requestUrl = new URL(event.request.url);

    // Keep search index fresh so new posts are immediately searchable.
    if (requestUrl.pathname.endsWith('/search.json')) {
      event.respondWith(
        fetch(getFixedUrl(event.request, true), {cache: "no-store"})
          .then(response => {
            if (shouldCacheResponse(event.request, response)) {
              const copy = response.clone();
              caches.open(RUNTIME).then(cache => cache.put(event.request, copy));
            }
            return response;
          })
          .catch(_ => caches.match(event.request))
      );
      return;
    }
    
    // Redirect in SW manually fixed github pages 404s on repo?blah 
    if(shouldRedirect(event.request)){
      event.respondWith(Response.redirect(getRedirectUrl(event.request)))
      return;
    }

    // Page navigations: network-first.
    // The race below resolves with whatever comes first, and a cache hit always beats the
    // network, so a returning visitor kept being served the HTML cached on their PREVIOUS
    // visit - i.e. different browsers could run different (older) versions of a page.
    if (isNavigationReq(event.request)) {
      event.respondWith(
        fetch(getFixedUrl(event.request, true), {cache: "no-store"})
          .then(response => {
            if (shouldCacheResponse(event.request, response)) {
              const copy = response.clone();
              caches.open(RUNTIME).then(cache => cache.put(event.request, copy));
            }
            return response;
          })
          .catch(_ => caches.match(event.request).then(cached => cached || caches.match('offline.html')))
      );
      return;
    }

    const fixedUrl = getFixedUrl(event.request, false);

    // Versioned static assets (?v=...): cache-first (busting is handled by asset_version).
    if (requestUrl.searchParams.has('v')) {
      event.respondWith(
        caches.match(event.request).then(cached => {
          if (cached) return cached;
          return fetch(fixedUrl).then(response => {
            if (shouldCacheResponse(event.request, response)) {
              const copy = response.clone();
              caches.open(RUNTIME).then(cache => cache.put(event.request, copy));
            }
            return response;
          });
        }).catch(_ => caches.match('offline.html'))
      );
      return;
    }

    // Other static assets: stale-while-revalidate without cache-bust query strings.
    const cached = caches.match(event.request);
    const fetched = fetch(fixedUrl);
    const fetchedCopy = fetched.then(resp => resp.clone());

    event.respondWith(
      Promise.race([fetched.catch(_ => cached), cached])
        .then(resp => resp || fetched)
        .catch(_ => caches.match('offline.html'))
    );

    event.waitUntil(
      Promise.all([fetchedCopy, caches.open(RUNTIME)])
        .then(([response, cache]) => shouldCacheResponse(event.request, response) && cache.put(event.request, response))
        .catch(_ => {/* eat any errors */})
    );
  }
});
