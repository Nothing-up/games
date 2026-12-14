/**
 * Inky the Kraken: every line the narrator says. The player is five and does not read yet (27 November, Justin's son:
 * "talk out loud"), so every instruction is spoken. backend/scripts/game_voices.py kraken gives each line a voice with
 * Kokoro-82M and saves it as public/games/kraken/voice/<id>.mp3; a line with no recording falls back to the browser's own
 * speech.
 */
/** The narrator's Kokoro voice: a warm storyteller, a touch slow for a five-year-old. */
export const VOICE = { name: 'af_heart', speed: 0.92 };

export const LINES = {
  intro: 'This is Inky, the giant kraken of the deep, dark sea!',
  intro2: "Sailors are in Inky's sea! Tap a ship to grab them!",
  hintShip: 'Tap a ship!',
  wave2: 'More ships! Get them, Inky!',
  wave3: 'Here come even more ships!',
  waveDone: 'Great throwing!',
  crabComing: 'Uh oh. Something big is coming...',
  crabHere: "It's the giant crab! Squirt ink in its eyes! Tap the crab!",
  hintCrab: 'Tap the crab to squirt ink!',
  crabBlind: "It can't see! Now grab its claws! Tap a claw!",
  hintClaw: 'Tap a claw!',
  oneClaw: 'Got one! Now the other claw!',
  crabThrown: 'You did it! Inky threw the giant crab far, far away!',
  crown: 'Inky is the King of the Deep, Dark Sea!',
  again: 'Tap to play again!',
  // the upgrades of 27 November: new ships, treasure, the sticker book, your own roar
  pirate: 'Here comes a pirate ship! And a great big galleon!',
  treasure: 'Treasure! Tap it, quick!',
  sticker: 'A new sticker!',
  roarAsk: 'Roar into the microphone! Big and loud!',
  roarDone: 'What a roar!',
  // the second round: aimed throws, and a crab that guards its eyes (28 November: swish to throw, a tap still works)
  aim: 'Swish your finger to throw him!',
  wait: 'Wait for its eyes to peek out!',
  // the third round: Inky's Sea, and the crown's jewels
  seaHello: "Inky's Sea! Ships and ships, for ever and ever!",
  jewel: "A new jewel for Inky's crown!",
  whale: 'Hello, whale!',
  // the fourth round (28 November): the crab's last stand, and the stormy sea with the giant shark
  lastStand: 'Uh oh! The crab is very cross! Here comes a great big wave!',
  lastTap: 'Tickle the crab, quick! Tap tap tap!',
  hintLast: 'Tap the crab! Quick, quick, quick!',
  lastWin: 'Hooray! The crab is all dizzy! Now grab the other claw!',
  stormOpen: 'A stormy sea is waiting! Tap the lightning to go there!',
  stormHello: 'The stormy sea! Lightning, rain and great big waves! Tap the ships, Inky!',
  stormWave2: 'More ships in the storm!',
  sharkComing: 'Uh oh. Something big is swimming in the storm...',
  sharkHere: "It's the giant shark! When it zooms at Inky, tap its nose!",
  sharkCharge: 'Here it comes! Tap its nose!',
  sharkBump: 'Boing! Inky is much too big to bite!',
  sharkInk: 'Ink in its eyes! Now watch out!',
  hintShark: "Tap the shark's nose when it zooms in!",
  sharkDizzy: 'The shark is so dizzy! Now grab it! Tap the shark!',
  hintGrab: 'Tap the shark to grab it!',
  sharkBye: 'Whoosh! Inky tossed the giant shark far away! Bye bye, shark!',
  stormCrown: 'Inky is the King of the Stormy Sea!',
  // the fifth round (28 November): the super roar, style, treasure that lasts and its shop, and the big voyage
  roarReady: "Inky's super roar is ready! Tap Inky!",
  superRoar: 'Super roar! Everybody overboard!',
  superThrow: 'Super throw!',
  doubleSplash: 'Double splash!',
  golden: 'A golden sailor! Treasure for Inky!',
  starfish: 'Starfish for Inky!',
  shop: "Inky's treasure shop! Tap a picture!",
  buy: 'Ooh! Lovely!',
  needMore: 'Catch more treasure for that one!',
  mapStorm: 'Next stop, the stormy sea! Tap to sail!',
  mapBay: 'Next stop, Treasure Bay! Tap to sail!',
  mapDeep: "Inky's big voyage! First, the deep, dark sea!",
  bayHello: 'Treasure Bay! Grab the sailors and catch the treasure, quick!',
  bayCrown: 'Inky is the King of ALL the seas!',
  // the sixth round (28 November): other ways of saying the lines heard most, so she does not nag (see ALTS)
  hintShip_2: 'Tap a ship, Inky!',
  hintShip_3: 'Where are the sailors? Tap a ship!',
  waveDone_2: 'Splendid splashing!',
  waveDone_3: 'What a big, strong kraken!',
  again_2: 'Again? Tap the big button!',
  sticker_2: 'Ooh, a sticker for your book!',
  sticker_3: 'Another sticker!',
  treasure_2: 'Shiny treasure! Tap it, quick!',
  wave2_2: 'Here come more sailors!',
  hintCrab_2: "Squirt ink in the crab's eyes! Tap the crab!",
  hintClaw_2: 'Grab a claw! Tap it!',
  starfish_2: 'Starfish! Well done, Inky!',
  buy_2: 'Inky loves it!',
  buy_3: 'How lovely!',
  roarReady_2: 'Tap Inky for a super roar!',
  sharkCharge_2: 'Watch out! Tap its nose!',
  hintShark_2: 'Bonk its nose when it zooms in!',
  hintLast_2: 'Tickle tickle! Tap the crab!',
  // the seventh round (28 November): a surprise each day, the baby kraken, their own voices and drawings
  day_golden: "It's golden sailor day! Look for the shiny sailors!",
  day_rainbow: 'Look out for the rainbow ship today!',
  day_hat: 'Inky has a party hat today!',
  day_disco: 'The jellyfish are having a disco!',
  day_stars: 'Lots of shooting stars tonight! Tap the sky!',
  babyHatch: 'The egg hatched! A baby kraken!',
  babyGrow: 'The baby kraken is growing!',
  babyBig: "Baby kraken is all grown up! It's Inky's best friend!",
  voicePick: 'Tap a picture, then shout!',
  askSplash: 'Shout SPLASH! Now!',
  askHooray: 'Shout HOORAY! Now!',
  voiceDone: 'Brilliant!',
  camAsk: 'Draw a ship on white paper, then take a photo of it!',
  camDone: 'Your ship is sailing in the sea!',
} as const;

