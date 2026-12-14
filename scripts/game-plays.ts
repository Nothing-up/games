/**
 * The playtest report (27 November 2026): read the files made by "Save my plays" under any game and say where the
 * children won, lost, stopped and waited, replaying each play through its game.
 *
 *   pnpm games:plays -- ~/Downloads/rock-giant-plays-2026-11-28.json ~/Desktop/plays/
 *   pnpm games:plays -- plays/ --out reports/playtest-2026-11-28.md
 *
 * Drake's World's own play files are read as well. Folders are read for every .json file in them. The report goes to stdout, or to --out.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { playsInFile, type PlayRecord } from '../src/engine/plays.ts';
import { reportGames, reportMarkdown } from '../src/engine/report.ts';
import type { PlayReader } from '../src/engine/report.ts';
import type { Cartridge } from '../src/engine/types.ts';
import { GAMES } from '../src/registry.ts';
import { isDrakePlay, toEnginePlay } from '../src/drake/plays.ts';

const args = process.argv.slice(2).filter((a) => a !== '--');
const outAt = args.indexOf('--out');
const out = outAt >= 0 ? args.splice(outAt, 2)[1] : '';
if (!args.length) { process.stderr.write('usage: pnpm games:plays -- <plays file or folder> ... [--out report.md]\n'); process.exit(1); }

const files: string[] = [];
for (const a of args) {
  const p = resolve(a);
  if (!existsSync(p)) { process.stderr.write(`not found: ${a}\n`); continue; }
  if (statSync(p).isDirectory()) for (const f of readdirSync(p)) { if (f.endsWith('.json')) files.push(join(p, f)); }
  else files.push(p);
}
const plays: PlayRecord[] = [];
for (const f of files) {
  try {
    const json = JSON.parse(readFileSync(f, 'utf8')) as { kind?: string; plays?: unknown[] };
    // Drake's World's own play files ("Save all my plays" on its campaign page) are read too
    if (json.kind === 'drake-plays' && Array.isArray(json.plays)) plays.push(...json.plays.filter(isDrakePlay).map((p) => toEnginePlay(p, 'mouse')));
    else plays.push(...playsInFile(json));
  } catch { process.stderr.write(`not a plays file: ${f}\n`); }
}
const carts: Record<string, Cartridge | PlayReader | undefined> = {};
for (const g of new Set(plays.map((p) => p.game))) {
  const entry = GAMES.find((x) => x.id === g);
  if (entry?.load) carts[g] = (await entry.load()).default;
  else if (entry?.reader) carts[g] = (await entry.reader()).default;
}
const md = reportMarkdown(reportGames(plays, carts));
if (out) { writeFileSync(out, md + '\n'); process.stderr.write(`${plays.length} plays from ${files.length} files: ${out}\n`); }
else process.stdout.write(md + '\n');
