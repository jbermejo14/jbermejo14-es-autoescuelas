import { test } from 'node:test';
import assert from 'node:assert/strict';
import { filterSearchIndex, normalizeSearchText, SEARCH_MAX_RESULTS } from '../lib/searchFilter';
import type { SearchIndexEntry } from '../lib/searchIndex';

function searchEntry(code: string, name: string, province = 'Zaragoza'): SearchIndexEntry {
  return { code, name, province, slug: `${code}-${name}`.toLowerCase().replaceAll(' ', '-') };
}

const SEARCH_ENTRIES = [
  searchEntry('Z 0252', 'Manlia'),
  searchEntry('A 0005', 'Estopiñán'),
  searchEntry('M 0100', 'Autoescuela Manila'),
  searchEntry('B 0001', 'Pérez'),
];

test('normalizeSearchText: minúsculas, sin acentos y espacios colapsados', () => {
  assert.equal(normalizeSearchText('  Estopiñán   SL '), 'estopinan sl');
});

test('filtra por nombre sin distinguir mayúsculas ni acentos', () => {
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, 'ESTOPINAN').map((entry) => entry.code), ['A 0005']);
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, 'perez').map((entry) => entry.code), ['B 0001']);
});

test('filtra por código con o sin espacio', () => {
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, 'z 0252').map((entry) => entry.name), ['Manlia']);
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, 'z0252').map((entry) => entry.name), ['Manlia']);
});

test('las coincidencias que empiezan por la consulta van primero', () => {
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, 'man').map((entry) => entry.code), ['Z 0252', 'M 0100']);
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, 'escuela man').map((entry) => entry.code), ['M 0100']);
});

test('consultas demasiado cortas o vacías no devuelven nada', () => {
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, ''), []);
  assert.deepEqual(filterSearchIndex(SEARCH_ENTRIES, ' m '), []);
});

test('devuelve como mucho 20 resultados', () => {
  const many = Array.from({ length: 50 }, (_, index) => searchEntry(`X ${index}`, `Autoescuela ${index}`));
  assert.equal(filterSearchIndex(many, 'autoescuela').length, SEARCH_MAX_RESULTS);
});
