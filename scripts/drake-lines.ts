/**
 * Drake's World: every line the game can speak, as JSON on stdout, for backend/scripts/drake_audio.py to give a
 * voice to. Each line carries the id the game looks its recording up by (view/voices.ts lineId).
 *
 *   node scripts/drake-lines.ts > lines.json
 *
 * Story lines come from the campaign's triggers, the skirmish openings (one per chart size), the admiral's lookout
 * calls and the default stage's waves. Answers come from view/voices.ts. A model-written stage can say anything:
 * its lines have no recording and show in the bubble with the chime, as before.
 */
import { MISSIONS } from '../src/drake/missions/seaDogs.ts';
import { makeSkirmish } from '../src/drake/missions/skirmish.ts';
import { SKIRMISH_SIZES, type SkirmishSize } from '../src/drake/missions/skirmishSizes.ts';
import { ANSWER_SAID, BREAK_OFF_SAID } from '../src/drake/sim/commander.ts';
import type { MissionSpec } from '../src/drake/sim/types.ts';
import { ACKS, ACK_SPEAKER, lineId, type AckClass } from '../src/drake/view/voices.ts';

interface Line { id: string; who: string; text: string; kind: 'line' | 'ack' }
const out = new Map<string, Line>();
const add = (who: string, text: string, kind: Line['kind']) => { const id = lineId(who, text); if (!out.has(id)) out.set(id, { id, who, text, kind }); };

function fromMission(m: MissionSpec) {
  for (const tr of m.triggers || []) for (const d of tr.do || []) {
    if ('say' in d && typeof d.say === 'string') add(d.who || m.speaker || 'Drake', d.say, 'line');
  }
}
for (const m of MISSIONS) fromMission(m);
for (const size of Object.keys(SKIRMISH_SIZES) as SkirmishSize[]) fromMission(makeSkirmish(1588, size));
for (const text of Object.values(ANSWER_SAID)) add('Lookout', text, 'line');
add('Lookout', BREAK_OFF_SAID, 'line');
// the default stage's wave calls (config.ts)
add('Lookout', 'Enemy fleet sighted on the horizon!', 'line');
add('Lookout', 'Armada raiders approaching from the east!', 'line');
for (const cls of Object.keys(ACKS) as AckClass[]) for (const texts of Object.values(ACKS[cls])) for (const t of texts) add(ACK_SPEAKER[cls], t, 'ack');

process.stdout.write(JSON.stringify([...out.values()], null, 1) + '\n');
