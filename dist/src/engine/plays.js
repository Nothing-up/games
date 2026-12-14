export function playEnv(full) {
    if (typeof window === 'undefined')
        return undefined;
    const app = (typeof matchMedia !== 'undefined' && matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches)
        || Boolean(navigator.standalone);
    return { ua: navigator.userAgent.slice(0, 300), w: window.innerWidth, h: window.innerHeight, dpr: window.devicePixelRatio || 1, app, full };
}
/** Plays kept per game in this browser; the oldest go first. */
export const MAX_PLAYS = 40;
const PREFIX = 'games.plays.';
function store() { try {
    return typeof localStorage === 'undefined' ? null : localStorage;
}
catch {
    return null;
} }
export function isPlayRecord(x) {
    const r = x;
    if (!r || r.v !== 1 || typeof r.game !== 'string' || typeof r.at !== 'string')
        return false;
    if (r.log)
        return Array.isArray(r.log.ev) && typeof r.log.seed === 'number';
    return r.native !== undefined && r.native !== null;
}
export function readPlays(game) {
    const s = store();
    if (!s)
        return [];
    try {
        const list = JSON.parse(s.getItem(PREFIX + game) || '[]');
        return Array.isArray(list) ? list.filter(isPlayRecord) : [];
    }
    catch {
        return [];
    }
}
/** Keep a play (replacing an earlier save of the same play). Returns how many this game now has. */
export function savePlay(rec) {
    const s = store();
    if (!s)
        return 0;
    let list = [rec, ...readPlays(rec.game).filter((p) => p.at !== rec.at)].slice(0, MAX_PLAYS);
    // stay well inside the browser's few megabytes: drop the oldest until it fits
    while (list.length > 1) {
        const text = JSON.stringify(list);
        if (text.length < 1_500_000) {
            try {
                s.setItem(PREFIX + rec.game, text);
                return list.length;
            }
            catch { /* full: drop one more */ }
        }
        list = list.slice(0, -1);
    }
    try {
        s.setItem(PREFIX + rec.game, JSON.stringify(list));
    }
    catch {
        return 0;
    }
    return list.length;
}
/** Every game's plays in this browser. */
export function allPlays() {
    const s = store();
    if (!s)
        return [];
    const out = [];
    for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k?.startsWith(PREFIX))
            out.push(...readPlays(k.slice(PREFIX.length)));
    }
    return out.sort((a, b) => b.at.localeCompare(a.at));
}
export function clearPlays(game) {
    const s = store();
    if (!s)
        return;
    const keys = [];
    for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k?.startsWith(PREFIX) && (!game || k === PREFIX + game))
            keys.push(k);
    }
    for (const k of keys)
        s.removeItem(k);
}
/** Hand the viewer a file of plays (on an iPad it goes to Files; from there AirDrop or mail it). */
export function downloadPlays(plays, name) {
    const blob = new Blob([JSON.stringify({ kind: 'nothing-up-plays', v: 1, plays }, null, 0)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
}
/** The plays in a saved file: the file the button makes, a bare list, or one play. */
export function playsInFile(json) {
    if (Array.isArray(json))
        return json.filter(isPlayRecord);
    const j = json;
    if (j && Array.isArray(j.plays))
        return j.plays.filter(isPlayRecord);
    return isPlayRecord(json) ? [json] : [];
}
export const dayStamp = (d = new Date()) => d.toISOString().slice(0, 10);
