/**
 * The playtest report (27 November 2026): what children's saved plays say. Each play is replayed through its game
 * (headless, from its seed and input log), which checks it still replays and gives the game's own summary, and its input
 * is read for the waits: the long gaps where a child did nothing are where a game lost them or confused them.
 * Pure, so it runs in tests; scripts/game-plays.ts is the command.
 */
import { replayed } from './harness.js';
import { STEP } from './types.js';
/** A wait longer than this (seconds) with no input at all is counted. */
export const LONG_WAIT = 10;
/** Read an engine input log: presses, taps, and the stretches with nothing held, pressed or tapped. */
export function readInputLog(log) {
    const used = new Set();
    const waits = [];
    let presses = 0, taps = 0;
    // a wait is time with nothing held and nothing pressed or tapped (holding → to walk is playing, not waiting)
    const held = new Set();
    let idleFrom = 0;
    const gap = (to) => { if (idleFrom !== null)
        waits.push((to - idleFrom) * STEP); };
    for (const [step, e] of log.ev) {
        gap(step);
        if (e[0] === '+') {
            presses++;
            used.add(e.slice(1));
            held.add(e.slice(1));
        }
        else if (e[0] === '-')
            held.delete(e.slice(1));
        else if (e.startsWith('t:'))
            taps++;
        // a finger held down on the picture is playing (a drag), like a key held down
        else if (e.startsWith('p:')) {
            if (e === 'p:-')
                held.delete('drag');
            else
                held.add('drag');
        }
        idleFrom = held.size ? null : step;
    }
    gap(log.steps);
    return { presses, taps, waits, used: [...used].sort() };
}
/** A cartridge's plays: replayed through the game from the seed and the input log. */
export function cartridgeReader(cart) {
    return {
        title: cart.meta.title,
        actions: cart.meta.actions.map((a) => a.id),
        read(rec) {
            if (!rec.log)
                return { replays: null, summary: rec.summary || {}, presses: 0, taps: 0, waits: [], used: [] };
            let summary = rec.summary || {};
            let replays = null;
            try {
                const r = replayed(cart, rec.log);
                const phase = r.status.phase;
                replays = rec.outcome === 'quit' ? phase === 'play' : phase === rec.outcome;
                summary = r.inst.summary?.() || summary;
            }
            catch {
                replays = false;
            }
            return { ...readInputLog(rec.log), replays, summary };
        },
    };
}
const readerOf = (x) => (!x ? undefined : 'meta' in x ? cartridgeReader(x) : x);
export function reportPlay(rec, game) {
    const reader = readerOf(game);
    const r = reader ? reader.read(rec)
        : rec.log ? { ...readInputLog(rec.log), replays: null, summary: rec.summary || {} }
            : { replays: null, summary: rec.summary || {}, presses: 0, taps: 0, waits: [], used: [] };
    return {
        game: rec.game, at: rec.at, outcome: rec.outcome, seconds: rec.seconds, device: rec.device, summary: r.summary, replays: r.replays,
        presses: r.presses, taps: r.taps, longestWait: Math.round(Math.max(0, ...r.waits)), longWaits: r.waits.filter((w) => w > LONG_WAIT).length,
        actionsUsed: r.used, where: deviceLabel(rec.env), error: rec.error,
    };
}
/** A device in a few words, from a play's env: "iPad Safari 1180x820 fill". Empty for plays saved before env. */
export function deviceLabel(env) {
    if (!env)
        return '';
    const ua = env.ua;
    const os = /iPad/.test(ua) || (/Macintosh/.test(ua) && /Mobile\//.test(ua)) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android'
        : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Linux/.test(ua) ? 'Linux' : 'other';
    const browser = /EdgA?\//.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS|Chrome\//.test(ua) ? 'Chrome'
        : /Version\/[\d.]+.*Safari/.test(ua) ? 'Safari' : /AppleWebKit/.test(ua) ? 'an app\'s browser' : 'a browser';
    return `${os} ${browser} ${env.w}x${env.h}${env.app ? ' home-screen app' : ''} ${env.full === 'no' ? 'in the page' : env.full === 'real' ? 'full screen' : 'filled'}`;
}
const median = (xs) => { if (!xs.length)
    return null; const s = [...xs].sort((a, b) => a - b); return s[Math.floor((s.length - 1) / 2)]; };
export function reportGames(plays, carts) {
    const by = new Map();
    for (const p of plays)
        by.set(p.game, [...(by.get(p.game) || []), p]);
    const out = [];
    for (const [game, list] of by) {
        const reader = readerOf(carts[game]);
        // the same play saved twice (two files from one browser) counts once
        const unique = [...new Map(list.map((p) => [`${p.at}|${p.log?.seed ?? ''}`, p])).values()].sort((a, b) => a.at.localeCompare(b.at));
        const rows = unique.map((p) => reportPlay(p, reader));
        const wins = rows.filter((r) => r.outcome === 'won').map((r) => r.seconds);
        const used = new Set(rows.flatMap((r) => r.actionsUsed));
        const reached = {};
        for (const r of rows) {
            const k = String(r.summary.reached ?? r.outcome);
            reached[k] = (reached[k] || 0) + 1;
        }
        out.push({
            game, title: reader?.title || game, plays: rows.length,
            won: wins.length, lost: rows.filter((r) => r.outcome === 'lost').length, quit: rows.filter((r) => r.outcome === 'quit').length,
            minutes: Math.round(rows.reduce((t, r) => t + r.seconds, 0) / 6) / 10,
            fastestWin: wins.length ? Math.min(...wins) : null, medianWin: median(wins),
            neverUsed: (reader?.actions || []).filter((a) => !used.has(a)),
            reached, longWaits: rows.reduce((t, r) => t + r.longWaits, 0), longestWait: Math.max(0, ...rows.map((r) => r.longestWait)),
            touch: rows.filter((r) => r.device === 'touch').length, notReplaying: rows.filter((r) => r.replays === false).length,
            devices: rows.reduce((d, r) => { if (r.where)
                d[r.where] = (d[r.where] || 0) + 1; return d; }, {}),
            errors: rows.flatMap((r) => (r.error ? [r.error] : [])), rows,
        });
    }
    return out.sort((a, b) => a.title.localeCompare(b.title));
}
const mmss = (s) => (s === null ? '-' : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);
/** The report as Markdown: a paragraph per game, then a row per play. */
export function reportMarkdown(games) {
    const out = ['# Playtest report', ''];
    if (!games.length)
        return out.concat('No plays found.').join('\n');
    for (const g of games) {
        out.push(`## ${g.title}`, '');
        out.push(`${g.plays} play${g.plays === 1 ? '' : 's'}, ${g.minutes} minutes in all (${g.touch} on a touch screen). ` +
            `Won ${g.won}, lost ${g.lost}, stopped ${g.quit}. Fastest win ${mmss(g.fastestWin)}, typical win ${mmss(g.medianWin)}.`);
        out.push('', `- **How far plays got:** ${Object.entries(g.reached).map(([k, n]) => `${k} ${n}`).join(', ') || '-'}`);
        out.push(`- **Never used:** ${g.neverUsed.length ? g.neverUsed.join(', ') : 'every control was used'}`);
        out.push(`- **Waits over ${LONG_WAIT} s with no input:** ${g.longWaits} (the longest ${g.longestWait} s)`);
        if (Object.keys(g.devices).length)
            out.push(`- **Devices:** ${Object.entries(g.devices).map(([k, n]) => `${k} (${n})`).join(', ')}`);
        if (g.errors.length)
            out.push(`- **${g.errors.length} plays ended in an error:** ${[...new Set(g.errors)].join('; ')}`);
        if (g.notReplaying)
            out.push(`- **${g.notReplaying} plays no longer replay the same way:** the game has changed since they were played`);
        out.push('', '| When | Ended | Time | Longest wait | Used | Summary |', '| --- | --- | --- | --- | --- | --- |');
        for (const r of g.rows) {
            const when = r.at.slice(5, 16).replace('T', ' ');
            const sum = Object.entries(r.summary).map(([k, v]) => `${k} ${v}`).join(', ');
            out.push(`| ${when} | ${r.outcome}${r.replays === false ? ' (changed)' : ''} | ${mmss(r.seconds)} | ${r.longestWait} s | ${r.actionsUsed.join(' ') || (r.taps ? `${r.taps} taps` : '-')} | ${sum} |`);
        }
        out.push('');
    }
    return out.join('\n');
}
