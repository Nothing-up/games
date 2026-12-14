/**
 * Civilization VII-inspired Cartographic Australia Domestic Grid SVG Map.
 * Layered sunlit desert/coastal topography, turquoise continental shelf bathymetry,
 * subtle engraved stipple grain, ornate compass rose, animated PPA flows, and crisp vector pins.
 */
import {
  AU_CITY_DC_PINS,
  AU_MAP_NODES,
  AU_PPA_LINES,
  AU_ZOOM_VIEWBOXES,
  type AuMapFilter,
  type AuMapNode,
  type AuZoomPreset,
} from '../sim/auGrid.ts';
import { AU_DC_BY_ID } from '../sim/auDatacentres.ts';
import { canBuildDataCentre, canBuildEnergy, unallocatedCleanGw } from '../sim/deals.ts';
import type { WorldState } from '../sim/types.ts';

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

// Real Australia mainland + Tasmania geometry projected from world-atlas/countries-110m.json
const REAL_AU_PATH =
  'M787.4,454.6 L798.2,455.5 L799.5,471.4 L793.3,476.0 L791.4,486.8 L785.1,483.1 L772.5,492.4 L768.8,491.7 L757.6,491.3 L746.4,479.9 L744.0,471.0 L733.5,459.4 L734.0,453.2 L745.8,454.4 L763.4,459.0 L773.2,457.2 L787.4,454.6 Z M396.6,339.7 L377.4,346.6 L361.7,349.7 L358.2,356.7 L351.5,362.1 L336.1,362.5 L324.7,363.6 L308.7,361.2 L295.7,362.7 L283.2,363.3 L272.4,370.4 L267.1,369.8 L258.0,373.6 L249.3,377.8 L236.0,377.3 L223.9,377.3 L204.6,368.8 L194.9,366.2 L195.3,358.6 L204.3,356.7 L207.4,353.7 L206.7,348.9 L208.9,339.6 L206.9,331.7 L197.3,318.1 L194.4,310.5 L195.2,302.9 L187.9,294.2 L187.5,290.3 L179.4,284.9 L177.1,274.5 L166.8,263.9 L164.3,258.2 L172.2,264.0 L166.2,251.6 L175.1,255.4 L180.5,260.6 L180.2,253.8 L171.2,243.2 L169.5,239.0 L165.3,235.0 L167.3,227.3 L170.9,224.0 L173.4,217.3 L171.5,209.5 L179.0,199.9 L180.3,210.1 L188.0,200.9 L202.7,196.4 L211.6,190.7 L225.5,185.8 L233.7,184.7 L238.7,186.4 L253.0,181.4 L264.0,179.9 L266.7,177.0 L271.6,175.8 L281.6,176.1 L300.6,172.2 L310.5,166.2 L315.1,159.1 L325.8,152.3 L326.6,147.0 L327.1,139.7 L339.7,128.3 L347.4,139.9 L355.2,137.2 L348.7,130.9 L354.4,124.4 L362.3,127.3 L364.6,117.1 L374.5,110.5 L378.9,105.3 L388.0,103.0 L388.3,99.3 L396.2,100.8 L396.6,97.5 L404.5,95.5 L413.3,93.7 L426.7,99.9 L436.8,107.8 L448.1,107.9 L459.6,109.1 L455.8,101.8 L464.5,91.1 L472.7,87.6 L469.8,84.2 L477.7,76.6 L488.7,71.9 L498.0,73.5 L513.3,71.0 L512.9,64.1 L499.6,59.7 L509.3,57.8 L521.3,61.1 L530.9,66.6 L546.2,70.0 L551.4,68.6 L562.6,72.8 L573.2,68.9 L580.1,70.1 L584.3,67.5 L592.6,74.1 L587.8,81.3 L580.9,86.7 L574.6,87.1 L576.7,92.5 L571.4,99.2 L565.0,105.7 L566.3,109.5 L580.7,116.9 L594.7,121.2 L604.0,125.8 L617.1,133.7 L622.2,133.7 L631.7,137.1 L634.5,141.3 L651.8,145.8 L663.8,141.2 L667.4,134.0 L671.0,128.1 L673.2,120.8 L678.8,110.1 L676.2,103.7 L677.6,99.8 L675.5,92.1 L677.9,82.1 L681.3,79.3 L678.5,74.9 L682.9,67.8 L686.3,60.4 L686.8,56.6 L693.6,51.6 L698.6,58.2 L699.9,66.5 L704.5,68.2 L705.2,73.8 L711.8,80.6 L713.1,88.2 L712.5,93.0 L719.0,103.5 L730.7,98.5 L736.7,104.1 L745.4,109.3 L743.5,115.3 L747.4,126.7 L750.2,133.4 L754.7,135.0 L759.6,146.5 L757.9,153.4 L763.8,162.5 L783.4,169.5 L796.3,175.8 L808.4,181.6 L806.0,184.9 L816.4,193.3 L823.4,207.7 L830.7,204.8 L838.1,210.6 L842.5,208.5 L845.6,222.7 L858.5,230.9 L866.9,236.0 L881.1,246.8 L886.2,257.6 L886.7,265.2 L885.4,273.5 L894.0,284.8 L893.0,296.7 L889.9,302.9 L885.0,314.8 L885.3,322.5 L881.8,332.0 L873.7,344.2 L860.3,350.8 L853.7,361.1 L847.6,367.8 L842.2,379.3 L835.3,386.0 L830.7,396.0 L828.3,405.2 L829.3,409.4 L818.9,414.0 L798.6,414.5 L781.8,420.0 L773.5,425.2 L762.5,430.9 L747.5,425.0 L736.4,422.7 L739.2,415.7 L729.3,418.2 L713.4,427.9 L697.7,424.3 L687.4,422.2 L677.0,421.2 L659.5,417.3 L647.8,409.1 L644.4,398.9 L640.2,392.2 L631.3,386.8 L613.8,385.2 L619.8,378.7 L615.4,368.8 L606.5,378.0 L590.4,380.5 L599.9,373.1 L602.7,365.3 L609.6,358.8 L608.2,348.9 L593.4,360.3 L582.1,364.9 L575.2,375.5 L561.0,370.0 L561.6,362.9 L550.2,353.2 L540.6,348.2 L544.0,345.1 L520.8,337.0 L508.0,336.6 L490.6,330.1 L458.1,331.4 L434.6,336.2 L413.9,340.6 L396.6,339.7 Z';

