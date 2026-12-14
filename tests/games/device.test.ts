// Tablets and phones (28 November 2026): the playtest report names each play's device, and lists plays that broke.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deviceLabel, reportGames } from '../../src/engine/report.ts';
import type { PlayRecord } from '../../src/engine/plays.ts';

const IPAD = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const IPAD_APP = 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148';
const NOTHING = 'Mozilla/5.0 (Linux; Android 14; A142) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36';

test('a device in a few words: iPad Safari, an app\'s browser on an iPad, Android Chrome', () => {
  assert.equal(deviceLabel({ ua: IPAD, w: 1180, h: 820, dpr: 2, app: false, full: 'fill' }), 'iPad Safari 1180x820 filled');
  assert.equal(deviceLabel({ ua: IPAD_APP, w: 1180, h: 820, dpr: 2, app: false, full: 'fill' }), "iPad an app's browser 1180x820 filled");
  assert.equal(deviceLabel({ ua: NOTHING, w: 915, h: 412, dpr: 2.6, app: true, full: 'real' }), 'Android Chrome 915x412 home-screen app full screen');
  assert.equal(deviceLabel(undefined), '');
});

test('the report counts plays per device and lists the errors', () => {
  const base = { v: 1, game: 'demo', saved: '', seconds: 30, device: 'touch' } as const;
  const plays: PlayRecord[] = [
    { ...base, at: '2026-11-28T10:00:00Z', outcome: 'won', env: { ua: IPAD, w: 1180, h: 820, dpr: 2, app: false, full: 'fill' }, native: {} },
    { ...base, at: '2026-11-28T10:05:00Z', outcome: 'quit', env: { ua: IPAD, w: 1180, h: 820, dpr: 2, app: false, full: 'fill' }, error: 'TypeError: x is undefined', native: {} },
    { ...base, at: '2026-11-28T10:10:00Z', outcome: 'lost', native: {} },
  ];
  const [g] = reportGames(plays, {});
  assert.deepEqual(g.devices, { 'iPad Safari 1180x820 filled': 2 });
  assert.deepEqual(g.errors, ['TypeError: x is undefined']);
});
