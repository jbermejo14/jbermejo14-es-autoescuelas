import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listSitePages } from '../lib/pages';
import {
  PAGE_META_MAX_DESCRIPTION_LENGTH,
  PAGE_META_MAX_FULL_TITLE_LENGTH,
  PAGE_META_MIN_DESCRIPTION_LENGTH,
} from '../lib/pageMetadata';
import { passRate } from '../lib/exams';
import { formatPercentPlain } from '../lib/format';
import { examCentres, findResult, HEADLINE, provinces, schoolsWithPage } from '../lib/schools';
import { SITE_NAME } from '../lib/site';

const SEO_LEGAL_PAGES = 3;
const SEO_SAMPLE_SCHOOL = '/autoescuela/z-0252-manlia';
// Portada, rankings y mapa.
const SEO_FIXED_DATA_PAGES = 3;

const pages = listSitePages();

test('lista de rutas: portada, rankings, mapa, provincias, centros, autoescuelas con página y legales', () => {
  const expected = SEO_FIXED_DATA_PAGES + provinces().length + examCentres().length + schoolsWithPage().length + SEO_LEGAL_PAGES;
  assert.equal(pages.length, expected);
  const paths = pages.map((page) => page.meta.path);
  assert.equal(new Set(paths).size, paths.length, 'rutas repetidas');
  assert.ok(paths.every((path) => path.startsWith('/')));
  for (const path of ['/', '/rankings', '/mapa', '/provincia/zaragoza', SEO_SAMPLE_SCHOOL, '/aviso-legal', '/privacidad', '/cookies']) {
    assert.ok(paths.includes(path), `falta ${path}`);
  }
});

test('títulos de 65 caracteres como máximo con la marca', () => {
  for (const page of pages) {
    const full = `${page.meta.title} | ${SITE_NAME}`;
    assert.ok(full.length <= PAGE_META_MAX_FULL_TITLE_LENGTH, `${page.meta.path}: ${full.length} caracteres (${full})`);
  }
});

test('descripciones de 120 a 160 caracteres', () => {
  for (const page of pages) {
    const length = page.meta.description.length;
    assert.ok(
      length >= PAGE_META_MIN_DESCRIPTION_LENGTH && length <= PAGE_META_MAX_DESCRIPTION_LENGTH,
      `${page.meta.path}: ${length} caracteres (${page.meta.description})`,
    );
  }
});

test('títulos y descripciones únicos en todas las páginas', () => {
  const titles = pages.map((page) => page.meta.title);
  const descriptions = pages.map((page) => page.meta.description);
  assert.equal(new Set(titles).size, titles.length, 'títulos repetidos');
  assert.equal(new Set(descriptions).size, descriptions.length, 'descripciones repetidas');
});

test('SEO de la autoescuela de ejemplo: nombre, provincia y porcentaje calculado de los datos', () => {
  const page = pages.find((candidate) => candidate.meta.path === SEO_SAMPLE_SCHOOL);
  const school = schoolsWithPage().find((candidate) => candidate.slug === 'z-0252-manlia');
  assert.ok(page && school);
  const tally = findResult(school.results, HEADLINE);
  assert.ok(tally);
  const rate = passRate(tally);
  assert.ok(rate !== null);
  assert.equal(page.meta.title, `Autoescuela Manlia (Zaragoza): ${formatPercentPlain(rate)} de aprobados`);
  assert.ok(page.meta.description.includes('Z 0252'));
});

test('los títulos de las autoescuelas no se recortan con puntos suspensivos', () => {
  const truncated = pages.filter((page) => page.kind === 'school' && page.meta.title.endsWith('…'));
  assert.deepEqual(truncated.map((page) => page.meta.path), []);
});

test('el turno libre no tiene página', () => {
  assert.ok(pages.every((page) => !/turno-libre/.test(page.meta.path)));
});

test('los títulos de centro empiezan siempre por la misma frase', () => {
  for (const page of pages.filter((candidate) => candidate.kind === 'centre')) {
    assert.ok(page.meta.title.startsWith('Aprobados en el centro de '), page.meta.title);
  }
});

test('las páginas legales no se indexan por el mapa del sitio: se marcan como legal', () => {
  const legal = pages.filter((page) => page.kind === 'legal');
  assert.equal(legal.length, SEO_LEGAL_PAGES);
});
