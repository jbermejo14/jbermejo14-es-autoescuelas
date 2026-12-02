import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { HomeSearch, homeSearchFetchIndex, homeSearchMessage, SEARCH_INDEX_URL } from '../components/HomeSearch';
import CookiesPage from '../app/cookies/page';
import { SEARCH_MAX_RESULTS } from '../lib/searchFilter';
import { BASE_PATH } from '../lib/site';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

test('mensajes del buscador: reposo, carga, error, sin resultados y tope', () => {
  assert.match(homeSearchMessage('idle', '', 0), /no se envía nada/);
  assert.match(homeSearchMessage('loading', 'ma', 0), /Cargando/);
  assert.match(homeSearchMessage('error', 'ma', 0), /No se pudo cargar/);
  assert.match(homeSearchMessage('ready', 'm', 0), /al menos 2 letras/);
  assert.match(homeSearchMessage('ready', 'zzzz', 0), /Ninguna autoescuela/);
  assert.equal(homeSearchMessage('ready', 'ma', 1), '1 coincidencia.');
  assert.equal(homeSearchMessage('ready', 'ma', 7), '7 coincidencias.');
  assert.equal(
    homeSearchMessage('ready', 'ma', SEARCH_MAX_RESULTS),
    `Mostrando las ${SEARCH_MAX_RESULTS} primeras coincidencias.`,
  );
});

test('el buscador solo pide el índice de esta web', async () => {
  const requested: string[] = [];
  globalThis.fetch = (async (input: unknown) => {
    requested.push(String(input));
    return { ok: true, status: 200, json: async () => [{ code: 'Z 0252', name: 'Manlia', province: 'Zaragoza', slug: 'z-0252-manlia' }] };
  }) as unknown as typeof fetch;
  const entries = await homeSearchFetchIndex();
  assert.deepEqual(requested, [`${BASE_PATH}/search-index.json`]);
  assert.equal(SEARCH_INDEX_URL, `${BASE_PATH}/search-index.json`);
  assert.equal(entries.length, 1);
});

test('el buscador falla con un mensaje claro si el índice no responde', async () => {
  globalThis.fetch = (async () => ({ ok: false, status: 404, json: async () => [] })) as unknown as typeof fetch;
  await assert.rejects(homeSearchFetchIndex(), /HTTP 404/);
});

test('el buscador se pinta en reposo sin pedir nada', () => {
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return { ok: true, status: 200, json: async () => [] };
  }) as unknown as typeof fetch;
  const html = renderToStaticMarkup(<HomeSearch />);
  assert.ok(html.includes('type="search"'));
  assert.ok(html.includes('no se envía nada'));
  assert.equal(calls, 0);
});

test('cookies: la tabla tiene título y cabeceras con scope', () => {
  const html = renderToStaticMarkup(<CookiesPage />);
  assert.ok(html.includes('<caption'));
  assert.ok(html.includes('scope="col"') && html.includes('scope="row"'));
});
