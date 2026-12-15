import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ExamsDataset, ResultEntry, SchoolData } from '../lib/aggregate';
import type { CentreLocation } from '../lib/centreLocations';
import {
  DEFAULT_MAP_KEY,
  MAP_MIN_NATIONAL_EXAMS,
  MAP_TOP_SCHOOLS,
  buildMapData,
  distanceKm,
  mapOptions,
  markerRadius,
  nearestCentres,
  rateClass,
} from '../lib/mapData';
import type { MapCentre } from '../lib/mapData';
import { loadCentreLocations } from '../lib/centreLocations';
import { HEADLINE, buildSchoolsModel, examCentreSlug, loadDataset } from '../lib/schools';

const THEORY = 'PRUEBA TEÓRICA';

function result(passed: number, failed: number, examType: string = HEADLINE.examType): ResultEntry {
  return { examType, licence: 'B', passed, failed, passedFirst: passed };
}

function schoolIn(code: string, name: string, centre: string, entry: ResultEntry): SchoolData {
  return {
    code,
    name,
    sections: ['01'],
    results: [entry],
    byProvince: [{ province: 'Zaragoza', results: [entry] }],
    byExamCentre: [{ province: 'Zaragoza', name: centre, results: [entry] }],
  };
}

function syntheticDataset(): ExamsDataset {
  const schools = [
    schoolIn('Z001', 'AUTO UNO', 'Zaragoza', result(30, 10)),
    schoolIn('Z002', 'AUTO DOS', 'Zaragoza', result(5, 5)),
    schoolIn('Z003', 'AUTO TRES', 'Zaragoza', result(60, 40)),
    schoolIn('Z004', 'AUTO CUATRO', 'Zaragoza', result(45, 5)),
    schoolIn('Z005', 'AUTO CINCO', 'Zaragoza', result(20, 20)),
    schoolIn('Z006', 'AUTO SEIS', 'Zaragoza', result(25, 15)),
    schoolIn('Z007', 'AUTO SIETE', 'Zaragoza', result(50, 50)),
    schoolIn('Z50000', 'TURNO LIBRE', 'Zaragoza', result(19, 1)),
  ];
  return {
    period: { from: '2025-11', to: '2026-10' },
    generatedAt: '2026-12-15T00:00:00.000Z',
    source: 'prueba',
    national: [result(20_000, 10_000), result(30_000, 0, THEORY)],
    provinces: [{ name: 'Zaragoza', results: [result(300, 100), result(10, 5, THEORY)] }],
    examCentres: [
      { province: 'Zaragoza', name: 'Zaragoza', results: [result(300, 100), result(10, 5, THEORY)] },
      { province: 'Zaragoza', name: 'Calatayud', results: [result(5, 5)] },
      { province: 'Zaragoza', name: 'Zaragoza ( municipio sin especificar)', results: [result(10, 10)] },
    ],
    schools,
  };
}

function locationsFor(...centres: string[]): Map<string, CentreLocation> {
  return new Map(centres.map((name) => [examCentreSlug('Zaragoza', name), { lat: 41.65, lon: -0.88, osmName: name }]));
}

const UNSPECIFIED_SLUG = examCentreSlug('Zaragoza', 'Zaragoza ( municipio sin especificar)');

function mapCentre(slug: string, lat: number, lon: number): MapCentre {
  return { slug, name: slug, province: 'P', provinceSlug: 'p', href: `/${slug}`, lat, lon, stats: {} };
}

test('mapOptions sobre el nacional real: práctico del B primero y ninguna bajo el umbral', () => {
  const options = mapOptions(loadDataset().national);
  assert.ok(options.length > 1);
  assert.deepEqual(options[0].key, DEFAULT_MAP_KEY);
  assert.equal(options[0].id, 'b-practico');
  assert.equal(options[0].label, 'Práctico · B');
  assert.ok(options.every((option) => option.nationalExams > MAP_MIN_NATIONAL_EXAMS));
  const rest = options.slice(1).map((option) => option.nationalExams);
  assert.deepEqual(rest, [...rest].sort((a, b) => b - a));
  assert.ok(options.some((option) => option.id === 'b-teorico' && option.label === 'Teórico · B'));
  assert.equal(new Set(options.map((option) => option.id)).size, options.length);
});

