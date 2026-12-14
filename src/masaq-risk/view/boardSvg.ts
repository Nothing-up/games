/**
 * Portolan ORBIS TERRARUM deal map renderer for Masaq's Reach — Sovereign Australia.
 * Renders real world-atlas continents & clickable country polygons + 70 charted nations +
 * Australia sovereign highlight + glowing trade & subsea arcs + collision-free labels.
 */
import { feature } from 'topojson-client';
import worldAtlas from 'world-atlas/countries-110m.json' with { type: 'json' };
import { AU_LANDING_HUBS, AU_SUBSEA_CABLES } from '../sim/auSubseaCables.ts';
import { AUSTRALIA_CORRIDORS, dealArcColor } from '../sim/edges.ts';
import type { CountryId, CountryNode, WorldState } from '../sim/types.ts';

export const MAP_W = 1080;
export const MAP_H = 540;
const PAD_X = 24;
const PAD_Y = 20;
const INNER_W = MAP_W - PAD_X * 2;
const INNER_H = MAP_H - PAD_Y * 2;

const LAT_MAX = 75;
const LAT_MIN = -55;

function mercY(lat: number): number {
  const c = Math.max(LAT_MIN, Math.min(LAT_MAX, lat));
  const r = (c * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + r / 2));
}
const Y_MAX = mercY(LAT_MAX);
const Y_MIN = mercY(LAT_MIN);

export function project(lon: number, lat: number): [number, number] {
  const x = PAD_X + ((lon + 180) / 360) * INNER_W;
  const y = PAD_Y + ((Y_MAX - mercY(lat)) / (Y_MAX - Y_MIN)) * INNER_H;
  return [x, y];
}

const NUM_TO_CC: Record<string, CountryId> = {
  '008': 'al', '032': 'ar', '036': 'au', '040': 'at', '048': 'bh', '056': 'be', '076': 'br', '096': 'bn',
  '100': 'bg', '116': 'kh', '124': 'ca', '152': 'cl', '156': 'cn', '158': 'tw', '191': 'hr', '203': 'cz',
  '208': 'dk', '233': 'ee', '246': 'fi', '250': 'fr', '276': 'de', '300': 'gr', '344': 'hk', '348': 'hu',
  '352': 'is', '356': 'in', '360': 'id', '372': 'ie', '376': 'il', '380': 'it', '392': 'jp', '410': 'kr',
  '414': 'kw', '418': 'la', '428': 'lv', '438': 'li', '440': 'lt', '442': 'lu', '458': 'my', '484': 'mx',
  '499': 'me', '512': 'om', '528': 'nl', '554': 'nz', '578': 'no', '598': 'pg', '604': 'pe', '608': 'ph',
  '616': 'pl', '620': 'pt', '634': 'qa', '642': 'ro', '643': 'ru', '682': 'sa', '702': 'sg', '703': 'sk',
  '705': 'si', '710': 'za', '724': 'es', '752': 'se', '756': 'ch', '764': 'th', '784': 'ae', '792': 'tr',
  '807': 'mk', '818': 'eg', '826': 'gb', '840': 'us', '704': 'vn', '104': 'mm',
};

interface ProjectedFeature {
  id: string;
  cc: CountryId | null;
  d: string;
}

