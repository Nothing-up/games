/**
 * Your own roar for Inky (27 November 2026). A grown-up taps the microphone on the title screen, the child roars for
 * up to two and a half seconds, and from then on Inky roars in that voice: pitched down, roughened and given a
 * cave echo so it sounds like a sea monster, and layered over the made-up roar so it is never thin.
 *
 * The recording stays in this browser (IndexedDB) and goes nowhere else. With no microphone, no permission or no
 * storage, Inky keeps the made-up roar.
 */
const DB = 'kraken-roar', STORE = 'roar', KEY = 'mine';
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
export const roarSupported = () => typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';
/** The saved recording, decoded and trimmed, or null. */
export async function loadRoar(ctx) {
    const blob = await withStore('readonly', (s) => s.get(KEY));
    if (!blob)
        return null;
    try {
        return trim(ctx, await ctx.decodeAudioData(await blob.arrayBuffer()));
    }
    catch {
        return null;
    }
}
export async function clearRoar() { await withStore('readwrite', (s) => s.delete(KEY)); }
/**
 * Record from the microphone for up to `ms`, save it, and return it decoded and trimmed. `onLevel` gets the live
 * loudness (0 to 1) for a meter. Throws when the microphone is refused.
 */
export async function recordRoar(ctx, ms = 2500, onLevel) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: true } });
    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => { if (e.data.size)
        chunks.push(e.data); };
    // a level meter, so the child can see the roar going in
    const src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
    an.fftSize = 512;
    src.connect(an);
    const data = new Uint8Array(an.fftSize);
    let raf = 0;
    const meter = () => {
        an.getByteTimeDomainData(data);
        let peak = 0;
        for (const v of data)
            peak = Math.max(peak, Math.abs(v - 128) / 128);
        onLevel?.(peak);
        raf = requestAnimationFrame(meter);
    };
    meter();
    const done = new Promise((resolve) => { rec.onstop = () => resolve(); });
    rec.start();
    await new Promise((r) => setTimeout(r, ms));
    rec.stop();
    await done;
    cancelAnimationFrame(raf);
    src.disconnect();
    for (const t of stream.getTracks())
        t.stop();
    const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
    await withStore('readwrite', (s) => s.put(blob, KEY));
    try {
        return trim(ctx, await ctx.decodeAudioData(await blob.arrayBuffer()));
    }
    catch {
        return null;
    }
}
/** Cut the silence before and after the roar, and bring its loudest point to full scale. */
function trim(ctx, b) {
    const d = b.getChannelData(0);
    let peak = 0;
    for (const v of d)
        peak = Math.max(peak, Math.abs(v));
    if (peak < 0.02)
        return null; // nothing was said
    const gate = peak * 0.08;
    let a = 0, z = d.length - 1;
    while (a < d.length && Math.abs(d[a]) < gate)
        a++;
    while (z > a && Math.abs(d[z]) < gate)
        z--;
    a = Math.max(0, a - Math.round(b.sampleRate * 0.02));
    z = Math.min(d.length - 1, z + Math.round(b.sampleRate * 0.15));
    const out = ctx.createBuffer(1, z - a + 1, b.sampleRate);
    const o = out.getChannelData(0), gain = 0.95 / peak;
    for (let i = a; i <= z; i++)
        o[i - a] = d[i] * gain;
    return out;
}
/**
 * Play the recorded roar as a sea monster: down a few semitones, through a soft drive and a low-pass, with a short
 * cave echo. Returns how long it lasts, in seconds.
 */
export function playMonsterRoar(ctx, dest, buf, gain = 1) {
    const t = ctx.currentTime;
    const rate = 0.72;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.playbackRate.value = rate;
    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) {
        const x = i / 512 - 1;
        curve[i] = Math.tanh(x * 2.2);
    }
    shaper.curve = curve;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 2600;
    const low = ctx.createBiquadFilter();
    low.type = 'lowshelf';
    low.frequency.value = 220;
    low.gain.value = 8;
    const g = ctx.createGain();
    g.gain.value = gain;
    const echo = ctx.createDelay(1);
    echo.delayTime.value = 0.17;
    const fb = ctx.createGain();
    fb.gain.value = 0.32;
    const wet = ctx.createGain();
    wet.gain.value = 0.4;
    s.connect(shaper).connect(lp).connect(low).connect(g);
    g.connect(dest);
    g.connect(echo);
    echo.connect(fb).connect(echo);
    echo.connect(wet).connect(dest);
    s.start(t);
    const len = buf.duration / rate;
    s.stop(t + len + 0.05);
    return len;
}
