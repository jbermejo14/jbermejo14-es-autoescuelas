import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptCandidate,
  buildFreeQuery,
  buildStructuredQuery,
  nameVariants,
  parseNominatimResponse,
  provinceMatches,
} from '../lib/geocodeCentres';

test('buildStructuredQuery trae los parámetros fijos y la ciudad y provincia', () => {
  const params = buildStructuredQuery('Alcoy', 'Alicante/Alacant');
  assert.equal(params.get('format'), 'jsonv2');
  assert.equal(params.get('countrycodes'), 'es');
  assert.equal(params.get('limit'), '1');
  assert.equal(params.get('addressdetails'), '1');
  assert.equal(params.get('city'), 'Alcoy');
  assert.equal(params.get('county'), 'Alicante/Alacant');
  assert.equal(params.has('q'), false);
});

test('buildFreeQuery arma « municipio, provincia, España »', () => {
  const params = buildFreeQuery('Almansa', 'Albacete');
  assert.equal(params.get('q'), 'Almansa, Albacete, España');
  assert.equal(params.get('format'), 'jsonv2');
  assert.equal(params.has('city'), false);
});

test('nameVariants separa las formas bilingües', () => {
  assert.deepEqual(nameVariants('Alcoy/Alcoi'), ['Alcoy', 'Alcoi']);
  assert.deepEqual(nameVariants('Laudio / Llodio'), ['Laudio', 'Llodio']);
  assert.deepEqual(nameVariants('Albacete'), ['Albacete']);
});

test('provinceMatches con los casos del contrato', () => {
  assert.equal(provinceMatches({ province: 'Alacant / Alicante' }, 'Alicante/Alacant'), true);
  assert.equal(provinceMatches({ province: 'A Coruña' }, 'Coruña, A'), true);
  assert.equal(provinceMatches({ province: 'A Coruña' }, 'Coruña (A)'), true);
  assert.equal(provinceMatches({ province: 'Illes Balears' }, 'Balears (Illes)'), true);
  assert.equal(provinceMatches({ province: 'Álava' }, 'Araba/Álava'), true);
});

test('provinceMatches usa los campos de provincia y distingue provincias', () => {
  assert.equal(provinceMatches({ state: 'Madrid' }, 'Madrid'), true);
  assert.equal(provinceMatches({ county: 'Cádiz' }, 'Cadiz'), true);
  assert.equal(provinceMatches({ province: 'Valencia / València' }, 'Valencia/València'), true);
  assert.equal(provinceMatches({ province: 'Murcia' }, 'Albacete'), false);
  assert.equal(provinceMatches({ city: 'Albacete' }, 'Murcia'), false);
  assert.equal(provinceMatches({}, 'Albacete'), false);
});

test('parseNominatimResponse convierte el primer resultado', () => {
  const candidate = parseNominatimResponse([
    { lat: '38.99', lon: '-1.86', display_name: 'Albacete, España', address: { province: 'Albacete', postcode: 3 } },
  ]);
  assert.deepEqual(candidate, { lat: 38.99, lon: -1.86, osmName: 'Albacete, España', address: { province: 'Albacete' } });
});

test('parseNominatimResponse devuelve null con respuestas vacías o sin coordenadas', () => {
  assert.equal(parseNominatimResponse([]), null);
  assert.equal(parseNominatimResponse({}), null);
  assert.equal(parseNominatimResponse([{ lat: 'x', lon: '1', display_name: 'n' }]), null);
  assert.equal(parseNominatimResponse([{ lat: '1', lon: '1' }]), null);
});

test('acceptCandidate exige España y provincia coincidente', () => {
  const albacete = { lat: 38.99, lon: -1.86, osmName: 'Albacete', address: { province: 'Albacete' } };
  assert.deepEqual(acceptCandidate(albacete, 'Albacete'), { lat: 38.99, lon: -1.86, osmName: 'Albacete' });
  assert.equal(acceptCandidate(albacete, 'Murcia'), null);
  assert.equal(acceptCandidate({ ...albacete, lat: 48.86, lon: 2.35 }, 'Albacete'), null);
  assert.equal(acceptCandidate(null, 'Albacete'), null);
});

test('provinceMatches con las direcciones reales de Nominatim sin campo province', () => {
  assert.equal(provinceMatches({ state_district: 'A Coruña', state: 'Galicia' }, 'Coruña (A)'), true);
  assert.equal(provinceMatches({ state: 'Comunidad de Madrid' }, 'Madrid'), true);
  assert.equal(provinceMatches({ state: 'Región de Murcia' }, 'Murcia'), true);
  assert.equal(provinceMatches({ city: 'Ceuta' }, 'Ceuta'), true);
  assert.equal(provinceMatches({ state: 'Comunidad de Madrid' }, 'Murcia'), false);
  assert.equal(provinceMatches({ state_district: 'Lugo', state: 'Galicia' }, 'Coruña (A)'), false);
});
