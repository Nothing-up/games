/**
 * Keeping a child's things (28 November 2026). The gem jar, the sticker book, the bests, the drawings photographed
 * from paper, the recorded voices and the made levels all live in this one browser. A browser can clear them (Safari
 * clears a site's storage after weeks unused, unless it is on the home screen; a child-safe browser may clear it
 * whenever it likes), so a grown-up can save them all as one file and load them back, on this device or another.
 *
 * The played-games log (games.plays.*) is left out: it is large, and "Save my plays" already hands it over.
 */
/** localStorage keys that hold a child's things: the engine's and each game's own. */
const KEY_RE = /^(games\.(?!plays\.)|rockgiant\.|kraken\.|harbour\.)/;
/** IndexedDB stores that hold drawings and voices (engine/drawing.ts, engine/recorder.ts, kraken/roar.ts). */
const STORES = [['games-drawings', 'drawings'], ['games-voices', 'clips'], ['kraken-roar', 'roar']];
function openDb(name, store) {
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open(name, 1);
            req.onupgradeneeded = () => { if (!req.result.objectStoreNames.contains(store))
                req.result.createObjectStore(store); };
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        }
        catch {
            resolve(null);
        }
    });
}
function all(db, store) {
    return new Promise((resolve) => {
        try {
            const s = db.transaction(store, 'readonly').objectStore(store);
            const keys = s.getAllKeys(), vals = s.getAll();
            vals.onsuccess = () => resolve(keys.result.map((k, i) => [k, vals.result[i]]));
            vals.onerror = () => resolve([]);
        }
        catch {
            resolve([]);
        }
    });
}
const toDataUrl = (b) => new Promise((resolve) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => resolve(''); r.readAsDataURL(b); });
/** Everything worth keeping, as one object. */
export async function collectThings() {
    const local = {};
    try {
        for (let i = 0; i < localStorage.length; i++) {
            const k = localStorage.key(i);
            if (k && KEY_RE.test(k))
                local[k] = localStorage.getItem(k) ?? '';
        }
    }
    catch { /* no storage */ }
    const blobs = {};
    if (typeof indexedDB !== 'undefined') {
        for (const [name, store] of STORES) {
            const db = await openDb(name, store);
            if (!db)
                continue;
            const out = {};
            for (const [k, v] of await all(db, store))
                if (v instanceof Blob && typeof k === 'string') {
                    const u = await toDataUrl(v);
                    if (u)
                        out[k] = u;
                }
            db.close();
            if (Object.keys(out).length)
                blobs[`${name}/${store}`] = out;
        }
    }
    return { kind: 'nothing-up-things', v: 1, saved: new Date().toISOString(), local, blobs };
}
/** How many things are kept in this browser (keys plus drawings and voices). */
export async function countThings() {
    const t = await collectThings();
    return Object.keys(t.local).length + Object.values(t.blobs).reduce((n, b) => n + Object.keys(b).length, 0);
}
/** Download the file. */
export async function saveThings(name = `my-game-things-${new Date().toISOString().slice(0, 10)}.json`) {
    const t = await collectThings();
    const url = URL.createObjectURL(new Blob([JSON.stringify(t)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}
/** Load a saved file back in: its things are added to (and replace the same ones in) this browser. Returns how many. */
export async function loadThings(file) {
    const t = JSON.parse(await file.text());
    if (t.kind !== 'nothing-up-things' || t.v !== 1)
        throw new Error('That is not a saved game-things file.');
    let n = 0;
    for (const [k, v] of Object.entries(t.local || {})) {
        if (!KEY_RE.test(k) || typeof v !== 'string')
            continue;
        try {
            localStorage.setItem(k, v);
            n++;
        }
        catch { /* full */ }
    }
    for (const [where, items] of Object.entries(t.blobs || {})) {
        const pair = STORES.find(([d, s]) => `${d}/${s}` === where);
        if (!pair)
            continue;
        const db = await openDb(pair[0], pair[1]);
        if (!db)
            continue;
        for (const [k, url] of Object.entries(items)) {
            if (typeof url !== 'string' || !url.startsWith('data:'))
                continue;
            const blob = await (await fetch(url)).blob();
            await new Promise((resolve) => {
                try {
                    const req = db.transaction(pair[1], 'readwrite').objectStore(pair[1]).put(blob, k);
                    req.onsuccess = () => { n++; resolve(); };
                    req.onerror = () => resolve();
                }
                catch {
                    resolve();
                }
            });
        }
        db.close();
    }
    return n;
}
/** Safari on an iPhone or iPad, in a tab rather than from the home screen: the browser that clears storage unasked. */
export function safariTab() {
    if (typeof navigator === 'undefined')
        return false;
    const ua = navigator.userAgent;
    const apple = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    const safari = /Version\/[\d.]+.*Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    const app = (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches)
        || Boolean(navigator.standalone);
    return apple && safari && !app;
}