test('mapOptions usa un id y etiqueta por tipo conocido y slug para los desconocidos', () => {
  const entries = [
    { examType: 'PRUEBA DESTREZA', licence: 'A2', passed: 20_000, failed: 6_000, passedFirst: 0 },
    { examType: 'PRUEBA ESPECÍFICO', licence: 'C', passed: 20_000, failed: 6_000, passedFirst: 0 },
    { examType: 'OTRA PRUEBA', licence: 'D', passed: 20_000, failed: 6_000, passedFirst: 0 },
    { examType: 'PEQUEÑA', licence: 'B', passed: 100, failed: 0, passedFirst: 0 },
  ];
  assert.deepEqual(
    mapOptions(entries).map((option) => [option.id, option.label]),
    [
      ['a2-destreza', 'Destreza · A2'],
      ['c-especifico', 'Específico · C'],
      ['d-otra-prueba', 'OTRA PRUEBA · D'],
    ],
  );
});

test('rateClass en los bordes exactos y con null', () => {
  assert.equal(rateClass(0.4, 0.5), 'much-lower');
  assert.equal(rateClass(0.401, 0.5), 'lower');
  assert.equal(rateClass(0.47, 0.5), 'lower');
  assert.equal(rateClass(0.471, 0.5), 'similar');
  assert.equal(rateClass(0.5, 0.5), 'similar');
  assert.equal(rateClass(0.529, 0.5), 'similar');
  assert.equal(rateClass(0.53, 0.5), 'higher');
  assert.equal(rateClass(0.599, 0.5), 'higher');
  assert.equal(rateClass(0.6, 0.5), 'much-higher');
  assert.equal(rateClass(null, 0.5), 'few-exams');
});

test('rateClass no falla por decimales en los bordes (0,37 frente a 0,47)', () => {
  assert.equal(rateClass(0.37, 0.47), 'much-lower');
  assert.equal(rateClass(0.57, 0.47), 'much-higher');
});

test('markerRadius en los extremos y monótono', () => {
  assert.equal(markerRadius(0, 1000), 7);
  assert.equal(markerRadius(1000, 1000), 22);
  assert.equal(markerRadius(5000, 1000), 22);
  assert.equal(markerRadius(10, 0), 7);
  assert.equal(markerRadius(250, 1000), 14.5);
  assert.ok(markerRadius(100, 1000) < markerRadius(400, 1000));
});

test('distanceKm Madrid-Barcelona ronda 505 km', () => {
  const km = distanceKm(40.4168, -3.7038, 41.3874, 2.1686);
  assert.ok(Math.abs(km - 505) <= 5, `distancia ${km}`);
  assert.equal(distanceKm(40, -3, 40, -3), 0);
});

test('nearestCentres ordena del más cercano al más lejano y limita a n', () => {
  const centres = [mapCentre('barcelona', 41.39, 2.17), mapCentre('toledo', 39.86, -4.03), mapCentre('guadalajara', 40.63, -3.17)];
  const nearest = nearestCentres(centres, 40.42, -3.7, 2);
  assert.deepEqual(nearest.map((entry) => entry.centre.slug), ['guadalajara', 'toledo']);
  assert.ok(nearest[0].km < nearest[1].km);
});

test('buildMapData: centro sin ubicación lanza Error con su slug', () => {
  const dataset = syntheticDataset();
  assert.throws(
    () => buildMapData(buildSchoolsModel(dataset), dataset, locationsFor('Zaragoza')),
    /zaragoza-calatayud/,
  );
});

test('buildMapData deja los centros sin especificar sin ubicación en unlocated y trae periodo y opciones', () => {
  const dataset = syntheticDataset();
  const data = buildMapData(buildSchoolsModel(dataset), dataset, locationsFor('Zaragoza', 'Calatayud'));
  assert.deepEqual(data.centres.map((centre) => centre.slug), ['zaragoza-zaragoza', 'zaragoza-calatayud']);
  assert.deepEqual(data.unlocated.map((centre) => centre.slug), [UNSPECIFIED_SLUG]);
  assert.equal(data.unlocated[0].stats['b-practico'].exams, 20);
  assert.equal('lat' in data.unlocated[0], false);
  assert.deepEqual(data.period, dataset.period);
  assert.equal(data.generatedAt, dataset.generatedAt);
  assert.deepEqual(data.options.map((option) => option.id), ['b-practico', 'b-teorico']);
});

