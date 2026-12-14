/**
 * Rock Giant's gem jar and first-minute coach (27 November 2026). In node there is no browser storage, so the jar
 * starts empty every time and the coach always teaches, which is what these check.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { newGame, step, NO_KEYS, type Keys } from '../../src/rockgiant/sim.ts';
import { SKINS, addPlay, current, loadJar, nextSkin, unlocked } from '../../src/rockgiant/skins.ts';
import { Coach } from '../../src/rockgiant/tutorial.ts';

test('the gem jar fills across plays and unlocks the giants in order; Crystal needs a win', () => {
  const jar = loadJar();
  assert.deepEqual(SKINS.filter((s) => unlocked(s, jar)).map((s) => s.id), ['stone']);
  assert.deepEqual(addPlay(jar, 25, false).map((s) => s.id), ['lava']);
  assert.deepEqual(addPlay(jar, 40, true).map((s) => s.id), ['ice', 'crystal']);
  assert.equal(jar.gems, 65);
  assert.deepEqual(addPlay(jar, 90, false).map((s) => s.id), ['gold']);
  assert.equal(nextSkin(jar).id, 'lava', 'S moves to the next open giant');
  assert.equal(current(jar).id, 'lava');
  for (let i = 0; i < 4; i++) nextSkin(jar);
  assert.equal(current(jar).id, 'stone', 'and wraps round');
});

test('the coach teaches walk, grab, throw and punch in the first seconds of a real game, then steps aside', () => {
  const g = newGame(7);
  const coach = new Coach();
  assert.ok(coach.on);
  const done: string[] = [];
  const play = (keys: Partial<Keys>, steps: number) => {
    for (let i = 0; i < steps; i++) {
      step(g, { ...NO_KEYS, ...keys });
      const d = coach.step(g, g.events, 1 / 60);
      if (d) done.push(d);
    }
  };
  play({ right: true }, 30);
  // the rock by the road is at x 420: walk up to it and grab it, throw it at the house, then punch the house
  while (g.giant.x < 400) play({ right: true }, 1);
  play({ grab: true }, 1); play({}, 20);
  play({ grab: true }, 1); play({}, 40);
  while (g.giant.x < 470) play({ right: true }, 1);
  play({ punch: true }, 1); play({}, 30);
  play({ jump: true }, 1); play({}, 90);
  for (const s of ['walk', 'grab', 'throw', 'punch', 'stomp']) assert.ok(done.includes(s), `never finished "${s}" (done: ${done.join(', ')})`);
});