const STATE_BORDERS = [
  'M448,108 L448,332',
  'M448,256 L666,256',
  'M612,135 L612,256',
  'M666,256 L666,418',
  'M666,298 L890,285',
  'M666,368 L740,382 L826,406',
];

function pinIcon(node: AuMapNode, active: boolean, stressed: boolean): string {
  if (node.kind === 'substation') {
    const fill = stressed ? '#5e1717' : '#0f2b23';
    const stroke = stressed ? '#f87171' : '#4ade80';
    return `
      <polygon points="0,-10 9,-5 9,5 0,10 -9,5 -9,-5" fill="${fill}" stroke="${stroke}" stroke-width="1.6" />
      <path d="M1.5,-5.5 L-3,0.5 L0.5,0.5 L-1.5,5.5 L3.5,-0.5 L0,-0.5 Z" fill="${stressed ? '#fecaca' : '#86efac'}" />
    `;
  }
  if (node.kind === 'clean_gen') {
    const fill = active ? '#14532d' : '#261e12';
    const stroke = active ? '#4ade80' : '#f5c469';
    return `
      <circle r="10.5" fill="${fill}" stroke="${stroke}" stroke-width="${active ? '2' : '1.4'}" ${active ? '' : 'stroke-dasharray="3 2"'} />
      <circle r="3.6" fill="${active ? '#86efac' : '#fde68a'}" />
      <g stroke="${active ? '#86efac' : '#fde68a'}" stroke-width="1.2">
        <line x1="0" y1="-7.2" x2="0" y2="-5.2" /><line x1="0" y1="5.2" x2="0" y2="7.2" />
        <line x1="-7.2" y1="0" x2="-5.2" y2="0" /><line x1="5.2" y1="0" x2="7.2" y2="0" />
      </g>
    `;
  }
  if (node.kind === 'local_dc') {
    const fill = active ? '#0c4a6e' : '#122233';
    const stroke = active ? '#4ade80' : '#38bdf8';
    return `
      <rect x="-10" y="-10" width="20" height="20" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${active ? '2' : '1.5'}" />
      <rect x="-6" y="-5.5" width="12" height="2.8" rx="1" fill="${active ? '#86efac' : '#7dd3fc'}" />
      <rect x="-6" y="-1.4" width="12" height="2.8" rx="1" fill="${active ? '#86efac' : '#7dd3fc'}" />
      <rect x="-6" y="2.7" width="12" height="2.8" rx="1" fill="${active ? '#4ade80' : '#38bdf8'}" />
    `;
  }
  if (node.kind === 'hyperscaler') {
    const fill = active ? '#7f1d1d' : '#29171a';
    const stroke = active ? '#f87171' : '#8d5b5b';
    return `
      <rect x="-10" y="-10" width="20" height="20" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="${active ? '2' : '1.2'}" />
      <rect x="-6" y="-5.5" width="12" height="2.8" rx="1" fill="${active ? '#fca5a5' : '#9c6e6e'}" />
      <rect x="-6" y="-1.4" width="12" height="2.8" rx="1" fill="${active ? '#fca5a5' : '#9c6e6e'}" />
      <rect x="-6" y="2.7" width="12" height="2.8" rx="1" fill="${active ? '#f87171' : '#7c5555'}" />
    `;
  }
  const fill = stressed ? '#7f1d1d' : '#26201a';
  const stroke = stressed ? '#f87171' : '#b8a68a';
  return `
    <rect x="-10" y="-8.5" width="20" height="17" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="1.5" />
    <path d="M-5.5,4.5 L-5.5,-1.5 L-1.5,-1.5 L-1.5,4.5 M1.5,4.5 L1.5,-4 L5.5,-4 L5.5,4.5" fill="none" stroke="${stressed ? '#fecaca' : '#e0d1b8'}" stroke-width="1.7" />
  `;
}

