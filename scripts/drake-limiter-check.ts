/**
 * Drake's World: write a throwaway page that checks the limiter (look-and-feel plan, phase 3). It mixes forty of
 * the recorded cannon inside two seconds, through the game's own output chain (view/audio.ts: the effects volume,
 * the master, the limiter and the soft clipper), renders it offline and reports the loudest sample before and after the limiter.
 *
 *   node scripts/drake-limiter-check.ts      # writes public/drake/limiter-check.html (delete it after)
 *
 * The page needs the dev server and the recordings in public/drake/sounds.
 */
import { writeFileSync } from 'node:fs';
import { CEILING, LIMITER } from '../src/drake/view/audio.ts';

const page = `<!doctype html><meta charset="utf-8"><title>Limiter check</title><pre id="out">rendering…</pre><script>
const L = ${JSON.stringify(LIMITER)}, CEIL = ${CEILING};
const SPREAD = Number(new URLSearchParams(location.search).get('spread') || 2);
(async () => {
  const m = await (await fetch('/drake/sounds/manifest.json')).json();
  const files = [...(m.sounds.cannon_large || []), ...(m.sounds.cannon_small || [])];
  const sr = 44100, ctx = new OfflineAudioContext(1, sr * 4, sr), raw = new OfflineAudioContext(1, sr * 4, sr);
  const bufs = await Promise.all(files.map(async (f) => ctx.decodeAudioData(await (await fetch('/drake/sounds/' + f)).arrayBuffer())));
  const chain = (c, limited) => {
    const sfx = c.createGain(); sfx.gain.value = 0.9; // the effects volume at its default
    const master = c.createGain(); master.gain.value = 0.9;
    sfx.connect(master);
    if (limited) {
      const lim = c.createDynamicsCompressor();
      lim.threshold.value = L.threshold; lim.knee.value = L.knee; lim.ratio.value = L.ratio; lim.attack.value = L.attack; lim.release.value = L.release;
      const clip = c.createWaveShaper(), n = 2049, k = new Float32Array(n);
      for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 4 - 2; k[i] = CEIL * Math.tanh(x / CEIL); }
      clip.curve = k; clip.oversample = '2x';
      master.connect(lim); lim.connect(clip); clip.connect(c.destination);
    } else master.connect(c.destination);
    return sfx;
  };
  const a = chain(ctx, true), b = chain(raw, false);
  // forty guns, each at the level the game gives a near cannon in the middle of the view, zoomed in
  for (let i = 0; i < 40; i++) {
    const at = Math.random() * SPREAD, buf = bufs[i % bufs.length], gain = 0.75 * (0.35 + 0.65) * (0.8 + 0.2 * 1.5);
    for (const [c, bus] of [[ctx, a], [raw, b]]) {
      const s = c.createBufferSource(); s.buffer = buf; const g = c.createGain(); g.gain.value = gain;
      s.connect(g); g.connect(bus); s.start(at);
    }
  }
  const peak = (r) => { const d = r.getChannelData(0); let p = 0; for (let i = 0; i < d.length; i++) p = Math.max(p, Math.abs(d[i])); return 20 * Math.log10(p); };
  const [lim, unl] = await Promise.all([ctx.startRendering(), raw.startRendering()]);
  document.getElementById('out').textContent = JSON.stringify({ takes: files.length, guns: 40, spreadSeconds: SPREAD, peakLimitedDb: +peak(lim).toFixed(2), peakUnlimitedDb: +peak(unl).toFixed(2) });
})().catch((e) => { document.getElementById('out').textContent = 'error: ' + e; });
</script>`;
writeFileSync(new URL('../public/drake/limiter-check.html', import.meta.url), page);
console.log('wrote public/drake/limiter-check.html');