test('buildMapData: datos del centro, tasas con umbral y top ordenado y limitado', () => {
  const dataset = syntheticDataset();
  const data = buildMapData(buildSchoolsModel(dataset), dataset, locationsFor('Zaragoza', 'Calatayud'));
  const zaragoza = data.centres[0];
  assert.equal(zaragoza.href, '/centro-examen/zaragoza-zaragoza');
  assert.equal(zaragoza.province, 'Zaragoza');
  assert.equal(zaragoza.provinceSlug, 'zaragoza');
  assert.deepEqual([zaragoza.lat, zaragoza.lon], [41.65, -0.88]);
  assert.deepEqual(zaragoza.stats['b-practico'].rate, 0.75);
  assert.equal(zaragoza.stats['b-practico'].exams, 400);
  assert.equal(zaragoza.stats['b-teorico'].rate, null);
  assert.equal(zaragoza.stats['b-teorico'].exams, 15);
  assert.deepEqual(zaragoza.stats['b-teorico'].top, []);
  const top = zaragoza.stats['b-practico'].top;
  assert.equal(top.length, MAP_TOP_SCHOOLS);
  assert.deepEqual(top.map((school) => school.name), ['Auto Cuatro', 'Auto Uno', 'Auto Seis', 'Auto Tres', 'Auto Siete']);
  assert.deepEqual(data.centres[1].stats['b-practico'], { rate: null, exams: 10, top: [] });
});

test('buildMapData: href null sin página, turno libre fuera y solo con mínimo de exámenes', () => {
  const dataset = syntheticDataset();
  const data = buildMapData(buildSchoolsModel(dataset), dataset, locationsFor('Zaragoza', 'Calatayud'));
  const top = data.centres[0].stats['b-practico'].top;
  const names = top.map((school) => school.name);
  assert.ok(!names.includes('Turno Libre'));
  assert.ok(!names.includes('Auto Dos'));
  const autoUno = top.find((school) => school.name === 'Auto Uno');
  assert.equal(autoUno?.href, null);
  const autoTres = top.find((school) => school.name === 'Auto Tres');
  assert.equal(autoTres?.href, '/autoescuela/z003-auto-tres');
  assert.equal(autoTres?.exams, 100);
});

test('buildMapData: provincias con su tasa por opción', () => {
  const dataset = syntheticDataset();
  const data = buildMapData(buildSchoolsModel(dataset), dataset, locationsFor('Zaragoza', 'Calatayud'));
  assert.deepEqual(data.provinces, [{ slug: 'zaragoza', name: 'Zaragoza', rates: { 'b-practico': 0.75, 'b-teorico': null } }]);
});

test('buildMapData: un centro sin especificar con ubicación va al mapa y no a unlocated', () => {
  const dataset = syntheticDataset();
  const locations = locationsFor('Zaragoza', 'Calatayud', 'Zaragoza ( municipio sin especificar)');
  const data = buildMapData(buildSchoolsModel(dataset), dataset, locations);
  assert.deepEqual(data.centres.map((centre) => centre.slug), ['zaragoza-zaragoza', 'zaragoza-calatayud', UNSPECIFIED_SLUG]);
  assert.deepEqual(data.unlocated, []);
});

test('el centro de la isla de Tenerife está en el mapa con ubicación aproximada', () => {
  const slug = examCentreSlug('Santa Cruz de Tenerife', 'Santa Cruz de Tenerife TENERIFE ( municipio sin especificar)');
  const location = loadCentreLocations().get(slug);
  assert.equal(location?.lat, 28.467178);
  assert.match(location?.osmName ?? '', /^Isla de Tenerife \(ubicación aproximada/);
});

test('loadCentreLocations devuelve el mismo mapa en cada llamada (caché de módulo)', () => {
  assert.equal(loadCentreLocations(), loadCentreLocations());
});

test('lib/mapData reexporta las utilidades de lib/mapView', async () => {
  const view = await import('../lib/mapView');
  assert.equal(rateClass, view.rateClass);
  assert.equal(markerRadius, view.markerRadius);
  assert.equal(distanceKm, view.distanceKm);
  assert.equal(nearestCentres, view.nearestCentres);
});
