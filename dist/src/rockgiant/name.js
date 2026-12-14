/**
 * The giant's name (28 November 2026). Justin handed the naming over ("come up with your own name"); the eight-year-old
 * who designed the game has not named him yet, so this is the one place to change it if he does. The townsfolk say it
 * in three recorded lines (lines.ts: rumble1-3): after a change, delete public/games/rock-giant/voice/rumble*.mp3 and run
 * backend/scripts/game_voices.py rock-giant again so the voices say the new name.
 */
export const GIANT_NAME = 'Rumble';
/** "Rumble the Rock Giant", for the title, the certificate and the end card. */
export const GIANT_FULL = `${GIANT_NAME} the Rock Giant`;
