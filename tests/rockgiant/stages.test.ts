/**
 * Rock Giant as one game in two stages (28 November 2026): the town and the Colossus, a stage card, then the castle
 * and the dragon with the same giant; a loss in stage 2 retries at the castle, never back in the town.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { playHeadless, replayed, type Brain } from '../../src/engine/harness.ts';
import rockGiant, { resumeFromVariant, runStatus } from '../../src/rockgiant/cartridge.ts';
import { newGame, type Game } from '../../src/rockgiant/sim.ts';
import { bothStages } from './brains.ts';

test('the retry point rides in the variant, and an old variant means the Colossus', () => {
  assert.equal(resumeFromVariant('lava|stone,lava|assist=0|resume=castle'), 'castle');
  assert.equal(resumeFromVariant('stone|stone|resume=dragon'), 'dragon');
  assert.equal(resumeFromVariant('stone|stone|assist=1'), 'colossus');
  assert.equal(resumeFromVariant(undefined), 'colossus');
});

test('beating the Colossus is not the end: a stage card, then the castle with the same giant', () => {
  let sawCard = false, sawTownWin = false;
  const watch: Brain = (inst, i) => {
    const g = inst.peek!() as Game;
    if (g.level === 'town' && g.phase === 'won') { sawTownWin = true; if (inst.status().phase === 'play') sawCard = true; }
    return bothStages(inst, i);
  };
  const run = playHeadless(rockGiant, { seed: 2, brain: watch, seconds: 160, variant: 'lava|stone,lava' });
  assert.ok(sawTownWin && sawCard, 'the Colossus fell, and the game played on through the card');
  const g = run.inst.peek!() as Game;
  assert.equal(g.level, 'castle', 'stage 2 is the castle');
  assert.equal(g.skin, 'lava', 'the same giant walks on');
  assert.equal((run.inst.summary!() as { stage: number }).stage, 2);
});

test('a whole game won: both stages\' stars and a whole time on the end card', () => {
  const run = playHeadless(rockGiant, { seed: 3, brain: bothStages, seconds: 1000 });
  assert.equal(run.status.phase, 'won');
  assert.ok(typeof run.status.time === 'number' && run.status.time > 60, 'the whole game has a time');
  assert.match(run.status.lines!.join('\n'), /Town [★☆]{3}.*Castle [★☆]{3}/);
  const again = replayed(rockGiant, JSON.parse(JSON.stringify(run.log)));
  assert.equal(again.status.phase, 'won');
  assert.equal(again.status.time, run.status.time);
});

test('lost in stage 2: the retry starts at the castle (or the dragon), and a win from there sets no fastest time', () => {
  // standing still under the dragon loses
  const lost = playHeadless(rockGiant, { seed: 4, brain: () => ({}), seconds: 400, checkpoint: true, variant: 'stone|stone|resume=dragon' });
  assert.equal(lost.status.phase, 'lost');
  assert.equal(lost.status.checkpoint, true);
  assert.match(lost.status.lines!.join(' '), /start again at the dragon/);
  assert.equal((lost.inst.peek!() as Game).level, 'castle');
  // lost in the castle before the dragon: back to the castle gate
  const g = newGame(4, false, { level: 'castle' });
  g.phase = 'lost';
  const st = runStatus(2, g, null, false);
  assert.equal(st.checkpoint, true);
  assert.match(st.lines!.join(' '), /castle gate/);
  // the retry, played well, wins: no whole time, since the town was not played
  const won = playHeadless(rockGiant, { seed: 5, brain: bothStages, seconds: 700, checkpoint: true, variant: 'stone|stone|resume=castle' });
  assert.equal(won.status.phase, 'won');
  assert.equal(won.status.time, undefined);
});

test('a retry at the dragon starts at the dragon', () => {
  const run = playHeadless(rockGiant, { seed: 6, brain: () => ({}), seconds: 1, checkpoint: true, variant: 'stone|stone|resume=dragon' });
  const g = run.inst.peek!() as Game;
  assert.equal(g.level, 'castle');
  assert.equal(g.phase, 'boss');
});