function ringToPath(ring: number[][]): string {
  if (!ring.length) return '';
  let d = '';
  let prevLon: number | null = null;
  for (let i = 0; i < ring.length; i++) {
    const [lon, lat] = ring[i];
    const [x, y] = project(lon, lat);
    const jump = prevLon !== null && Math.abs(lon - prevLon) > 180;
    d += `${i === 0 || jump ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    prevLon = lon;
  }
  return d + 'Z';
}

function geomToPath(geom: { type: string; coordinates: unknown } | null): string {
  if (!geom) return '';
  if (geom.type === 'Polygon') {
    return (geom.coordinates as number[][][]).map(ringToPath).join(' ');
  }
  if (geom.type === 'MultiPolygon') {
    return (geom.coordinates as number[][][][])
      .map((poly) => poly.map(ringToPath).join(' '))
      .join(' ');
  }
  return '';
}

let cachedFeatures: ProjectedFeature[] | null = null;

function getWorldFeatures(): ProjectedFeature[] {
  if (cachedFeatures) return cachedFeatures;
  const fc = feature(
    worldAtlas as unknown as Parameters<typeof feature>[0],
    (worldAtlas as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects.countries,
  ) as unknown as {
    features: { id?: string | number; geometry: { type: string; coordinates: unknown } | null }[];
  };
  const out: ProjectedFeature[] = [];
  for (const f of fc.features) {
    const id = String(f.id ?? '').padStart(3, '0');
    if (id === '010') continue; // Skip Antarctica
    const d = geomToPath(f.geometry);
    if (!d) continue;
    out.push({ id, cc: NUM_TO_CC[id] || null, d });
  }
  cachedFeatures = out;
  return out;
}

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m] || m));
}

function nodeColor(c: CountryNode): string {
  if (c.cc === 'au') return '#6fd38a';
  if (c.dealSigned) return dealArcColor(c.dealSigned);
  if (c.chips === 'Equipment & materials') return '#e5b96c';
  if (c.chips === 'Fabs') return '#5ec2e6';
  if (c.chips === 'Packaging & test') return '#8fd4c0';
  if (c.openness === 'open') return '#b8a4e3';
  if (c.cc === 'us') return '#e47166';
  return '#8a99a8';
}

function nodeRadius(c: CountryNode): number {
  if (c.cc === 'au') return 8.5;
  if (c.dealSigned) return 6.2;
  if (c.availableDeals.length >= 2) return 5.0;
  if (c.isBeacon) return 4.0;
  return 3.6;
}

/** Per-country label offsets [dx, dy, anchor, shortLabel?] to guarantee zero collisions in Europe & Asia. */
const LABEL_LAYOUT: Record<string, [number, number, 'start' | 'middle' | 'end', string?]> = {
  gb: [-10, -7, 'end', 'UK'],
  nl: [0, -11, 'middle', 'Netherlands'],
  de: [10, -3, 'start', 'Germany'],
  fr: [-9, 10, 'end', 'France'],
  be: [-9, 2, 'end', 'Belgium'],
  ch: [8, 8, 'start', 'Switzerland'],
  it: [9, 7, 'start', 'Italy'],
  my: [-10, -4, 'end', 'Malaysia'],
  sg: [9, 10, 'start', 'Singapore'],
  tw: [9, 5, 'start', 'Taiwan'],
  kr: [0, -10, 'middle', 'S. Korea'],
  jp: [10, -2, 'start', 'Japan'],
  cn: [-6, -9, 'middle', 'China'],
  in: [0, -10, 'middle', 'India'],
  au: [0, 3, 'middle', 'AUSTRALIA'],
  nz: [-10, 4, 'end', 'NZ'],
  us: [0, -9, 'middle', 'United States'],
  ca: [0, -9, 'middle', 'Canada'],
};

function arcPath(fromLon: number, fromLat: number, toLon: number, toLat: number, via?: [number, number][]): string {
  if (via && via.length >= 2) {
    return cablePolylineToPath(via);
  }
  if (Math.abs(toLon - fromLon) > 180) {
    return cablePolylineToPath([
      [fromLon, fromLat],
      [toLon, toLat],
    ]);
  }
  const [x1, y1] = project(fromLon, fromLat);
  const [x2, y2] = project(toLon, toLat);
  const mx = (x1 + x2) / 2;
  const my = Math.min(y1, y2) - Math.min(68, Math.hypot(x2 - x1, y2 - y1) * 0.18);
  return `M${x1.toFixed(1)},${y1.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}`;
}

/**
 * Projects a geographic polyline into a smooth Catmull-Rom SVG path, splitting cleanly across the ±180°
 * antimeridian so trans-Pacific submarine cables wrap at the chart edges rather than cutting across Eurasia.
 */
function cablePolylineToPath(coords: [number, number][]): string {
  if (coords.length < 2) return '';
  const chunks: [number, number][][] = [];
  let cur: [number, number][] = [coords[0]];
  for (let i = 1; i < coords.length; i++) {
    const [lon1, lat1] = coords[i - 1];
    const [lon2, lat2] = coords[i];
    if (Math.abs(lon2 - lon1) > 180) {
      if (lon1 > 0 && lon2 < 0) {
        const t = (180 - lon1) / (lon2 + 360 - lon1);
        const latCross = lat1 + (lat2 - lat1) * t;
        cur.push([180, latCross]);
        chunks.push(cur);
        cur = [[-180, latCross], [lon2, lat2]];
      } else {
        const t = (-180 - lon1) / (lon2 - 360 - lon1);
        const latCross = lat1 + (lat2 - lat1) * t;
        cur.push([-180, latCross]);
        chunks.push(cur);
        cur = [[180, latCross], [lon2, lat2]];
      }
    } else {
      cur.push([lon2, lat2]);
    }
  }
  if (cur.length >= 2) chunks.push(cur);

  return chunks
    .map((chunk) => {
      const pts = chunk.map(([lon, lat]) => project(lon, lat));
      if (pts.length === 2) {
        return `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)} L${pts[1][0].toFixed(1)},${pts[1][1].toFixed(1)}`;
      }
      let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)];
        const p1 = pts[i];
        const p2 = pts[i + 1];
        const p3 = pts[Math.min(pts.length - 1, i + 2)];
        const cp1x = p1[0] + (p2[0] - p0[0]) / 6;
        const cp1y = p1[1] + (p2[1] - p0[1]) / 6;
        const cp2x = p2[0] - (p3[0] - p1[0]) / 6;
        const cp2y = p2[1] - (p3[1] - p1[1]) / 6;
        d += ` C${cp1x.toFixed(1)},${cp1y.toFixed(1)} ${cp2x.toFixed(1)},${cp2y.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
      }
      return d;
    })
    .join(' ');
}

