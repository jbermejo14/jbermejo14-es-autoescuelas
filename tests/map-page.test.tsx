import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import MapPage, { generateMetadata } from '../app/mapa/page';
import { GET } from '../app/mapa/datos.json/route';
import HomePage from '../app/page';
import ProvincePage from '../app/provincia/[slug]/page';
import ExamCentrePage from '../app/centro-examen/[slug]/page';
import { CentreRanking } from '../components/CentreRanking';
import { loadMapData } from '../lib/pages';
import { rankingRows, RANKING_INITIAL_ROWS } from '../lib/mapView';
import { PAGE_META_MAX_DESCRIPTION_LENGTH, PAGE_META_MAX_FULL_TITLE_LENGTH, PAGE_META_MIN_DESCRIPTION_LENGTH } from '../lib/pageMetadata';
import { mapCentrePath, mapProvincePath } from '../lib/routes';
import { SITE_NAME } from '../lib/site';
import type { MapData } from '../lib/mapData';

const MAP_TEST_PROVINCE = 'zaragoza';
const MAP_TEST_CENTRE = 'zaragoza-zaragoza';

async function mapRender(page: (props: { params: Promise<{ slug: string }> }) => Promise<React.JSX.Element>, slug: string) {
  return renderToStaticMarkup(await page({ params: Promise.resolve({ slug }) }));
}

test('la página /mapa tiene h1, lista con la prueba por defecto, enlaces a centros y avisos', () => {
  const html = renderToStaticMarkup(<MapPage />);
  assert.match(html, /<h1[^>]*>Mapa de aprobados por centro de examen de la DGT<\/h1>/);
  assert.ok(html.includes('Centros de examen ordenados por aprobados'));
  assert.ok(html.includes('Prueba: Práctico · B'));
  assert.ok((html.match(/href="\/centro-examen\//g) ?? []).length >= RANKING_INITIAL_ROWS);
  assert.ok(html.includes('Cargando mapa…'));
  assert.ok(html.includes('role="region"'));
  assert.ok(html.includes('Cómo leer estos datos'));
  assert.ok(html.indexOf('Cargando mapa') < html.indexOf('Cómo leer estos datos'));
  assert.ok(html.includes('BreadcrumbList'));
});

test('la lista del servidor limita las filas y ofrece ver todos los centros', () => {
  const data = loadMapData();
  const rows = rankingRows(data.centres, data.options[0].id);
  const html = renderToStaticMarkup(<CentreRanking rows={rows} optionLabel="Práctico · B" />);
  assert.ok(html.includes(`Ver los ${rows.length} centros`));
  const bodyRows = (html.match(/<tr>/g) ?? []).length - 1; // la cabecera también es una fila
  assert.equal(bodyRows, RANKING_INITIAL_ROWS);
});

test('el título y la descripción de /mapa cumplen los límites de SEO', () => {
  const metadata = generateMetadata();
  const full = `${String(metadata.title)} | ${SITE_NAME}`;
  assert.ok(full.length <= PAGE_META_MAX_FULL_TITLE_LENGTH, full);
  const length = String(metadata.description).length;
  assert.ok(length >= PAGE_META_MIN_DESCRIPTION_LENGTH && length <= PAGE_META_MAX_DESCRIPTION_LENGTH, `${length} caracteres`);
});

test('el JSON del mapa se genera con los datos del sitio', async () => {
  const data = (await GET().json()) as MapData;
  assert.deepEqual(data, JSON.parse(JSON.stringify(loadMapData())));
  assert.ok(data.centres.length > 100);
  assert.equal(data.options[0].id, 'b-practico');
});

test('la portada, la provincia y el centro enlazan al mapa', async () => {
  const home = renderToStaticMarkup(<HomePage />);
  assert.ok(home.includes('Mapa: ¿dónde se aprueba más?'));
  assert.ok(home.includes('href="/mapa"'));
  const province = await mapRender(ProvincePage, MAP_TEST_PROVINCE);
  assert.ok(province.includes(`href="${mapProvincePath(MAP_TEST_PROVINCE)}"`));
  assert.ok(province.includes('en el mapa'));
  const centre = await mapRender(ExamCentrePage, MAP_TEST_CENTRE);
  assert.ok(centre.includes(`href="${mapCentrePath(MAP_TEST_CENTRE)}"`));
});