function labelCoords(pos: AuMapNode['labelPos']): { x: number; y: number; anchor: string } {
  switch (pos) {
    case 'top': return { x: 0, y: -15, anchor: 'middle' };
    case 'bottom': return { x: 0, y: 21, anchor: 'middle' };
    case 'left': return { x: -15, y: 3, anchor: 'end' };
    case 'right': return { x: 15, y: 3, anchor: 'start' };
  }
}

const CITY_MARKERS = [
  { name: 'SOUTH EAST QLD', sub: 'Brisbane · Sunshine Coast Subsea · Gold Coast', x: 870, y: 268, r: 22 },
  { name: 'SYDNEY METRO', sub: 'Kemps Creek · Eastern Creek · Artarmon', x: 844, y: 344, r: 22 },
  { name: 'MELBOURNE WEST', sub: 'Footscray · Truganina · Derrimut', x: 722, y: 418, r: 22 },
  { name: 'CANBERRA · ACT', sub: 'Acton (NCI) · Hume (CDC)', x: 814, y: 393, r: 16 },
  { name: 'PERTH METRO', sub: 'Kensington (Pawsey) · East Perth', x: 214, y: 338, r: 18 },
  { name: 'ADELAIDE METRO', sub: 'Mawson Lakes · Lot Fourteen', x: 622, y: 378, r: 16 },
  { name: 'TASMANIA · BELL BAY', sub: 'Launceston · 100% Hydro Immersion', x: 770, y: 468, r: 16 },
];

