/**
 * The Harbour: what the narrator says (28 November 2026). The little brother does not read yet, so everything Inky
 * needs to know is spoken. backend/scripts/game_voices.py harbour gives each line a voice; a line with no recording
 * falls back to the browser's own speech.
 *
 * The second round (28 November): the giant is Rumble now (his name in Rock Giant too), and there are lines for the
 * team-ups, the super roar, golden sailors, swishing a barrel, the super throw, the giant's super punch and
 * ground-pound, and the starfish at the end.
 */
export const VOICE = { name: 'af_heart', speed: 0.95 };

export const LINES = {
  intro: 'Rumble the Rock Giant and Inky! Save the harbour together!',
  ships: 'Ships are coming! Inky, tap the ships!',
  moreShips: 'More ships! Keep going!',
  swat: 'Swat!',
  firstSink: 'You sank a ship! Tap the cannonballs too, to keep the giant safe!',
  sunk: 'Glug glug!',
  gemToss: 'Inky threw a gem to the giant!',
  flagship: "Here comes the Admiral's big ship! Throw things at it, and tap it, Inky!",
  flagshipDown: 'Down it goes!',
  win: 'You did it together! The harbour is saved!',
  lose: 'Oh no! Try again, Rumble. Inky will help!',
  teamUpFirst: 'Team-up! You both hit the same ship, so it goes crash!',
  teamUp: 'Team-up!',
  roarReady: 'Inky is full of roar! Tap Inky!',
  superRoar: 'Super roar!',
  golden: 'A golden sailor! Treasure for Rumble!',
  floatHint: 'A barrel in the sea! Inky, swish it at a ship!',
  superThrow: 'Super throw!',
  passBack: 'Catch it, Rumble!',
  superPunch: 'Super punch!',
  pound: 'Ground pound!',
  starfish: 'Starfish for you both!',
} as const;

export type LineId = keyof typeof LINES;
export const VOICE_IDS = Object.keys(LINES) as LineId[];
export function allLines(): { id: string; text: string }[] { return Object.entries(LINES).map(([id, text]) => ({ id, text })); }
export function lineText(id: string): string { return LINES[id as LineId] || ''; }
