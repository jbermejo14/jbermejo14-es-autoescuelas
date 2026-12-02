import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { getNetworkLinks, getNetworkSections, NETWORK_ENV_VAR } from '../lib/network';
import { NetworkFooterLinks, NetworkLinks, provinceNetworkKey } from '../components/NetworkLinks';

const NETWORK_TEST_OWN_ROUTE = '/es/autoescuelas';
const NETWORK_TEST_KEY = '/es/autoescuelas/provincia/alicante';
const NETWORK_TEST_DIR = mkdtempSync(join(tmpdir(), 'red-enlaces-'));
const networkTestPreviousValue = process.env[NETWORK_ENV_VAR];
let networkTestCounter = 0;

const NETWORK_TEST_DATA = {
  version: 1,
  generado: '2026-11-19T00:00:00.000Z',
  secciones: [
    { ruta: NETWORK_TEST_OWN_ROUTE, nombre: 'Propia', descripcion: 'Esta web' },
    { ruta: '/es/gasolineras', nombre: 'Gasolineras', descripcion: 'Precios' },
    { ruta: '/es/zbe', nombre: 'Zonas de bajas emisiones', descripcion: 'Mapa' }
  ],
  enlaces: {
    [NETWORK_TEST_KEY]: [
      { seccion: '/es/gasolineras', texto: 'Gasolineras en Alicante', href: '/es/gasolineras/provincia/alicante' },
      { seccion: '/es/zbe', texto: 'ZBE de Alicante', href: '/es/zbe/alicante' }
    ]
  }
};

// Un fichero distinto por prueba: el módulo cachea por ruta.
function networkTestFile(content: string): string {
  networkTestCounter += 1;
  const file = join(NETWORK_TEST_DIR, `red-${networkTestCounter}.json`);
  writeFileSync(file, content);
  return file;
}

function networkTestUse(content: string): void {
  process.env[NETWORK_ENV_VAR] = networkTestFile(content);
}

afterEach(() => {
  if (networkTestPreviousValue === undefined) delete process.env[NETWORK_ENV_VAR];
  else process.env[NETWORK_ENV_VAR] = networkTestPreviousValue;
});

test('sin variable de entorno no hay red y no falla', () => {
  delete process.env[NETWORK_ENV_VAR];
  assert.equal(getNetworkLinks(NETWORK_TEST_KEY), null);
  assert.equal(getNetworkSections(NETWORK_TEST_OWN_ROUTE), null);
});

test('con un fichero inexistente no hay red y no falla', () => {
  process.env[NETWORK_ENV_VAR] = join(NETWORK_TEST_DIR, 'no-existe.json');
  assert.equal(getNetworkLinks(NETWORK_TEST_KEY), null);
});

test('JSON roto: error claro en español con la ruta del fichero', () => {
  networkTestUse('{ esto no es json');
  assert.throws(() => getNetworkLinks(NETWORK_TEST_KEY), /no es válido/);
});

test('versión distinta de 1: error claro', () => {
  networkTestUse(JSON.stringify({ ...NETWORK_TEST_DATA, version: 2 }));
  assert.throws(() => getNetworkSections(NETWORK_TEST_OWN_ROUTE), /versión de red de enlaces no soportada/);
});

test('enlaces de una ruta, y lista vacía si la página no tiene', () => {
  networkTestUse(JSON.stringify(NETWORK_TEST_DATA));
  const links = getNetworkLinks(NETWORK_TEST_KEY);
  assert.deepEqual(links?.map(link => link.texto), ['Gasolineras en Alicante', 'ZBE de Alicante']);
  assert.deepEqual(getNetworkLinks('/es/autoescuelas/otra-pagina'), []);
});

test('las secciones excluyen la propia', () => {
  networkTestUse(JSON.stringify(NETWORK_TEST_DATA));
  const sections = getNetworkSections(NETWORK_TEST_OWN_ROUTE);
  assert.deepEqual(sections?.map(section => section.ruta), ['/es/gasolineras', '/es/zbe']);
});

test('clave de provincia desde la raíz del dominio, sin barra final', () => {
  assert.equal(provinceNetworkKey('alicante'), NETWORK_TEST_KEY);
});

test('NetworkLinks pinta h2 y <a href> tal cual; nada si no hay red o enlaces', () => {
  networkTestUse(JSON.stringify(NETWORK_TEST_DATA));
  const html = renderToStaticMarkup(<NetworkLinks pageKey={NETWORK_TEST_KEY} />);
  assert.ok(html.includes('En Ododex también') && html.includes('<h2'));
  assert.ok(html.includes('href="/es/gasolineras/provincia/alicante"'));
  assert.ok(html.includes('Gasolineras en Alicante'));
  assert.equal(renderToStaticMarkup(<NetworkLinks pageKey="/es/autoescuelas/otra-pagina" />), '');
  delete process.env[NETWORK_ENV_VAR];
  assert.equal(renderToStaticMarkup(<NetworkLinks pageKey={NETWORK_TEST_KEY} />), '');
});

test('NetworkFooterLinks pinta las demás secciones con <a>; nada si no hay red', () => {
  networkTestUse(JSON.stringify(NETWORK_TEST_DATA));
  const html = renderToStaticMarkup(<NetworkFooterLinks />);
  assert.ok(html.includes('Otras webs de Ododex'));
  assert.ok(html.includes('href="/es/zbe"'));
  assert.ok(!html.includes('Propia'));
  delete process.env[NETWORK_ENV_VAR];
  assert.equal(renderToStaticMarkup(<NetworkFooterLinks />), '');
});