export function renderAuDynamicInner(
  state: WorldState,
  zoom: AuZoomPreset = 'all',
  selectedAuId: string | null = null,
  customVb?: { x: number; y: number; w: number; h: number } | null,
  mapFilter: AuMapFilter = 'all',
  selectedDcPinId: string | null = null,
): string {
  const { au } = state;
  const freeClean = unallocatedCleanGw(au);
  const usAccepted = state.tally.offersAccepted > 0;
  const gridStressed = usAccepted || freeClean < 0 || au.gridStability < 55;
  const coalRetiring = au.energyBuilt.length >= 1 && !usAccepted;
  const vb = customVb || AU_ZOOM_VIEWBOXES[zoom];
  const byId = new Map(AU_MAP_NODES.map((n) => [n.id, n]));
  const isCityView = vb.w < 340;
  const pinScale = Math.max(0.42, Math.min(1, vb.w / 720));

  const linesHtml =
    mapFilter === 'dcs'
      ? ''
      : AU_PPA_LINES.map((line) => {
          const a = byId.get(line.from);
          const b = byId.get(line.to);
          if (!a || !b) return '';

          if (line.kind === 'hyperscaler_drain') {
            if (!usAccepted) {
              return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#f87171" stroke-width="1" stroke-opacity="0.22" stroke-dasharray="3 5" />`;
            }
            return `
        <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#f87171" stroke-width="3.6" stroke-opacity="0.34" />
        <line class="flow-drain" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#f87171" stroke-width="2.2" stroke-dasharray="7 7" />
      `;
          }
          if (line.kind === 'coal_backup') {
            if (usAccepted) {
              return `<line class="flow-drain" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#fb923c" stroke-width="2.2" stroke-dasharray="6 6" />`;
            }
            return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#d4b16a" stroke-width="1.1" stroke-opacity="${coalRetiring ? 0.12 : 0.35}" stroke-dasharray="3 4" />`;
          }
          const genBuilt = a.energyId ? au.energyBuilt.includes(a.energyId) : false;
          const dcBuilt = b.dcId ? au.datacentresBuilt.includes(b.dcId) : false;
          const lit = genBuilt || dcBuilt;
          if (!lit) {
            return `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#38bdf8" stroke-width="1" stroke-opacity="0.2" stroke-dasharray="3 6" />`;
          }
          return `
      <line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#4ade80" stroke-width="3.4" stroke-opacity="0.26" />
      <line class="flow-clean" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="#4ade80" stroke-width="1.9" stroke-dasharray="7 7" />
    `;
        }).join('');

  const cityRingsHtml = isCityView
    ? CITY_MARKERS.map(
        (c) => `
      <g pointer-events="none" opacity="0.82">
        <circle cx="${c.x}" cy="${c.y}" r="${c.r}" fill="rgba(56,189,248,0.06)" stroke="#38bdf8" stroke-opacity="0.38" stroke-width="0.7" stroke-dasharray="2.5 2" />
        <circle cx="${c.x}" cy="${c.y}" r="${(c.r * 0.55).toFixed(1)}" fill="none" stroke="#e5c178" stroke-opacity="0.25" stroke-width="0.5" />
        <text x="${c.x}" y="${c.y - c.r - 4}" text-anchor="middle" fill="#f5c469" font-size="4.4" font-weight="700" letter-spacing="0.9" paint-order="stroke" stroke="#070f19" stroke-width="1.6">${esc(c.name)}</text>
        <text x="${c.x}" y="${c.y - c.r + 1.2}" text-anchor="middle" fill="#a69a84" font-size="3.0" paint-order="stroke" stroke="#070f19" stroke-width="1.2">${esc(c.sub)}</text>
      </g>`,
      ).join('')
    : '';

  const nodesHtml =
    mapFilter === 'dcs'
      ? AU_CITY_DC_PINS.map((pin) => {
          const dc = AU_DC_BY_ID[pin.dcRegistryId];
          if (!dc) return '';
          const isForeign = dc.ownership === 'foreign_us_cloud_act';
          const isBuilt = Boolean(dc.gameDcId && au.datacentresBuilt.includes(dc.gameDcId));
          const isSel = selectedDcPinId === dc.id;
          const lp = labelCoords(pin.labelPos);
          const fill = isForeign ? '#5c181d' : isBuilt ? '#14532d' : '#0f2b40';
          const stroke = isForeign ? '#f87171' : isBuilt ? '#4ade80' : '#38bdf8';
          const barColor = isForeign ? '#fca5a5' : isBuilt ? '#86efac' : '#7dd3fc';
          const lblColor = isForeign ? '#fecaca' : isBuilt ? '#86efac' : '#e0f2fe';
          const showSub = isCityView || isSel;
          return `
      <g class="au-node clickable${isSel ? ' sel' : ''}" transform="translate(${pin.x}, ${pin.y}) scale(${pinScale.toFixed(2)})" data-dc-pin="${dc.id}" role="button" tabindex="0" aria-label="${esc(dc.name)} (${dc.capacityMw.value} MW, ${dc.tflopsPerW.value} TF/W)">
        ${isSel ? `<circle r="17" fill="none" stroke="#ffffff" stroke-opacity="0.85" stroke-width="1.4" stroke-dasharray="3 2" />` : ''}
        <circle r="16" fill="transparent" />
        <rect x="-10" y="-10" width="20" height="20" rx="5" fill="${fill}" stroke="${stroke}" stroke-width="${isSel ? '2.2' : '1.6'}" />
        <rect x="-6" y="-5.5" width="12" height="2.8" rx="1" fill="${barColor}" />
        <rect x="-6" y="-1.4" width="12" height="2.8" rx="1" fill="${barColor}" />
        <rect x="-6" y="2.7" width="12" height="2.8" rx="1" fill="${stroke}" />
        <text x="${lp.x}" y="${lp.y}" text-anchor="${lp.anchor}" fill="${lblColor}" font-size="${isCityView ? '9.2' : '8.8'}" font-weight="700" paint-order="stroke" stroke="#08101a" stroke-width="2.8" stroke-linejoin="round">${esc(pin.short)}</text>
        ${showSub ? `<text x="${lp.x}" y="${lp.y + 9.5}" text-anchor="${lp.anchor}" fill="#f5c469" font-size="7.2" font-weight="600" font-family="ui-monospace, Menlo, monospace" paint-order="stroke" stroke="#08101a" stroke-width="2.2">${dc.capacityMw.value}MW · ${dc.tflopsPerW.value.toFixed(1)} TF/W</text>` : ''}
      </g>`;
        }).join('')
      : AU_MAP_NODES.map((n) => {
          const isBuiltEnergy = Boolean(n.energyId && au.energyBuilt.includes(n.energyId));
          const isBuiltDc = Boolean(n.dcId && au.datacentresBuilt.includes(n.dcId));
          const qItem = au.constructionQueue.find(
            (q) =>
              (n.energyId && q.kind === 'energy' && q.id === n.energyId) ||
              (n.dcId && q.kind === 'datacentre' && q.id === n.dcId),
          );
          const readyEnergy = Boolean(n.energyId && !isBuiltEnergy && !qItem && !canBuildEnergy(au, n.energyId));
          const readyDc = Boolean(n.dcId && !isBuiltDc && !qItem && !canBuildDataCentre(au, n.dcId));
          const active = isBuiltEnergy || isBuiltDc || (n.kind === 'hyperscaler' && usAccepted);
          const stressed = (n.kind === 'substation' && gridStressed) || (n.kind === 'coal' && usAccepted);
          const isSel = selectedAuId === n.id;
          const lp = labelCoords(n.labelPos);

          let labelColor = '#efe4ce';
          if (stressed) labelColor = '#fca5a5';
          else if (qItem) labelColor = '#fde68a';
          else if (isBuiltEnergy || isBuiltDc || (n.kind === 'coal' && coalRetiring)) labelColor = '#86efac';
          else if (readyDc) labelColor = '#7dd3fc';
          else if (readyEnergy) labelColor = '#fde68a';

          // Sculpted radial construction progress ring around building nodes
          const qRingSvg = qItem
            ? (() => {
                const frac = Math.max(0.15, Math.min(1, (qItem.totalRounds - qItem.roundsLeft + 0.5) / Math.max(1, qItem.totalRounds)));
                const circ = 2 * Math.PI * 14;
                const offset = circ * (1 - frac);
                return `
                  <circle r="14" fill="none" stroke="rgba(245,196,105,0.22)" stroke-width="2.4" />
                  <circle r="14" fill="none" stroke="#f5c469" stroke-width="2.4" stroke-linecap="round"
                    stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" transform="rotate(-90)" />
                  <rect x="6" y="-17" width="21" height="11" rx="5.5" fill="#78350f" stroke="#f5c469" stroke-width="0.9" />
                  <text x="16.5" y="-9.2" text-anchor="middle" fill="#fef3c7" font-size="6.8" font-weight="700" font-family="ui-monospace, Menlo, monospace">${qItem.roundsLeft}Y</text>
                `;
              })()
            : '';

          return `
      <g class="au-node clickable${isSel ? ' sel' : ''}" transform="translate(${n.x}, ${n.y}) scale(${pinScale.toFixed(2)})" data-au-id="${n.id}" role="button" tabindex="0" aria-label="${esc(n.label)} (${esc(n.suburb)})">
        ${readyEnergy || readyDc ? `<circle class="pulse-ring" r="15" fill="none" stroke="${readyDc ? '#38bdf8' : '#f5c469'}" stroke-width="1.4" />` : ''}
        ${stressed ? `<circle class="pulse-ring-bad" r="15" fill="none" stroke="#f87171" stroke-width="1.5" />` : ''}
        ${isSel ? `<circle r="17" fill="none" stroke="#ffffff" stroke-opacity="0.78" stroke-width="1.2" stroke-dasharray="3 2" />` : ''}
        <circle r="16" fill="transparent" />
        ${pinIcon(n, active, stressed)}
        ${qRingSvg}
        <text x="${lp.x}" y="${lp.y}" text-anchor="${lp.anchor}" fill="${labelColor}" font-size="9.2" font-weight="700" paint-order="stroke" stroke="#08101a" stroke-width="2.6" stroke-linejoin="round">${esc(n.short)}</text>
      </g>
    `;
        }).join('');

  return `
    <g pointer-events="none">${cityRingsHtml}</g>
    <g pointer-events="none">${linesHtml}</g>
    <g>${nodesHtml}</g>
  `;
}

