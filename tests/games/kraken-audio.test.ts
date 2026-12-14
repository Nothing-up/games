/**
 * Unit tests for extracted Kraken procedural audio controller and Rock Giant pure scoring helpers.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createKrakenAudio } from '../../src/kraken/audio.ts';
import { makeKraken } from '../../src/kraken/game.ts';
import { GameAudio, Voice } from '../../src/engine/audio.ts';
import { makeRng } from '../../src/engine/rng.ts';
import type { Services } from '../../src/engine/types.ts';
import { newGame, PAR_TIME, stars } from '../../src/rockgiant/sim.ts';

function headlessSvc(seed = 42): Services {
  const audio = new GameAudio(true);
  return {
    rng: makeRng(seed),
    audio,
    voice: new Voice(audio, {}),
    headless: true,
  };
}

test('createKrakenAudio safely executes every SFX and music transition in headless mode', () => {
  const sfx = createKrakenAudio(headlessSvc(7), () => null);
  sfx.playSea();
  sfx.roarSound();
  sfx.inkSound();
  sfx.clackSound();
  sfx.rumbleSound();
  sfx.fanfare();
  sfx.thunder(0.1);
  sfx.startRain();
  sfx.whoosh();
  sfx.growl();
  sfx.boing();
  sfx.splashSound(true);
  sfx.squawk();
  sfx.chime();
  sfx.twinkle();
  sfx.boop();
  sfx.blip();
  sfx.clang();
  sfx.bonkSound();
  sfx.ouch();
  sfx.coinsSound();
  sfx.keepMusic('title', 'story');
  sfx.keepMusic('ships', 'story');
  sfx.keepMusic('crabInk', 'story');
  sfx.keepMusic('sharkFight', 'storm');
  sfx.keepMusic('done', 'story');
  sfx.stopRain();
  sfx.dispose();
});

test('makeKraken headless step determinism across identical seeds', () => {
  const runOnce = () => {
    const inst = makeKraken(headlessSvc(1234));
    const empty = { held: new Set<string>(), pressed: new Set<string>(), taps: [] };
    // Tap the play button to start the game
    inst.step({ ...empty, taps: [{ x: 800, y: 128 }] });
    for (let i = 0; i < 180; i++) inst.step(empty);
    const out = { summary: inst.summary(), status: inst.status() };
    inst.dispose();
    return out;
  };
  assert.deepEqual(runOnce(), runOnce());
});

test('Rock Giant stars() awards smash, speed, and sneak stars accurately', () => {
  const g = newGame(7);
  assert.equal(stars(g).count, 0, 'not won yet => 0 stars');

  g.phase = 'won';
  g.houses = 12;
  g.smashed = 9;
  g.endT = PAR_TIME;
  g.townHurt = 25;
  assert.deepEqual(stars(g), { smash: true, speed: true, sneak: true, count: 3 });

  g.smashed = 8;
  g.endT = PAR_TIME + 1;
  g.townHurt = 26;
  assert.deepEqual(stars(g), { smash: false, speed: false, sneak: false, count: 0 });
});
