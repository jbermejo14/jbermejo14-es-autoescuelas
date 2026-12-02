import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assertConsecutiveMonths, exportMonthFromName, selectLatestExports } from '../lib/listing';

const BASE = 'https://www.dgt.es/microdatos/salida';

function path(year: number, month: number): string {
  const from = `${year}${String(month).padStart(2, '0')}01`;
  return `${year}/${month}/conductores/autoescuela/export_auto_${from}_${from.slice(0, 6)}28.zip`;
}

function absoluteLink(year: number, month: number): string {
  return `<a href="${BASE}/${path(year, month)}">x</a>`;
}

test('toma los meses más recientes en orden cronológico', () => {
  const html = [[2026, 3], [2025, 12], [2026, 1], [2026, 2], [2025, 11]].map(([y, m]) => absoluteLink(y, m)).join('\n');
  assert.deepEqual(selectLatestExports(html, 3).map((item) => item.from), ['20260101', '20260201', '20260301']);
});

test('normaliza enlaces relativos a URL absoluta', () => {
  const html = `<a href="/microdatos/salida/${path(2026, 1)}">a</a><a href="../../../microdatos/salida/${path(2026, 2)}">b</a>`;
  const links = selectLatestExports(html, 2);
  assert.equal(links[0].url, `${BASE}/${path(2026, 1)}`);
  assert.equal(links[1].url, `${BASE}/${path(2026, 2)}`);
});

test('el mismo enlace repetido no es un error', () => {
  const html = absoluteLink(2026, 1) + absoluteLink(2026, 1) + absoluteLink(2026, 2);
  assert.equal(selectLatestExports(html, 2).length, 2);
});

test('error si dos enlaces distintos comparten mes', () => {
  const other = `<a href="${BASE}/2026/1/conductores/autoescuela/export_auto_20260101_20260131.zip">y</a>`;
  assert.throws(() => selectLatestExports(absoluteLink(2026, 1) + other, 1), /dos ficheros para 2026-01/);
});

test('mensaje específico si no hay ningún enlace', () => {
  assert.throws(() => selectLatestExports('<html></html>', 12), /puede haber cambiado/);
});

test('error con pocos meses o con huecos', () => {
  assert.throws(() => selectLatestExports(absoluteLink(2026, 1), 2), /solo tiene 1/);
  assert.throws(() => selectLatestExports(absoluteLink(2026, 1) + absoluteLink(2026, 3), 2), /Faltan meses/);
});

test('assertConsecutiveMonths acepta meses consecutivos en cualquier orden y cruza años', () => {
  assertConsecutiveMonths(['2026-01', '2025-11', '2025-12'], 3);
});

test('assertConsecutiveMonths rechaza huecos, repetidos y recuento erróneo', () => {
  assert.throws(() => assertConsecutiveMonths(['2025-11', '2026-01'], 2), /Faltan meses entre 2025-11 y 2026-01/);
  assert.throws(() => assertConsecutiveMonths(['2025-11', '2025-11'], 2), /repetido/);
  assert.throws(() => assertConsecutiveMonths(['2025-11'], 2), /Se esperaban 2/);
});

test('exportMonthFromName lee el mes del nombre', () => {
  assert.equal(exportMonthFromName('export_auto_20260901_20260930.zip'), '2026-09');
  assert.throws(() => exportMonthFromName('otro.zip'), /no tiene la forma/);
});