export function renderAuGridSvg(
  state: WorldState,
  zoom: AuZoomPreset = 'all',
  selectedAuId: string | null = null,
  customVb?: { x: number; y: number; w: number; h: number } | null,
  mapFilter: AuMapFilter = 'all',
  selectedDcPinId: string | null = null,
): string {
  const vb = customVb || AU_ZOOM_VIEWBOXES[zoom];
  return `
  <svg id="board-svg" data-map-kind="au" viewBox="${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}" role="img" aria-label="Australia Sovereign Grid & Suburb Map">
    <defs>
      <!-- Deep sunlit Civ VII ocean radial -->
      <radialGradient id="au-ocean" cx="54%" cy="46%" r="68%">
        <stop offset="0%" stop-color="#193347" />
        <stop offset="52%" stop-color="#0f2030" />
        <stop offset="100%" stop-color="#070f19" />
      </radialGradient>
      <!-- Warm ochre interior fading to deep coastal eucalyptus green -->
      <radialGradient id="au-terrain" cx="46%" cy="50%" r="54%">
        <stop offset="0%" stop-color="#4e3b27" />
        <stop offset="48%" stop-color="#35392a" />
        <stop offset="82%" stop-color="#1e352b" />
        <stop offset="100%" stop-color="#172c26" />
      </radialGradient>
      <!-- Turquoise continental shelf bathymetry glow -->
      <filter id="shelf-glow" x="-12%" y="-12%" width="124%" height="124%">
        <feDropShadow dx="0" dy="0" stdDeviation="11" flood-color="#22d3ee" flood-opacity="0.22" />
        <feDropShadow dx="0" dy="2" stdDeviation="3" flood-color="#04080e" flood-opacity="0.55" />
      </filter>
      <!-- Subtle cartographic parchment grain -->
      <filter id="map-grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="2" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
      <clipPath id="au-clip">
        <path d="${REAL_AU_PATH}" />
      </clipPath>
    </defs>

    <g id="board-static">
      <rect x="0" y="0" width="1080" height="540" fill="url(#au-ocean)" />
      <rect x="0" y="0" width="1080" height="540" filter="url(#map-grain)" opacity="0.035" pointer-events="none" />

      <!-- Fine Portolan graticule -->
      <g stroke="#d4b16a" stroke-opacity="0.1" stroke-width="0.65" pointer-events="none">
        <line x1="250" y1="0" x2="250" y2="540" /><line x1="450" y1="0" x2="450" y2="540" />
        <line x1="650" y1="0" x2="650" y2="540" /><line x1="850" y1="0" x2="850" y2="540" />
        <line x1="0" y1="140" x2="1080" y2="140" /><line x1="0" y1="270" x2="1080" y2="270" />
        <line x1="0" y1="400" x2="1080" y2="400" />
      </g>

      <!-- Ornate Compass Rose in Indian Ocean -->
      <g transform="translate(128, 422)" opacity="0.48" pointer-events="none">
        <circle r="28" fill="none" stroke="#d4b16a" stroke-width="0.8" />
        <circle r="23" fill="none" stroke="#d4b16a" stroke-width="0.5" stroke-dasharray="2 2" />
        <polygon points="0,-26 3.5,-5 0,0 -3.5,-5" fill="#f5c469" />
        <polygon points="0,26 3.5,5 0,0 -3.5,5" fill="#9a7d4a" />
        <polygon points="26,0 5,3.5 0,0 5,-3.5" fill="#b89658" />
        <polygon points="-26,0 -5,3.5 0,0 -5,-3.5" fill="#b89658" />
        <circle r="3" fill="#0d1b29" stroke="#f5c469" stroke-width="1" />
        <text y="-31" text-anchor="middle" fill="#f5c469" font-size="8" font-family="Georgia, serif">N</text>
      </g>

      <!-- Real Australia & Tasmania Coastline with Bathymetry Shelf -->
      <path d="${REAL_AU_PATH}" fill="url(#au-terrain)" stroke="#e5c178" stroke-opacity="0.82" stroke-width="1.35" filter="url(#shelf-glow)" />

      <!-- Soft Great Dividing Range & Outback topographic sheen clipped to landmass -->
      <g clip-path="url(#au-clip)" pointer-events="none">
        <ellipse cx="450" cy="240" rx="220" ry="105" fill="#b46a34" opacity="0.16" />
        <ellipse cx="810" cy="315" rx="70" ry="150" fill="#22c55e" opacity="0.12" />
        <rect x="140" y="40" width="780" height="470" filter="url(#map-grain)" opacity="0.06" />
      </g>

      <!-- State borders -->
      <g fill="none" stroke="#e5c178" stroke-opacity="0.22" stroke-width="0.8" stroke-dasharray="3 3" pointer-events="none">
        ${STATE_BORDERS.map((d) => `<path d="${d}" />`).join('')}
      </g>

      <!-- Watermark state codes -->
      <g fill="#f0d9a8" fill-opacity="0.18" font-size="13" font-weight="700" letter-spacing="4" pointer-events="none">
        <text x="295" y="275">WA</text>
        <text x="512" y="185">NT</text>
        <text x="520" y="305">SA</text>
        <text x="720" y="215">QLD</text>
        <text x="720" y="335">NSW</text>
      </g>
    </g>

    <g id="board-dynamic">${renderAuDynamicInner(state, zoom, selectedAuId, customVb, mapFilter, selectedDcPinId)}</g>
  </svg>`;
}