/** The lines with other ways of saying them: the narrator picks one at random each time (the game's log keeps the main id). */
export const ALTS: Partial<Record<keyof typeof LINES, (keyof typeof LINES)[]>> = {
  hintShip: ['hintShip_2', 'hintShip_3'], waveDone: ['waveDone_2', 'waveDone_3'], again: ['again_2'],
  sticker: ['sticker_2', 'sticker_3'], treasure: ['treasure_2'], wave2: ['wave2_2'], hintCrab: ['hintCrab_2'],
  hintClaw: ['hintClaw_2'], starfish: ['starfish_2'], buy: ['buy_2', 'buy_3'], roarReady: ['roarReady_2'],
  sharkCharge: ['sharkCharge_2'], hintShark: ['hintShark_2'], hintLast: ['hintLast_2'],
};

export type LineId = keyof typeof LINES | `n${number}`;

/** Inky counts every sailor he throws, out loud: n1 "One!" to n15 "Fifteen!". */
export const NUMBER_WORDS = [
  'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
];

export function allLines(): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = Object.entries(LINES).map(([id, text]) => ({ id, text }));
  NUMBER_WORDS.forEach((w, i) => out.push({ id: `n${i + 1}`, text: `${w}!` }));
  return out;
}

export function lineText(id: LineId): string {
  if (id.startsWith('n')) return `${NUMBER_WORDS[Number(id.slice(1)) - 1] || ''}!`;
  return LINES[id as keyof typeof LINES] || '';
}
