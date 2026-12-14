/**
 * Rock Giant's voices (27 November 2026): the townsfolk's shouts and the Clockwork Colossus's taunts. The player is
 * eight and reads, so nothing here is an instruction: these are the town reacting. backend/scripts/game_voices.py
 * rock-giant gives each line a voice with Kokoro-82M (public/games/rock-giant/voice/<id>.mp3); with no file the
 * browser's own speech says it.
 */
import { GIANT_NAME } from './name.ts';

/** A Tudor town, so an English voice; the view plays the Colossus's lines slowed down, for a big iron voice. */
export const VOICE = { name: 'bm_george', speed: 1.05 };

export const SHOUTS = {
  // the giant has a name (name.ts): the town knows who is coming
  rumble1: `It's ${GIANT_NAME}!`,
  rumble2: `${GIANT_NAME}'s coming!`,
  rumble3: `Run, it's ${GIANT_NAME}!`,
  run1: 'Run away!',
  run2: "It's the giant!",
  run3: 'Help! Help!',
  run4: 'Mind the rocks!',
  fire: 'Fire!',
  where: 'Where did it go?',
  gate: 'Hold the gate!',
  gateDown: 'The gate is down!',
  putDown: 'Put me down!',
  hot: 'Hot! Hot! Hot!',
  // 28 November, third pass: the town's new defences and toys, each heard when it happens (view.ts)
  shields: 'Raise the shields!',
  scatter: 'Run for it!',
  tower: 'Up on the tower!',
  bell: 'Ring the bell!',
  alarm: 'Wake up, everybody!',
  drawbridge: 'Hold the drawbridge!',
  drawbridgeDown: 'The drawbridge is down!',
  windmill: 'My windmill!',
  bridge: 'Not the bridge!',
  fountain: 'My wishing well!',
  hay: 'My hay!',
  timber: 'Look out below!',
  catapult: 'Load the catapult!',
} as const;

export const COLOSSUS = {
  bossIntro: 'Tick tock, rock giant. Your time is up!',
  bossAngry: 'Now you have really wound me up!',
  bossHit: 'Ow! My springs!',
  bossDown: 'My gears! My lovely gears!',
  bossFrantic: 'Tick tock! Tick tock! Faster and faster!',
  armour: 'Ha! Iron armour!',
  plateOff: 'My armour!',
  plates: 'Not my plates!',
  clockOpen: 'Oh no! My clock!',
  bullseye: 'Ow! Right in the clock!',
} as const;

export type ShoutId = keyof typeof SHOUTS;
export type ColossusId = keyof typeof COLOSSUS;
export const LINES = { ...SHOUTS, ...COLOSSUS };
export type LineId = keyof typeof LINES;
export const VOICE_IDS = Object.keys(LINES) as LineId[];

export function allLines(): { id: string; text: string }[] {
  return Object.entries(LINES).map(([id, text]) => ({ id, text }));
}
export const lineText = (id: string) => LINES[id as LineId] || '';
