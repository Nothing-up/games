/**
 * A game's narrator lines as JSON on stdout, for backend/scripts/game_voices.py to give a voice to (27 November 2026).
 * The game's folder has a lines.ts exporting allLines() and, if it likes, VOICE = { name, speed } for Kokoro.
 *
 *   node scripts/game-lines.ts kraken
 */
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gameById } from '../src/registry.ts';

const id = process.argv[2] || '';
const g = gameById(id);
if (!g || !g.folder) { process.stderr.write(`no cartridge game called "${id}" in src/game/registry.ts\n`); process.exit(1); }
const file = resolve(dirname(fileURLToPath(import.meta.url)), `../src/${g.folder}/lines.ts`);
if (!existsSync(file)) { process.stderr.write(`${g.title} has no lines.ts (src/game/${g.folder}/lines.ts)\n`); process.exit(1); }
const m = await import(pathToFileURL(file).href) as { allLines(): { id: string; text: string }[]; VOICE?: { name?: string; speed?: number } };
process.stdout.write(JSON.stringify({ game: g.id, voice: m.VOICE ?? {}, lines: m.allLines() }, null, 1) + '\n');