let cachedCablePaths: { id: string; d: string }[] | null = null;
function getCablePathMap(): Map<string, string> {
  if (!cachedCablePaths) {
    cachedCablePaths = AU_SUBSEA_CABLES.map((c) => ({
      id: c.id,
      d: c.segments.map(cablePolylineToPath).filter(Boolean).join(' '),
    }));
  }
  return new Map(cachedCablePaths.map((x) => [x.id, x.d]));
}

const SCENARIO_VISIBLE_CCS: Record<string, Set<string>> = {
  train_megawatts: new Set(['au', 'sg', 'jp', 'us', 'nz']),
  train_minerals: new Set(['au', 'us', 'nl', 'de', 'jp', 'tw', 'kr', 'fr', 'sg', 'my', 'ca', 'gb', 'in', 'nz']),
  train_consent: new Set(['au', 'us', 'gb', 'fr', 'jp', 'in', 'za', 'nz', 'sg', 'ca']),
  train_coalition: new Set(['au', 'nz', 'sg', 'jp', 'us', 'gb']),
};

export function renderBoardDynamicInner(
  state: WorldState,
  selectedCc: CountryId | null,
  vb: { x: number; y: number; w: number; h: number },
  showAuCables = true,
  selectedCableId: string | null = null,
  shockCc: CountryId | null = null,
): string {
  const au = state.countries.au;
  const visibleSet = SCENARIO_VISIBLE_CCS[state.scenario] || null;
  const visibleOrder = visibleSet ? state.countryOrder.filter((cc) => visibleSet.has(cc)) : state.countryOrder;

  // Real continents & clickable country polygons from world-atlas/countries-110m.json
  const features = getWorldFeatures();
  const landPolys = features
    .map((f) => {
      const c = f.cc ? state.countries[f.cc] : null;
      const inScenario = !f.cc || !visibleSet || visibleSet.has(f.cc);
      if (!c) {
        return `<path d="${f.d}" fill="#141e29" stroke="#2c3e50" stroke-width="0.55" pointer-events="none" />`;
      }
      const isAu = c.cc === 'au';
      const isSel = selectedCc === c.cc;
      const fill = isAu
        ? '#1a4936'
        : c.dealSigned
          ? dealArcColor(c.dealSigned)
          : isSel
            ? '#38301e'
            : inScenario
              ? '#1e2c3a'
              : '#15202b';
      const fillOpacity = c.dealSigned && !isAu ? '0.32' : '1';
      const stroke = isAu
        ? '#6fd38a'
        : isSel
          ? '#f5c469'
          : c.dealSigned
            ? dealArcColor(c.dealSigned)
            : inScenario
              ? '#c9a15a'
              : '#2d3f52';
      const strokeOpacity = isAu || isSel || c.dealSigned ? '0.92' : inScenario ? '0.42' : '0.55';
      const strokeWidth = isAu ? '1.35' : isSel ? '1.6' : c.dealSigned ? '1.15' : '0.65';
      return `<path class="map-poly${isSel ? ' sel' : ''}" data-cc="${esc(c.cc)}" d="${f.d}" fill="${fill}" fill-opacity="${fillOpacity}" stroke="${stroke}" stroke-opacity="${strokeOpacity}" stroke-width="${strokeWidth}" />`;
    })
    .join('');

  // Subtle dashed corridor guides from Australia (only to visible nations)
  const baseCorridors = AUSTRALIA_CORRIDORS.filter((edge) => !visibleSet || visibleSet.has(edge.to))
    .map((edge) => {
      const d = arcPath(au.lon, au.lat, state.countries[edge.to]?.lon ?? 0, state.countries[edge.to]?.lat ?? 0, edge.via);
      return `<path d="${d}" fill="none" stroke="#c9a15a" stroke-opacity="0.22" stroke-width="1" stroke-dasharray="3 5" />`;
    })
    .join('');

  // Active signed trade & subsea arcs
  const activeArcs = state.tradeArcs
    .map((arc) => {
      const target = state.countries[arc.to];
      if (!target) return '';
      const corr = AUSTRALIA_CORRIDORS.find((e) => e.to === arc.to);
      const d = arcPath(au.lon, au.lat, target.lon, target.lat, corr?.via);
      const color = arc.disrupted ? '#e47166' : dealArcColor(arc.deal);
      return `<g>
        <path d="${d}" fill="none" stroke="${color}" stroke-width="2.4" stroke-opacity="0.88" ${arc.disrupted ? 'stroke-dasharray="5 4"' : ''} filter="url(#arc-glow)" />
        ${
          arc.disrupted
            ? `<path class="flow-drain" d="${d}" fill="none" stroke="#fecaca" stroke-width="1.3" stroke-dasharray="4 10" stroke-linecap="round" />`
            : `<path class="arc-pulse" d="${d}" fill="none" stroke="#fff7dc" stroke-width="1.4" stroke-opacity="0.9" stroke-dasharray="4 24" stroke-linecap="round" />`
        }
      </g>`;
    })
    .join('');

  // International submarine cables linking Australia to the world
  const zoom = MAP_W / Math.max(1, vb.w);
  const subseaLayer = showAuCables
    ? (() => {
        const pathMap = getCablePathMap();
        const cableSvg = AU_SUBSEA_CABLES.map((cable) => {
          const d = pathMap.get(cable.id) || '';
          if (!d) return '';
          const isSel = selectedCableId === cable.id;
          const isPlanned = cable.status === 'planned';
          const sw = ((isSel ? 2.5 : isPlanned ? 1.05 : 1.3) / Math.sqrt(zoom)).toFixed(2);
          const hitW = Math.max(4.5, 9 / Math.sqrt(zoom)).toFixed(2);
          const dash = isPlanned ? ` stroke-dasharray="${(4.5 / Math.sqrt(zoom)).toFixed(2)} ${(3 / Math.sqrt(zoom)).toFixed(2)}"` : '';
          const filt = isSel ? ' filter="url(#cable-glow)"' : '';
          const tip = `${cable.name} (${cable.status === 'active' ? 'Active' : 'Planned'} · RFS ${cable.rfs}) — ${cable.routeSummary}`;
          return `<g class="subsea-cable subsea-cable-${cable.status}${isSel ? ' sel' : ''}" data-cable-id="${esc(cable.id)}" role="button" tabindex="0" aria-label="${esc(tip)}">
            <title>${esc(tip)}</title>
            <path d="${d}" fill="none" class="subsea-cable-line" stroke-width="${sw}"${dash} stroke-linecap="round" stroke-linejoin="round"${filt} />
            ${!isPlanned ? `<path d="${d}" fill="none" class="cable-pulse" stroke="#b8fff4" stroke-opacity="${isSel ? '0.95' : '0.42'}" stroke-width="${(Number(sw) * 0.85).toFixed(2)}" stroke-dasharray="3 25" stroke-linecap="round" pointer-events="none" />` : ''}
            <path d="${d}" fill="none" stroke="transparent" stroke-width="${hitW}" stroke-linecap="round" stroke-linejoin="round" />
          </g>`;
        }).join('');
        const hubSvg = AU_LANDING_HUBS.map((hub) => {
          const [hx, hy] = project(hub.lon, hub.lat);
          const r = Math.max(1.7, 2.8 / Math.sqrt(zoom));
          const lbl =
            zoom >= 1.65
              ? `<text x="${(hx + r * 2.1).toFixed(1)}" y="${(hy + 2 / Math.sqrt(zoom)).toFixed(1)}" font-size="${Math.max(3.2, Math.min(7.5, 8.8 / zoom)).toFixed(1)}" fill="#a8fff0" paint-order="stroke" stroke="#081017" stroke-width="2" stroke-linejoin="round">${esc(hub.name)}</text>`
              : '';
          return `<g class="subsea-hub" pointer-events="none">
            <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${(r * 2).toFixed(1)}" fill="#38d9c0" fill-opacity="0.22" />
            <circle cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="${r.toFixed(1)}" fill="#7df2df" stroke="#08111a" stroke-width="${(0.8 / Math.sqrt(zoom)).toFixed(2)}" />
            ${lbl}
          </g>`;
        }).join('');
        return `<g class="subsea-cables${selectedCableId ? ' has-focus' : ''}" clip-path="url(#board-inner)">${cableSvg}${hubSvg}</g>`;
      })()
    : '';

  // Country markers & collision-free haloed labels
  const nodes = visibleOrder
    .map((cc) => {
      const c = state.countries[cc];
      const [x, y] = project(c.lon, c.lat);
      const r = nodeRadius(c);
      const fill = nodeColor(c);
      const isSel = selectedCc === cc;
      const showLabel =
        Boolean(visibleSet) ||
        c.cc === 'au' ||
        isSel ||
        Boolean(c.dealSigned) ||
        ['us', 'cn', 'jp', 'kr', 'tw', 'nl', 'de', 'fr', 'gb', 'sg', 'in', 'za', 'ca', 'cl', 'nz'].includes(cc);
      const layout = LABEL_LAYOUT[cc];
      const lx = x + (layout ? layout[0] : 0);
      const ly = y + (layout ? layout[1] : -(r + 4.5));
      const anchor = layout ? layout[2] : 'middle';
      const labelText = isSel ? c.name : layout?.[3] || (c.cc === 'au' ? 'AUSTRALIA' : c.name);
      return `
      <g class="map-node${isSel ? ' sel' : ''}${c.dealSigned ? ' signed' : ''}" data-cc="${esc(cc)}" tabindex="0" role="button" aria-label="${esc(c.name)} (${esc(c.chips)})">
        ${isSel ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 5.5).toFixed(1)}" fill="none" stroke="#f5c469" stroke-width="1.6" stroke-dasharray="3 2" />` : ''}
        ${c.cc === 'au' ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="16" fill="rgba(111,211,138,0.14)" stroke="#6fd38a" stroke-opacity="0.55" stroke-width="1" />` : ''}
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(r + 5).toFixed(1)}" fill="transparent" />
        <circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="${fill}" stroke="#091019" stroke-width="1.2" />
        ${
          showLabel
            ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" fill="${c.cc === 'au' ? '#aef5c3' : isSel ? '#fff0c8' : '#e6dcc8'}" font-size="${c.cc === 'au' ? '10' : isSel ? '9.5' : '8.2'}" font-weight="${c.cc === 'au' || isSel ? '700' : '600'}" paint-order="stroke" stroke="#080e16" stroke-width="3" stroke-linejoin="round">${esc(labelText)}</text>`
            : ''
        }
      </g>
    `;
    })
    .join('');

  const shockNode = shockCc ? state.countries[shockCc] : null;
  const shockSvg = shockNode
    ? (() => {
        const [sx, sy] = project(shockNode.lon, shockNode.lat);
        return `<g class="world-shock" pointer-events="none" transform="translate(${sx.toFixed(1)}, ${sy.toFixed(1)})">
          <circle class="shock-ring-1" r="10" fill="none" stroke="#f87171" stroke-width="2.2" />
          <circle class="shock-ring-2" r="10" fill="none" stroke="#fca5a5" stroke-width="1.5" />
          <circle r="4.5" fill="#f87171" fill-opacity="0.85" />
        </g>`;
      })()
    : '';

  const [auX, auY] = project(au.lon, au.lat);
  const cartoucheSub = visibleSet
    ? `Training ${state.scenario === 'train_megawatts' ? '1 · Clean Power' : state.scenario === 'train_minerals' ? '2 · Pilbara Trade & Treaties' : state.scenario === 'train_consent' ? '3 · Law & Models' : '4 · Coalition of the Willing'}`
    : `ORBIS TERRARVM · 70 NATIONS`;

  return `
    <g class="world-land">${landPolys}</g>
    ${subseaLayer}
    <g clip-path="url(#board-inner)" pointer-events="none">${baseCorridors}</g>
    <g clip-path="url(#board-inner)" pointer-events="none">${activeArcs}</g>
    <g>${nodes}</g>
    ${shockSvg}
    <g transform="translate(${PAD_X + 12}, ${PAD_Y + INNER_H - 46})" pointer-events="none">
      <rect width="206" height="36" rx="4" fill="#09101a" fill-opacity="0.88" stroke="#c9a15a" stroke-opacity="0.55" />
      <text x="103" y="15" text-anchor="middle" fill="#f5c469" font-size="8.2" font-weight="700" letter-spacing="1.3">${esc(cartoucheSub)}</text>
      <text x="103" y="27" text-anchor="middle" fill="#b9a585" font-size="7.4" font-style="italic">Sovereign Australia · ${state.au.sovereignGw.toFixed(2)} GW Onshore</text>
    </g>
    <circle cx="${auX.toFixed(1)}" cy="${auY.toFixed(1)}" r="22" fill="none" stroke="#6fd38a" stroke-opacity="0.28" stroke-width="1" stroke-dasharray="4 4" pointer-events="none" />
  `;
}

export function renderBoardSvg(
  state: WorldState,
  selectedCc: CountryId | null,
  vb: { x: number; y: number; w: number; h: number },
  showAuCables = true,
  selectedCableId: string | null = null,
  shockCc: CountryId | null = null,
): string {
  const meridians = [-120, -60, 0, 60, 120];
  const parallels = [-30, 0, 30, 60];

  const graticule = [
    ...meridians.map((lon) => {
      const [x] = project(lon, 0);
      return `<line x1="${x.toFixed(1)}" y1="${PAD_Y}" x2="${x.toFixed(1)}" y2="${PAD_Y + INNER_H}" />`;
    }),
    ...parallels.map((lat) => {
      const [, y] = project(0, lat);
      return `<line x1="${PAD_X}" y1="${y.toFixed(1)}" x2="${PAD_X + INNER_W}" y2="${y.toFixed(1)}" ${lat === 0 ? 'stroke-opacity="0.28" stroke-dasharray="4 4"' : ''} />`;
    }),
  ].join('');

  const [crX, crY] = project(72, -32);

  return `
  <svg id="board-svg" data-map-kind="world" viewBox="${vb.x.toFixed(1)} ${vb.y.toFixed(1)} ${vb.w.toFixed(1)} ${vb.h.toFixed(1)}" role="img" aria-label="ORBIS TERRARUM Deal Map">
    <defs>
      <radialGradient id="sea-grad" cx="62%" cy="56%" r="68%">
        <stop offset="0%" stop-color="#142334" />
        <stop offset="58%" stop-color="#0c1622" />
        <stop offset="100%" stop-color="#070d15" />
      </radialGradient>
      <filter id="arc-glow" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="0" dy="0" stdDeviation="2.2" flood-color="#edd193" flood-opacity="0.45" />
      </filter>
      <filter id="cable-glow" x="-10%" y="-10%" width="120%" height="120%">
        <feDropShadow dx="0" dy="0" stdDeviation="2" flood-color="#38d9c0" flood-opacity="0.6" />
      </filter>
      <clipPath id="board-inner">
        <rect x="${PAD_X}" y="${PAD_Y}" width="${INNER_W}" height="${INNER_H}" />
      </clipPath>
    </defs>
    <g id="board-static">
      <rect x="0" y="0" width="${MAP_W}" height="${MAP_H}" fill="#070c13" />
      <rect x="${PAD_X}" y="${PAD_Y}" width="${INNER_W}" height="${INNER_H}" fill="url(#sea-grad)" stroke="#c9a15a" stroke-opacity="0.58" stroke-width="1.2" />
      <rect x="${PAD_X + 3}" y="${PAD_Y + 3}" width="${INNER_W - 6}" height="${INNER_H - 6}" fill="none" stroke="#c9a15a" stroke-opacity="0.22" stroke-width="0.6" pointer-events="none" />
      <g stroke="#c9a15a" stroke-opacity="0.12" stroke-width="0.65" pointer-events="none">${graticule}</g>
      <g fill="#c9a15a" fill-opacity="0.20" font-family="Georgia, serif" font-style="italic" text-anchor="middle" pointer-events="none">
        <text x="${project(-142, 10)[0].toFixed(1)}" y="${project(-142, 10)[1].toFixed(1)}" font-size="10.5" letter-spacing="3.5">MARE PACIFICVM</text>
        <text x="${project(78, -20)[0].toFixed(1)}" y="${project(78, -20)[1].toFixed(1)}" font-size="10" letter-spacing="3">OCEANVS INDICVS</text>
        <text x="${project(-34, 24)[0].toFixed(1)}" y="${project(-34, 24)[1].toFixed(1)}" font-size="10" letter-spacing="3">OCEANVS ATLANTICVS</text>
      </g>
      <g transform="translate(${crX.toFixed(1)}, ${crY.toFixed(1)})" opacity="0.28" stroke="#c9a15a" fill="none" pointer-events="none">
        <circle r="15" stroke-width="0.7" />
        <circle r="11" stroke-width="0.5" stroke-dasharray="2 2" />
        <path d="M0,-19 L2.5,-4 L17,0 L2.5,4 L0,19 L-2.5,4 L-17,0 L-2.5,-4 Z" fill="#c9a15a" fill-opacity="0.25" stroke-width="0.6" />
      </g>
    </g>
    <g id="board-dynamic">${renderBoardDynamicInner(state, selectedCc, vb, showAuCables, selectedCableId, shockCc)}</g>
  </svg>`;
}
