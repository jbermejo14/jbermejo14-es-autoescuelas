import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import HomePage from '../app/page';
import SchoolPage, {
  generateMetadata as schoolMetadata,
  generateStaticParams as schoolParams,
} from '../app/autoescuela/[slug]/page';
import ProvincePage, { generateStaticParams as provinceParams } from '../app/provincia/[slug]/page';
import ExamCentrePage, { generateStaticParams as centreParams } from '../app/centro-examen/[slug]/page';
import sitemap from '../app/sitemap';
import { passRate } from '../lib/exams';
import { THEORY_B } from '../lib/labels';
import { formatExams, formatPercent, formatPeriod } from '../lib/format';
import { mergeResults, summarizeResult } from '../lib/results';
import { provinceComparisons, schoolSectionsText } from '../lib/schoolView';
import {
  examCentres,
  findResult,
  HEADLINE,
  loadDataset,
  MIN_EXAMS_FOR_RATE,
  provinces,
  schoolsWithPage,
} from '../lib/schools';
import type { School } from '../lib/schools';
import { DGT_LISTING_URL, unrankedNotice } from '../lib/texts';

const PAGES_SCHOOL_SLUG = 'z-0252-manlia';
// Portada, rankings y mapa.
const PAGES_FIXED_DATA_PAGES = 3;
const PAGES_PROVINCE_SLUG = 'zaragoza';
const PAGES_FORBIDDEN = /mejor autoescuela/i;
const PAGES_SOURCE_DIRECTORIES = ['app', 'components'];
const PAGES_BASE_PATH = '/es/autoescuelas';

type PagesProps = { params: Promise<{ slug: string }> };

async function pagesRender(page: (props: PagesProps) => Promise<React.JSX.Element>, slug: string) {
  return renderToStaticMarkup(await page({ params: Promise.resolve({ slug }) }));
}

function pagesAssertDataNotice(html: string): void {
  assert.ok(html.includes(formatPeriod(loadDataset().period)), 'falta el periodo');
  assert.ok(html.includes('Aprobados = aptos / exámenes realizados en esa prueba.'), 'falta la definición');
  assert.ok(html.includes('“A la primera” = parte de los aprobados'), 'falta la definición de a la primera');
  assert.ok(html.includes(`href="${DGT_LISTING_URL}"`), 'falta el enlace a la fuente');
  assert.ok(html.includes('no mide la calidad de una autoescuela'), 'falta el aviso de límites');
  assert.ok(!PAGES_FORBIDDEN.test(html));
}

function pagesCount(html: string, pattern: RegExp): number {
  return html.match(pattern)?.length ?? 0;
}

function pagesNationalHeadlineText(): string {
  const tally = findResult(loadDataset().national, HEADLINE);
  assert.ok(tally);
  const rate = passRate(tally);
  assert.ok(rate !== null);
  return formatPercent(rate);
}

function pagesSample(): School {
  const school = schoolsWithPage().find((candidate) => candidate.slug === PAGES_SCHOOL_SLUG);
  assert.ok(school);
  return school;
}

function pagesFewExams(school: School): number {
  const few = school.results.find(
    (entry) => entry.passed + entry.failed > 0 && entry.passed + entry.failed < MIN_EXAMS_FOR_RATE,
  );
  assert.ok(few, 'la autoescuela de ejemplo debe tener una prueba con pocos exámenes');
  return few.passed + few.failed;
}

function pagesSourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const full = join(directory, name);
    if (statSync(full).isDirectory()) return pagesSourceFiles(full);
    return full.endsWith('.tsx') ? [full] : [];
  });
}

test('generateStaticParams: una entrada por provincia, centro y autoescuela con página', () => {
  assert.equal(provinceParams().length, provinces().length);
  assert.equal(centreParams().length, examCentres().length);
  assert.equal(schoolParams().length, schoolsWithPage().length);
});

