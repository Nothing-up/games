/**
 * Games from outside the house run in a sandboxed frame (27 November 2026), the way Drake's World runs for the chat
 * models: `sandbox="allow-scripts"` with no same-origin, and a page policy of `default-src 'none'`, so the game cannot
 * read the site's storage or cookies, call the API or fetch anything. It gets its bundle inline and talks to the page
 * only by postMessage: results (the page keeps the bests) and its height.
 *
 * Two halves: `bootSandbox` runs inside the frame (scripts/build-games.mjs bundles it with each cartridge into
 * public/games/<id>/sandbox.js); `mountSandboxed` runs on the page.
 */
import { bestKey, mountGame, type GameResult } from './host.ts';
import type { Cartridge } from './types.ts';

/** Inside the frame. */
export function bootSandbox(cart: Cartridge) {
  const root = document.getElementById('game')!;
  const best = (window as unknown as { __GAME_BEST?: number | null }).__GAME_BEST ?? null;
  mountGame(cart, root, { sandboxed: true, voiceBase: null, best });
  const tell = () => { try { window.parent.postMessage({ gameHeight: document.documentElement.scrollHeight }, '*'); } catch { /* no parent */ } };
  new ResizeObserver(tell).observe(document.body);
  tell();
}

/** On the page: fetch the game's bundle and run it in a sandboxed frame inside `root`. */
export async function mountSandboxed(id: string, root: HTMLElement): Promise<() => void> {
  const r = await fetch(`/games/${id}/sandbox.js`, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`no sandbox bundle for ${id} (pnpm run games)`);
  const js = (await r.text()).replace(/<\/script/gi, '<\\/script');
  let best: number | null = null;
  try { best = Number(localStorage.getItem(bestKey(id))) || null; } catch { /* private window */ }
  const frame = document.createElement('iframe');
  frame.setAttribute('sandbox', 'allow-scripts');
  frame.setAttribute('allow', 'fullscreen; gamepad; autoplay');
  frame.title = `${id}: a game in a sandbox`;
  frame.style.cssText = 'display:block;width:100%;border:0;min-height:300px;background:transparent';
  frame.srcdoc = `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src data: blob:">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>/* the frame is sized to the game, so the host's 100vh-based width would shrink both: full width instead */
html,body{margin:0;background:transparent;color:#eee;font:14px system-ui,sans-serif}.gh-btn{background:#2a2030;color:#f3e6c8;border:1px solid #6a5a40;border-radius:8px;padding:6px 12px;font:600 13px system-ui}html body .gh{max-width:none}</style>
</head><body><div id="game"></div><script>window.__GAME_BEST=${JSON.stringify(best)};</script><script>${js}</script></body></html>`;
  const onMsg = (e: MessageEvent) => {
    if (e.source !== frame.contentWindow || !e.data || typeof e.data !== 'object') return;
    const d = e.data as { gameHeight?: number; gameResult?: GameResult };
    if (typeof d.gameHeight === 'number' && d.gameHeight > 0 && d.gameHeight < 5000) frame.style.height = `${Math.ceil(d.gameHeight)}px`;
    const res = d.gameResult;
    if (res && res.game === id && typeof res.best === 'number' && Number.isFinite(res.best)) {
      try { localStorage.setItem(bestKey(id), String(res.best)); } catch { /* private window */ }
    }
  };
  window.addEventListener('message', onMsg);
  root.innerHTML = '';
  root.append(frame);
  return () => { window.removeEventListener('message', onMsg); frame.remove(); };
}
