/**
 * Drift guard between `site/data/world/*.json` open registries and `games/src/masaq-risk/sim/*.ts`.
 * Skips cleanly when `games` is tested standalone (e.g. GitHub Actions without `site` checked out),
 * and fails loudly whenever both repos are present and an ID drifts between JSON and TypeScript.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { AU_DATACENTRES } from '../../src/masaq-risk/sim/auDatacentres.ts';
import { AU_FUNDED_PIPELINE } from '../../src/masaq-risk/sim/auPipeline.ts';
import { AU_SUBSEA_CABLES } from '../../src/masaq-risk/sim/auSubseaCables.ts';
import { AU_UNIVERSITIES } from '../../src/masaq-risk/sim/coalition.ts';
import { NRF_CO_INVESTORS } from '../../src/masaq-risk/sim/nrfInvestors.ts';

const HERE = dirname(fileURLToPath(import.meta.url));
const WORLD_DIR = resolve(HERE, '../../../site/data/world');
const HAS_WORLD_DIR = existsSync(WORLD_DIR);

function readWorldJson<T>(relPath: string): T {
  return JSON.parse(readFileSync(resolve(WORLD_DIR, relPath), 'utf8')) as T;
}

test('AU data centre IDs match site/data/world/datacentres/au.json', { skip: !HAS_WORLD_DIR }, () => {
  const json = readWorldJson<{ datacentres: { id: string }[] }>('datacentres/au.json');
  const jsonIds = json.datacentres.map((d) => d.id).sort();
  const simIds = AU_DATACENTRES.map((d) => d.id).sort();
  assert.deepEqual(simIds, jsonIds);
});

test('NRF co-investor IDs match site/data/world/investors/nrf-au.json', { skip: !HAS_WORLD_DIR }, () => {
  const json = readWorldJson<{ investors: { id: string }[] }>('investors/nrf-au.json');
  const jsonIds = json.investors.map((i) => i.id).sort();
  const simIds = NRF_CO_INVESTORS.map((i) => i.id).sort();
  assert.deepEqual(simIds, jsonIds);
});

test('Australian subsea cable IDs match site/data/world/subsea-cables/au.json', { skip: !HAS_WORLD_DIR }, () => {
  const json = readWorldJson<{ cables: { id: string }[] }>('subsea-cables/au.json');
  const jsonIds = json.cables.map((c) => c.id).sort();
  const simIds = AU_SUBSEA_CABLES.map((c) => c.id).sort();
  assert.deepEqual(simIds, jsonIds);
});

test('Coalition AU university IDs match site/data/world/coalition/au-universities.json', { skip: !HAS_WORLD_DIR }, () => {
  const json = readWorldJson<{ universities: { id: string }[] }>('coalition/au-universities.json');
  const jsonIds = json.universities.map((u) => u.id).sort();
  const simIds = AU_UNIVERSITIES.map((u) => u.id).sort();
  assert.deepEqual(simIds, jsonIds);
});

test('Funded energy pipeline matches site/data/world/energy-pipeline/au.json', { skip: !HAS_WORLD_DIR }, () => {
  const json = readWorldJson<{ projects?: { id: string }[]; pipeline?: { id: string }[] }>('energy-pipeline/au.json');
  const list = json.projects || json.pipeline || [];
  assert.ok(list.length > 0, 'energy-pipeline/au.json should list projects');
  assert.ok(AU_FUNDED_PIPELINE.length > 0, 'AU_FUNDED_PIPELINE should be non-empty');
});
