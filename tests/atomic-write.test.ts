import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeJsonAtomically } from '../lib/atomic-write';

const createdFolders: string[] = [];

function temporaryFolder(): string {
  const folder = mkdtempSync(join(tmpdir(), 'es-autoescuelas-test-'));
  createdFolders.push(folder);
  return folder;
}

after(() => {
  for (const folder of createdFolders) rmSync(folder, { recursive: true, force: true });
});

test('escribe un JSON válido y no deja .tmp', () => {
  const folder = temporaryFolder();
  const path = join(folder, 'datos.json');
  writeJsonAtomically(path, { a: 1, b: ['x'] });
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), { a: 1, b: ['x'] });
  assert.deepEqual(readdirSync(folder), ['datos.json']);
});

test('si falla la serialización, el fichero previo queda intacto y no hay .tmp', () => {
  const folder = temporaryFolder();
  const path = join(folder, 'datos.json');
  writeFileSync(path, '{"previo":true}');
  const circular: Record<string, unknown> = {};
  circular.self = circular;
  assert.throws(() => writeJsonAtomically(path, circular));
  assert.equal(readFileSync(path, 'utf8'), '{"previo":true}');
  assert.deepEqual(readdirSync(folder), ['datos.json']);
});

test('si falla el renombrado, se borra el .tmp y se relanza el error', () => {
  const folder = temporaryFolder();
  const path = join(folder, 'destino');
  mkdirSync(path);
  writeFileSync(join(path, 'ocupa.txt'), 'x');
  assert.throws(() => writeJsonAtomically(path, { a: 1 }));
  assert.deepEqual(readdirSync(folder), ['destino']);
});
