import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isInsideSpain, isUnlocatedCentre, parseCentreLocations } from '../lib/centreLocations';
import { loadDataset } from '../lib/schools';

test('isUnlocatedCentre reconoce los nombres reales sin municipio', () => {
  assert.equal(isUnlocatedCentre('Albacete ( municipio sin especificar)'), true);
  assert.equal(isUnlocatedCentre('Balears (Illes) ( municipio sin especificar)'), true);
  assert.equal(isUnlocatedCentre('Alava (municipio sin especificar)'), true);
  assert.equal(isUnlocatedCentre('Alcoy/Alcoi'), false);
  assert.equal(isUnlocatedCentre('Albacete'), false);
});

test('isUnlocatedCentre sobre el dataset real marca solo centros sin municipio', () => {
  const unlocated = loadDataset().examCentres.filter((centre) => isUnlocatedCentre(centre.name));
  assert.ok(unlocated.length > 0);
  assert.ok(unlocated.every((centre) => /municipio sin especificar/i.test(centre.name)));
});

test('isInsideSpain: Madrid, Tenerife y Melilla dentro; París y Roma fuera', () => {
  assert.equal(isInsideSpain(40.42, -3.7), true);
  assert.equal(isInsideSpain(28.29, -16.63), true);
  assert.equal(isInsideSpain(35.29, -2.94), true);
  assert.equal(isInsideSpain(48.86, 2.35), false);
  assert.equal(isInsideSpain(41.9, 12.5), false);
});

test('parseCentreLocations devuelve el mapa por slug', () => {
  const locations = parseCentreLocations({
    source: 'x',
    locations: { 'albacete-albacete': { lat: 38.99, lon: -1.86, osmName: 'Albacete, España' } },
  });
  assert.deepEqual(locations.get('albacete-albacete'), { lat: 38.99, lon: -1.86, osmName: 'Albacete, España' });
});

test('parseCentreLocations rechaza ficheros mal formados con un mensaje claro', () => {
  assert.throws(() => parseCentreLocations({}), /falta el campo « locations »/);
  assert.throws(() => parseCentreLocations({ locations: { a: { lat: 'x', lon: 1, osmName: 'n' } } }), /« a »/);
  assert.throws(() => parseCentreLocations({ locations: { a: { lat: 48.86, lon: 2.35, osmName: 'París' } } }), /fuera de España/);
});
