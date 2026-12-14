/**
 * The games offline (28 November 2026): on the built site, the games' pages register a service worker
 * (public/play-sw.js) that keeps the game pages, their code, art, sounds and voices, so a tablet that has opened them
 * once can play them with no internet (in the car, say), and "Add to Home Screen" gives them an icon of their own
 * (public/play.webmanifest). Not on the dev server, where it would only get in the way of new code.
 */
export function offlineGames() {
  if (!import.meta.env.PROD || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  if (registered) return;
  registered = true;
  // the build's version (scripts/build-games.mjs) names the worker's cache: a new version replaces the kept files.
  // Offline, the list cannot be fetched, and the worker already there carries on.
  void fetch('/games/offline.json', { cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((list: { version?: string } | null) => {
      if (!list) return;
      const v = typeof list.version === 'string' && /^[\w-]+$/.test(list.version) ? `?v=${list.version}` : '';
      return navigator.serviceWorker.register(`/play-sw.js${v}`, { scope: '/' });
    })
    .catch(() => { /* no offline: the games still run */ });
}
let registered = false;
