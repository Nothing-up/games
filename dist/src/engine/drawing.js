/**
 * Children's own drawings in the games (28 November 2026). A child draws on white paper; a grown-up taps the camera
 * button and takes a photo of it (on a tablet the file picker offers the camera; on a computer, a picture file). The
 * paper is cut away (a flood fill of the light background from the photo's edges, so a white patch inside the drawing,
 * an eye say, stays), the drawing is trimmed and kept in this browser (IndexedDB) under the game and a slot, and the
 * game draws it in place of one of its own pictures. Nothing leaves the browser.
 *
 * Decoration only: a drawing never changes the rules, so plays replay the same with or without it. Open the picker
 * from inside the tap (Cartridge.titleTap, Instance.uiTap): browsers open file pickers only from a user gesture.
 */
const DB = 'games-drawings', STORE = 'drawings';
function openDb() {
    return new Promise((resolve) => {
        try {
            const req = indexedDB.open(DB, 1);
            req.onupgradeneeded = () => req.result.createObjectStore(STORE);
            req.onsuccess = () => resolve(req.result);
            req.onerror = () => resolve(null);
        }
        catch {
            resolve(null);
        }
    });
}
async function withStore(mode, f) {
    const db = await openDb();
    if (!db)
        return null;
    return new Promise((resolve) => {
        try {
            const req = f(db.transaction(STORE, mode).objectStore(STORE));
            req.onsuccess = () => resolve(req.result ?? null);
            req.onerror = () => resolve(null);
        }
        catch {
            resolve(null);
        }
    });
}
export const drawingSupported = () => typeof document !== 'undefined' && typeof indexedDB !== 'undefined';
/**
 * Open the camera or a picture file (call inside the tap). Resolves with the cut-out drawing, already saved under
 * game/slot, or null when nothing was picked or nothing could be found on the paper.
 */
export function pickDrawing(game, slot, maxSize = 512) {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.setAttribute('capture', 'environment');
        input.style.display = 'none';
        document.body.append(input);
        let settled = false;
        const finish = (v) => { if (settled)
            return; settled = true; input.remove(); resolve(v); };
        input.addEventListener('change', async () => {
            const file = input.files?.[0];
            if (!file) {
                finish(null);
                return;
            }
            try {
                const bmp = await createImageBitmap(file);
                const cut = cutOut(bmp, maxSize);
                bmp.close?.();
                if (cut)
                    await saveDrawing(game, slot, cut);
                finish(cut);
            }
            catch {
                finish(null);
            }
        });
        // a picker closed with nothing chosen: some browsers say so, others never do (the promise then just waits)
        input.addEventListener('cancel', () => finish(null));
        input.click();
    });
}
/**
 * Cut the paper away: everything light and joined to the photo's edges goes clear, the rest is the drawing, trimmed
 * to its box and scaled to fit `maxSize`. Null when almost nothing is left (a blank page).
 */
export function cutOut(src, maxSize = 512) {
    // work at a sensible size: a phone photo is huge
    const s = Math.min(1, 900 / Math.max(src.width, src.height));
    const w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(src, 0, 0, w, h);
    const img = g.getImageData(0, 0, w, h), d = img.data;
    // the paper's colour: the brightest of the four corners' averages (a shadow falls in one corner, not all)
    const sample = (x0, y0) => {
        let r = 0, gg = 0, b = 0, n = 0;
        for (let y = y0; y < y0 + 12 && y < h; y++)
            for (let x = x0; x < x0 + 12 && x < w; x++) {
                const i = (y * w + x) * 4;
                r += d[i];
                gg += d[i + 1];
                b += d[i + 2];
                n++;
            }
        return [r / n, gg / n, b / n];
    };
    const corners = [sample(0, 0), sample(w - 12, 0), sample(0, h - 12), sample(w - 12, h - 12)];
    const paper = corners.sort((a, b) => b[0] + b[1] + b[2] - (a[0] + a[1] + a[2]))[0];
    const lum = (i) => (d[i] + d[i + 1] + d[i + 2]) / 3;
    const pl = (paper[0] + paper[1] + paper[2]) / 3;
    // paper-like: light, and not far from the paper's colour (pencil grey and felt-tip colours are kept)
    const isPaper = (i) => lum(i) > pl - 60 && Math.abs(d[i] - paper[0]) + Math.abs(d[i + 1] - paper[1]) + Math.abs(d[i + 2] - paper[2]) < 110;
    const bg = new Uint8Array(w * h);
    const stack = [];
    const push = (x, y) => { const p = y * w + x; if (!bg[p] && isPaper(p * 4)) {
        bg[p] = 1;
        stack.push(p);
    } };
    for (let x = 0; x < w; x++) {
        push(x, 0);
        push(x, h - 1);
    }
    for (let y = 0; y < h; y++) {
        push(0, y);
        push(w - 1, y);
    }
    while (stack.length) {
        const p = stack.pop(), x = p % w, y = (p - x) / w;
        if (x > 0)
            push(x - 1, y);
        if (x < w - 1)
            push(x + 1, y);
        if (y > 0)
            push(x, y - 1);
        if (y < h - 1)
            push(x, y + 1);
    }
    let minX = w, minY = h, maxX = -1, maxY = -1, kept = 0;
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const p = y * w + x;
            if (bg[p]) {
                d[p * 4 + 3] = 0;
                continue;
            }
            // a soft edge: pixels beside the paper fade a little
            const edge = (x > 0 && bg[p - 1]) || (x < w - 1 && bg[p + 1]) || (y > 0 && bg[p - w]) || (y < h - 1 && bg[p + w]);
            if (edge)
                d[p * 4 + 3] = 150;
            kept++;
            if (x < minX)
                minX = x;
            if (x > maxX)
                maxX = x;
            if (y < minY)
                minY = y;
            if (y > maxY)
                maxY = y;
        }
    if (kept < w * h * 0.004 || maxX < 0)
        return null;
    g.putImageData(img, 0, 0);
    const bw = maxX - minX + 1, bh = maxY - minY + 1, k = Math.min(1, maxSize / Math.max(bw, bh));
    const out = document.createElement('canvas');
    out.width = Math.max(1, Math.round(bw * k));
    out.height = Math.max(1, Math.round(bh * k));
    out.getContext('2d').drawImage(c, minX, minY, bw, bh, 0, 0, out.width, out.height);
    return out;
}
async function saveDrawing(game, slot, c) {
    const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
    if (blob)
        await withStore('readwrite', (s) => s.put(blob, `${game}/${slot}`));
}
/** The drawings this browser holds for a game: slot -> picture. */
export async function loadDrawings(game) {
    const out = new Map();
    if (!drawingSupported())
        return out;
    const keys = (await withStore('readonly', (s) => s.getAllKeys())) || [];
    for (const k of keys) {
        const ks = String(k);
        if (!ks.startsWith(game + '/'))
            continue;
        const blob = await withStore('readonly', (s) => s.get(ks));
        if (blob)
            try {
                out.set(ks.slice(game.length + 1), await createImageBitmap(blob));
            }
            catch { /* unreadable */ }
    }
    return out;
}
export async function clearDrawing(game, slot) { await withStore('readwrite', (s) => s.delete(`${game}/${slot}`)); }
