/**
 * The shared game engine (27 November 2026): seeded chance, input as actions, recording and replaying a play, and the
 * registry every page and menu is built from.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { InputState } from '../../src/engine/input.ts';
import { Player, Recorder } from '../../src/engine/record.ts';
import { makeRng } from '../../src/engine/rng.ts';
import { noteFreq } from '../../src/engine/audio.ts';
import type { Input } from '../../src/engine/types.ts';
import { GAMES } from '../../src/registry.ts';

test('the same seed gives the same numbers', () => {
  const a = makeRng(42), b = makeRng(42), c = makeRng(43);
  const xs = Array.from({ length: 50 }, () => a.next());
  assert.deepEqual(xs, Array.from({ length: 50 }, () => b.next()));
  assert.notDeepEqual(xs, Array.from({ length: 50 }, () => c.next()));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
});

test('a key tapped within one step still counts as pressed', () => {
  const s = new InputState();
  s.set('key', 'punch', true);
  s.set('key', 'punch', false);
  const i = s.take();
  assert.ok(i.pressed.has('punch'));
  assert.ok(!i.held.has('punch'));
  assert.equal(s.take().pressed.size, 0, 'a press is reported once');
});

test('letting go of a key does not cancel the same action held on a gamepad', () => {
  const s = new InputState();
  s.set('key', 'left', true);
  s.set('pad', 'left', true);
  s.set('key', 'left', false);
  assert.ok(s.take().held.has('left'));
  s.set('pad', 'left', false);
  assert.ok(!s.take().held.has('left'));
});

test('a recorded play gives back exactly the same input', () => {
  const rng = makeRng(9);
  const s = new InputState();
  const rec = new Recorder('test', 9);
  const seen: Input[] = [];
  const acts = ['left', 'right', 'jump', 'punch'];
  for (let i = 0; i < 600; i++) {
    for (const a of acts) { const r = rng.next(); if (r < 0.04) s.set('key', a, true); else if (r < 0.08) s.set('key', a, false); }
    if (rng.next() < 0.02) { s.set('touch', 'grab', true); s.set('touch', 'grab', false); }
    if (rng.next() < 0.03) s.tap(Math.round(rng.next() * 12800) / 10, Math.round(rng.next() * 7200) / 10);
    const inp = s.take();
    rec.add(inp);
    seen.push(inp);
  }
  const p = new Player(JSON.parse(JSON.stringify(rec.log)));
  for (const want of seen) {
    const got = p.next();
    assert.deepEqual([...got.held].sort(), [...want.held].sort());
    assert.deepEqual([...got.pressed].sort(), [...want.pressed].sort());
    assert.deepEqual(got.taps, want.taps);
  }
  assert.ok(p.done);
});

test('note names become frequencies', () => {
  assert.equal(Math.round(noteFreq('A4')), 440);
  assert.equal(Math.round(noteFreq('C4')), 262);
  assert.equal(noteFreq('nonsense'), 0);
});

test('every game in the registry is complete', async () => {
  const ids = new Set<string>();
  for (const g of GAMES) {
    assert.ok(!ids.has(g.id), `${g.id} is listed twice`);
    ids.add(g.id);
    assert.ok(g.title && g.note && g.blurb && g.href && g.ages, `${g.id} is missing words`);
    if (g.kind === 'frame') { assert.equal(g.href, `/play/${g.id}`); assert.ok(g.reader, `${g.id} needs a plays reader`); continue; }
    assert.equal(g.href, `/play/${g.id}`);
    assert.ok(g.folder && existsSync(new URL(`../../src/${g.folder}/${g.entry || 'cartridge.ts'}`, import.meta.url)), `${g.id} has no ${g.entry || 'cartridge.ts'}`);
    const cart = (await g.load!()).default;
    assert.equal(cart.meta.id, g.id, `${g.id}: the cartridge calls itself ${cart.meta.id}`);
    assert.ok(cart.meta.width > 0 && cart.meta.height > 0);
    const actionIds = cart.meta.actions.map((a) => a.id);
    assert.equal(new Set(actionIds).size, actionIds.length, `${g.id} has two actions with one id`);
    assert.ok(cart.meta.actions.length > 0 || cart.meta.taps, `${g.id} has no way to play`);
    for (const id of cart.voice?.ids || []) assert.ok(cart.voice!.text(id), `${g.id}: voice line ${id} has no words`);
  }
});
