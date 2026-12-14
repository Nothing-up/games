/**
 * Pure SVG 4-Pillar Sovereignty Trajectory sparkline renderer for the Endgame Debrief modal.
 * Zero DOM dependencies — unit-testable in Node.
 */
import type { RoundSnapshot } from '../sim/history.ts';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

export function renderDebriefChartSvg(history: RoundSnapshot[], gwGoal = 1.0): string {
  if (history.length === 0) return '';
  const W = 540;
  const H = 148;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 24;
  const iw = W - padL - padR;
  const ih = H - padT - padB;

  const n = Math.max(1, history.length - 1);
  const xAt = (i: number) => padL + (history.length === 1 ? iw / 2 : (i / n) * iw);
  const yPct = (pct: number) => padT + ih - (Math.max(0, Math.min(100, pct)) / 100) * ih;

  const polyline = (vals: number[]) =>
    vals
      .map((v, i) => `${i === 0 ? 'M' : 'L'}${xAt(i).toFixed(1)},${yPct(v).toFixed(1)}`)
      .join(' ');

  const gwSeries = history.map((h) => Math.min(100, (h.sovereignGw / Math.max(0.1, gwGoal)) * 100));
  const cleanSeries = history.map((h) => h.cleanGridPct);
  const usDepSeries = history.map((h) => h.usDependency);
  const consentSeries = history.map((h) => h.consentIntegrity);

  const gridLines = [0, 25, 50, 75, 100]
    .map((pct) => {
      const y = yPct(pct);
      return `<line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="rgba(201,161,90,0.14)" stroke-width="0.8" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#8d8370" font-size="8.5" font-family="ui-monospace, Menlo, monospace">${pct}%</text>`;
    })
    .join('');

  const xLabels = history
    .filter((_, i) => i === 0 || i === history.length - 1 || i % Math.max(1, Math.ceil(history.length / 6)) === 0)
    .map((h) => {
      const idx = history.indexOf(h);
      return `<text x="${xAt(idx).toFixed(1)}" y="${H - 7}" text-anchor="middle" fill="#a69a84" font-size="8.5" font-family="ui-monospace, Menlo, monospace">R${h.round}</text>`;
    })
    .join('');

  const lastIdx = history.length - 1;
  const endDot = (vals: number[], color: string) =>
    `<circle cx="${xAt(lastIdx).toFixed(1)}" cy="${yPct(vals[lastIdx]).toFixed(1)}" r="3.2" fill="${color}" stroke="#0b131e" stroke-width="1.2" />`;

  return `
  <div class="debrief-chart-wrap">
    <div class="debrief-legend">
      <span><i style="background:#38bdf8"></i>Sovereign GW (${gwGoal.toFixed(1)} GW = 100%)</span>
      <span><i style="background:#4ade80"></i>Clean Grid %</span>
      <span><i style="background:#f87171"></i>US Dep % (Goal ≤20%)</span>
      <span><i style="background:#f5c469"></i>Consent %</span>
    </div>
    <svg class="debrief-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sovereignty Trajectory Chart across Rounds 1 to ${history[lastIdx].round}">
      <rect x="0" y="0" width="${W}" height="${H}" rx="8" fill="rgba(7,13,21,0.72)" stroke="rgba(201,161,90,0.32)" />
      ${gridLines}
      <line x1="${padL}" y1="${yPct(20).toFixed(1)}" x2="${W - padR}" y2="${yPct(20).toFixed(1)}" stroke="rgba(248,113,113,0.38)" stroke-dasharray="3 3" stroke-width="1" />
      <path d="${polyline(consentSeries)}" fill="none" stroke="#f5c469" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" opacity="0.85" />
      <path d="${polyline(cleanSeries)}" fill="none" stroke="#4ade80" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${polyline(usDepSeries)}" fill="none" stroke="#f87171" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" />
      <path d="${polyline(gwSeries)}" fill="none" stroke="#38bdf8" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" />
      ${endDot(consentSeries, '#f5c469')}
      ${endDot(cleanSeries, '#4ade80')}
      ${endDot(usDepSeries, '#f87171')}
      ${endDot(gwSeries, '#38bdf8')}
      ${xLabels}
    </svg>
    <div class="debrief-caption">Rounds 1–${esc(String(history[lastIdx].round))} · Peak Sovereign Compute ${Math.max(...history.map((h) => h.sovereignGw)).toFixed(2)} GW · Lowest US Dependency ${Math.min(...history.map((h) => h.usDependency))}%</div>
  </div>`;
}
