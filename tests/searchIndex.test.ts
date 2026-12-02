import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSearchIndex } from '../lib/searchIndex';
import type { School } from '../lib/schools';

function school(overrides: Partial<School>): School {
  return {
    code: 'Z0001',
    name: 'MU/OZ',
    displayName: 'Muñoz',
    slug: 'z0001-munoz',
    sections: ['01'],
    exams: 100,
    freeTurn: false,
    hasPage: true,
    province: 'Zaragoza',
    results: [],
    byProvince: [],
    byExamCentre: [],
    ...overrides,
  };
}

test('el índice usa el nombre para mostrar y la provincia principal', () => {
  assert.deepEqual(buildSearchIndex([school({})]), [
    { code: 'Z0001', name: 'Muñoz', province: 'Zaragoza', slug: 'z0001-munoz' },
  ]);
});

test('el índice omite las autoescuelas sin página', () => {
  assert.deepEqual(buildSearchIndex([school({ hasPage: false })]), []);
});

test('el índice omite las autoescuelas sin provincia', () => {
  assert.deepEqual(buildSearchIndex([school({ province: null })]), []);
});
