/*
 * One-time move from the old SnippetVault build to Kept.
 *
 * Phones that had the old app cached keep showing it, because the old page only
 * offered a "Reload" toast. When this service worker replaces an older one, it
 * reloads every open window once so they pick up the new build. The marker cache
 * makes sure this happens a single time; later updates use the in-app toast.
 */
const MARKER = "kept-migrated-v1";
let replacedOlder = false;

self.addEventListener("install", () => {
  replacedOlder = !!self.registration.active;
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    if (await caches.has(MARKER)) return;
    await caches.open(MARKER);
    if (!replacedOlder) return; // a first install: nothing old to replace
    await self.clients.claim();
    const windows = await self.clients.matchAll({ type: "window" });
    await Promise.all(windows.map((w) => w.navigate(w.url).catch(() => undefined)));
  })());
});