test('portada: h1, buscador, medias nacionales, 52 provincias, FAQ y migas', () => {
  const html = renderToStaticMarkup(<HomePage />);
  assert.ok(html.includes('Aprobados por autoescuela: datos oficiales de la DGT'));
  assert.equal(pagesCount(html, /<h1/g), 1);
  assert.ok(html.includes('type="search"'));
  assert.ok(html.includes('Práctico del B'));
  assert.ok(html.includes(pagesNationalHeadlineText()), 'media nacional del práctico del B');
  // La vista previa de rankings repite algunas provincias: se cuentan las distintas.
  assert.equal(new Set(html.match(/href="\/provincia\/[^"]+"/g)).size, provinces().length);
  assert.ok(html.includes('<ol'), 'las migas son una lista ordenada');
  assert.ok(html.includes('"@type":"FAQPage"'));
  assert.ok(html.includes('"@type":"BreadcrumbList"'));
  pagesAssertDataNotice(html);
});

test('portada: el HTML no incluye el índice de autoescuelas ni el dataset', () => {
  const html = renderToStaticMarkup(<HomePage />);
  assert.ok(html.length < 100_000, `HTML de ${html.length} caracteres`);
  assert.ok(!html.includes(PAGES_SCHOOL_SLUG));
});

test('autoescuela: totales, comparación con etiquetas de ámbito, tablas accesibles y aviso', async () => {
  const html = await pagesRender(SchoolPage, PAGES_SCHOOL_SLUG);
  assert.ok(html.includes('<h1'));
  assert.ok(html.includes('Autoescuela Manlia'));
  assert.ok(html.includes('(total)'));
  assert.ok(html.includes('% aprobados en la provincia'));
  assert.ok(html.includes('Exámenes (práctico B) en la provincia'));
  assert.ok(html.includes('% aprobados en este centro'));
  assert.ok(html.includes('<caption'));
  assert.ok(html.includes('scope="col"') && html.includes('scope="row"'));
  assert.ok(html.includes('"@type":"BreadcrumbList"'));
  assert.ok(html.includes('href="/provincia/zaragoza"'));
  assert.ok(html.includes('Sección: 01.') || html.includes('Secciones: '));
  pagesAssertDataNotice(html);
});

test('autoescuela: pruebas con pocos exámenes muestran « pocos exámenes (n) » con su n', async () => {
  const html = await pagesRender(SchoolPage, PAGES_SCHOOL_SLUG);
  assert.ok(html.includes(`pocos exámenes (${pagesFewExams(pagesSample())})`));
});

test('provincia: media, clasificación con enlaces, centros de examen y aviso', async () => {
  const html = await pagesRender(ProvincePage, PAGES_PROVINCE_SLUG);
  assert.ok(html.includes('<h1'));
  assert.ok(html.includes('Zaragoza'));
  assert.ok(html.includes('Aprobados en la provincia'));
  assert.ok(html.includes('href="/centro-examen/zaragoza-'));
  assert.ok(html.includes('<caption'));
  assert.ok(html.includes('"@type":"BreadcrumbList"'));
  assert.ok(html.includes('href="#como-leer-los-datos"'), 'falta el enlace a « Cómo leer estos datos »');
  assert.ok(html.includes('id="como-leer-los-datos"'));
  pagesAssertDataNotice(html);
});

test('provincia: el turno libre va aparte, con su porcentaje, y no entra en la clasificación', async () => {
  const province = provinces().find((candidate) => candidate.slug === PAGES_PROVINCE_SLUG);
  assert.ok(province);
  const freeResults = mergeResults(province.schools.filter((school) => school.freeTurn).map((school) => school.results));
  const summary = summarizeResult(freeResults, THEORY_B);
  assert.ok(summary && summary.rate !== null);
  const html = await pagesRender(ProvincePage, PAGES_PROVINCE_SLUG);
  assert.ok(html.includes('Turno libre (sin autoescuela)'));
  assert.ok(html.includes(formatPercent(summary.rate)));
  assert.ok(html.includes(formatExams(summary.exams)));
  assert.ok(!html.includes('Turno Libre</'), 'no debe haber una fila de clasificación para el turno libre');
});

test('enlaces a /autoescuela/ siempre con <a href> y basePath, nunca con next/link', async () => {
  const html = await pagesRender(ProvincePage, PAGES_PROVINCE_SLUG);
  assert.ok(html.includes(`href="${PAGES_BASE_PATH}/autoescuela/`));
  assert.ok(!html.includes('href="/autoescuela/'));
  for (const directory of PAGES_SOURCE_DIRECTORIES) {
    for (const file of pagesSourceFiles(directory)) {
      const source = readFileSync(file, 'utf8');
      if (!source.includes("from 'next/link'")) continue;
      assert.ok(!/schoolPath|\/autoescuela/.test(source), `${file} enlaza a /autoescuela/ con next/link`);
    }
  }
});

test('centro de examen: media, clasificación en este centro y aviso', async () => {
  const centre = examCentres().find((candidate) => candidate.slug.startsWith('zaragoza-'));
  assert.ok(centre);
  const html = await pagesRender(ExamCentrePage, centre.slug);
  assert.ok(html.includes('Aprobados en este centro'));
  assert.ok(html.includes('"@type":"BreadcrumbList"'));
  pagesAssertDataNotice(html);
});

test('secciones: singular, plural y vacías', () => {
  assert.equal(schoolSectionsText(['01']), 'Sección: 01.');
  assert.equal(schoolSectionsText(['01', '02']), 'Secciones: 01, 02.');
  assert.equal(schoolSectionsText(['']), '');
  assert.equal(schoolSectionsText([]), '');
  assert.equal(schoolSectionsText(['01', ' ']), 'Sección: 01.');
});

test('comparación por provincia: descarta filas sin práctico del B y ordena por sus exámenes', () => {
  const sample = pagesSample();
  const headline = sample.results.filter((entry) => entry.examType === HEADLINE.examType && entry.licence === HEADLINE.licence);
  const small = headline.map((entry) => ({ ...entry, passed: 1, failed: 1, passedFirst: 1 }));
  const school: School = {
    ...sample,
    byProvince: [
      { province: 'Huesca', results: small },
      { province: 'Zaragoza', results: headline },
      { province: 'Teruel', results: [] },
    ],
  };
  const rows = provinceComparisons(school);
  assert.deepEqual(rows.map((row) => row.placeName), ['Zaragoza', 'Huesca']);
  assert.ok(rows[0].exams > rows[1].exams);
});

test('avisos de autoescuelas sin clasificar: singular y plural', () => {
  assert.ok(unrankedNotice(1, 'en Zaragoza').startsWith('1 autoescuela más examina en Zaragoza'));
  assert.ok(unrankedNotice(3, 'en Zaragoza').startsWith('3 autoescuelas más examinan en Zaragoza'));
});

test('mapa del sitio: provincias, centros y portadas, sin legales ni fichas de autoescuela', async () => {
  const entries = sitemap();
  const urls = entries.map((entry) => entry.url);
  const expected = PAGES_FIXED_DATA_PAGES + provinces().length + examCentres().length;
  assert.equal(entries.length, expected);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(urls.every((url) => !/aviso-legal|privacidad|cookies|\/autoescuela\//.test(url)));
  assert.ok(urls.every((url) => url.includes(PAGES_BASE_PATH)));
  const meta = await schoolMetadata({ params: Promise.resolve({ slug: PAGES_SCHOOL_SLUG }) });
  assert.deepEqual(meta.robots, { index: false, follow: true });
});

test('el índice del buscador no incluye el turno libre y coincide con las autoescuelas con página', () => {
  const index = JSON.parse(readFileSync(join('public', 'search-index.json'), 'utf8')) as Array<{ slug: string; name: string }>;
  assert.ok(index.every((entry) => !/turno-libre/.test(entry.slug)));
  assert.equal(index.length, schoolsWithPage().length);
});
