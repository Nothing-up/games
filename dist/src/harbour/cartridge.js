/**
 * The Harbour as a cartridge (28 November 2026): the brothers' level. The big brother plays Rumble the Rock Giant with
 * the keys, a gamepad or the touch buttons; the little brother plays Inky by tapping and swishing on the sea (the
 * engine's taps, `point` and `flings`, all kept in the play's log). Help comes after losses in a row
 * (engine/assist.ts), carried into each play as its variant so a replay gets the same help. A win gives a certificate
 * to print (certificate.ts).
 */
import { assistFromVariant, assistLevel, noteEnd } from '../engine/assist.js';
import { JUMP, MOVE_LEFT, MOVE_RIGHT } from '../engine/input.js';
import { clockText } from '../engine/kit.js';
import { harbourCertificate } from './certificate.js';
import { VOICE_IDS, lineText } from './lines.js';
import { CELEBRATE, NO_KEYS, flagship, newHarbour, stepHarbour } from './sim.js';
import { SOUNDS, makeView } from './view.js';
import { preloadPuppets } from '../rockgiant/puppets.js';
export function toKeys(inp) {
    const k = { ...NO_KEYS };
    for (const a of Object.keys(k))
        k[a] = inp.held.has(a) || inp.pressed.has(a);
    return k;
}
/** The starfish line for the end card: only those won, never any shown missing. */
export const starfishLine = (n) => `${'★ '.repeat(n).trim()}  ${n === 1 ? 'a starfish' : `${n} starfish`} for you both!`;
export function statusOf(g) {
    // after the flagship has gone, the starfish pop in over the harbour (CELEBRATE seconds) before the end card
    if (g.phase === 'won' && g.celebT < CELEBRATE)
        return { phase: 'play', time: g.endT };
    if (g.phase === 'won') {
        const team = g.stats.teamUps;
        return {
            phase: 'won', title: 'HARBOUR SAVED!', time: g.endT,
            lines: [
                'Rumble the Rock Giant and Inky did it together!',
                `Time ${clockText(g.endT)}  ·  ships sunk ${g.stats.sunk}  ·  cannonballs swatted ${g.stats.swatted}`,
                team ? `Team-ups: ${team}!` : 'Hit the same ship together for a team-up!',
                starfishLine(g.starfish),
            ],
        };
    }
    if (g.phase === 'lost')
        return { phase: 'lost', title: 'CRUMBLED!', checkpoint: g.reachedBoss, lines: ['The giant fell to bits. Rock giants always come back.', g.reachedBoss ? 'You will start again at the flagship.' : 'Inky: tap the cannonballs to keep the giant safe!'] };
    return { phase: 'play', time: g.t };
}
export function summaryOf(g) {
    const f = flagship(g);
    return {
        reached: g.phase === 'won' ? 'won' : g.reachedBoss ? 'the flagship' : `wave ${Math.max(1, g.wave)}`,
        shipsSunk: g.stats.sunk, swatted: g.stats.swatted, inkyTaps: g.stats.taps, inkyHelpedAlone: g.stats.autoHelps, giantPlayedHimself: Math.round(g.stats.giantAuto / 60),
        thrownHits: g.stats.thrownHits, smashed: g.stats.smashed, giantStrength: Math.round(g.giant.hp),
        flagshipLeft: f ? `${Math.round((f.hp / f.max) * 100)}%` : '-', help: g.assist,
        teamUps: g.stats.teamUps, passes: g.stats.passes, superRoars: g.stats.superRoars, swishes: g.stats.flings, superThrows: g.stats.superThrows,
        inkyThrowHits: g.stats.inkyThrowHits, goldenSailors: g.stats.golden, chargedPunches: g.stats.charged, groundPounds: g.stats.pounds,
        starfish: g.phase === 'won' ? g.starfish : 0,
    };
}
const cartridge = {
    meta: {
        id: 'harbour',
        title: 'The Harbour',
        tagline: 'Two brothers, one harbour: Rumble the Rock Giant on the docks and Inky in the sea!',
        designedBy: 'Picked by an eight-year-old, for him and his little brother',
        width: 1280,
        height: 720,
        shell: 'host',
        best: 'time',
        taps: true,
        actions: [
            MOVE_LEFT, MOVE_RIGHT, { ...JUMP },
            { id: 'punch', label: 'Punch', keys: ['KeyJ', 'KeyZ'], buttons: [2, 7], pad: 'right' },
            { id: 'grab', label: 'Grab', keys: ['KeyK', 'KeyX'], buttons: [1, 6], pad: 'right' },
        ],
        howTo: [
            'Rumble:  ← →  walk   ↑  jump   J  punch   K  grab and throw (out to sea!)',
            'Hold J for a super punch; J in the air is a ground-pound.',
            'Inky:  tap ships and cannonballs, swish barrels at ships; full of roar? Tap Inky!',
            'Hit the same ship together for a TEAM-UP! Alone? The other one helps.',
        ],
        howToTouch: [
            'Rumble:  ◀ ▶  walk   Jump   Punch   Grab and throw (out to sea!)',
            'Hold Punch for a super punch; Punch in the air is a ground-pound.',
            'Inky:  tap ships and cannonballs, swish barrels at ships; full of roar? Tap Inky!',
            'Hit the same ship together for a TEAM-UP! Alone? The other one helps.',
        ],
    },
    // Rumble's painted parts, fetched before the title (the loading card waits for them)
    preload: preloadPuppets,
    sounds: SOUNDS,
    voice: { ids: VOICE_IDS, text: lineText },
    variant: () => `assist=${assistLevel('harbour')}`,
    create(svc, { checkpoint, variant }) {
        const g = newHarbour(svc.rng, { checkpoint: Boolean(checkpoint), assist: assistFromVariant(variant) });
        const view = makeView(svc.headless ? null : svc.audio, svc.headless ? null : svc.voice);
        let noted = false;
        let cert = null;
        return {
            step(inp) {
                stepHarbour(g, svc.rng, toKeys(inp), inp.taps, { point: inp.point ?? null, flings: inp.flings ?? [] });
                if (!svc.headless)
                    for (const e of g.events)
                        view.onEvent(e, g);
                if (!noted && (g.phase === 'won' || g.phase === 'lost')) {
                    noted = true;
                    if (!svc.headless && !svc.replay)
                        noteEnd('harbour', g.phase === 'won');
                }
            },
            draw(ctx, clock) { view.draw(ctx, g, clock); },
            status: () => statusOf(g),
            summary: () => summaryOf(g),
            peek: () => g,
            // a win (the end card up) gives a certificate to print, with the starfish and the team-ups
            certificate() {
                if (g.phase !== 'won' || g.celebT < CELEBRATE)
                    return null;
                cert ??= harbourCertificate(g);
                return cert;
            },
            dispose() { svc.audio.music.stop(); },
        };
    },
    drawTitle(ctx, clock) {
        titleView ??= makeView(null, null);
        titleScene ??= newHarbour({ next: () => 0.5, range: (a, b) => (a + b) / 2, pick: (xs) => xs[0], int: () => 0 }, {});
        titleScene.banner = null;
        titleScene.giant.walk = clock * 3;
        titleView.draw(ctx, titleScene, clock, false);
    },
};
let titleView = null;
let titleScene = null;
export default cartridge;
