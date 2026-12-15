import { test } from 'node:test';
import assert from 'node:assert/strict';
import { distanceKm as dataDistanceKm, markerRadius as dataMarkerRadius, rateClass as dataRateClass } from '../lib/mapData';
import type { MapCentre } from '../lib/mapData';
import {
  FEW_EXAMS_STROKE_COLOR,
  LEGEND_CLASSES,
  MARKER_MAX_RADIUS,
  MARKER_MIN_RADIUS,
  MARKER_SELECTED_COLOR,
  RATE_CLASS_COLORS,
  buildMapSearch,
  comparisonText,
  distanceKm,
  distanceText,
  markerRadius,
  markerStyle,
  nearestCentres,
  parseMapSearch,
  rankingRows,
  rateClass,
  tooltipText,
} from '../lib/mapView';

const OPTION = 'b-practico';

function viewCentre(slug: string, rate: number | null, exams: number | null, lat = 40, lon = -3): MapCentre {
  return {
    slug,
    name: slug.toUpperCase(),
    province: 'Prov',
    provinceSlug: 'prov',
    href: `/centro-examen/${slug}`,
    lat,
    lon,
    stats: exams === null ? {} : { [OPTION]: { rate, exams, top: [] } },
  };
}

test('colores: cinco clases con relleno y los valores del contrato', () => {
  assert.deepEqual(LEGEND_CLASSES.map((name) => RATE_CLASS_COLORS[name]), ['#b2182b', '#ef8a62', '#bdbdbd', '#67a9cf', '#2166ac']);
  assert.equal(FEW_EXAMS_STROKE_COLOR, '#737373');
});

test('las funciones de color, radio y distancia coinciden con las de mapData', () => {
  for (const rate of [null, 0.2, 0.4, 0.45, 0.5, 0.55, 0.6, 0.8]) assert.equal(rateClass(rate, 0.5), dataRateClass(rate, 0.5));
  for (const exams of [0, 10, 100, 1000]) assert.equal(markerRadius(exams, 1000), dataMarkerRadius(exams, 1000));
  assert.equal(distanceKm(40.4, -3.7, 41.4, 2.2), dataDistanceKm(40.4, -3.7, 41.4, 2.2));
  assert.equal(markerRadius(0, 100), MARKER_MIN_RADIUS);
  assert.equal(markerRadius(100, 100), MARKER_MAX_RADIUS);
});

test('nearestCentres ordena por distancia y limita', () => {
  const centres = [viewCentre('lejos', 0.5, 10, 41, -3), viewCentre('cerca', 0.5, 10, 40.01, -3), viewCentre('medio', 0.5, 10, 40.5, -3)];
  const result = nearestCentres(centres, 40, -3, 2);
  assert.deepEqual(result.map((item) => item.centre.slug), ['cerca', 'medio']);
});

test('markerStyle: relleno por clase, hueco gris sin exámenes y borde negro al seleccionar', () => {
  const normal = markerStyle('higher', 10, false);
  assert.equal(normal.fillColor, RATE_CLASS_COLORS.higher);
  assert.equal(normal.fill, true);
  assert.equal(normal.color, '#ffffff');
  const few = markerStyle('few-exams', 8, false);
  assert.equal(few.fill, false);
  assert.equal(few.color, FEW_EXAMS_STROKE_COLOR);
  const selected = markerStyle('lower', 10, true);
  assert.equal(selected.color, MARKER_SELECTED_COLOR);
  assert.equal(selected.weight, 3);
});

test('parseMapSearch lee prueba, centro y provincia, con o sin « ? »', () => {
  assert.deepEqual(parseMapSearch('?prueba=a2-destreza&centro=zaragoza&provincia=zaragoza'), {
    prueba: 'a2-destreza',
    centro: 'zaragoza',
    provincia: 'zaragoza',
  });
  assert.deepEqual(parseMapSearch('centro=x'), { prueba: null, centro: 'x', provincia: null });
  assert.deepEqual(parseMapSearch(''), { prueba: null, centro: null, provincia: null });
  assert.equal(parseMapSearch('?centro=').centro, null);
});

test('buildMapSearch escribe solo lo presente y se lee de vuelta', () => {
  assert.equal(buildMapSearch({ prueba: null, centro: null }), '');
  assert.equal(buildMapSearch({ prueba: 'b-practico', centro: null }), '?prueba=b-practico');
  const search = buildMapSearch({ prueba: 'b-teorico', centro: 'a-coruna' });
  assert.equal(search, '?prueba=b-teorico&centro=a-coruna');
  assert.deepEqual(parseMapSearch(search), { prueba: 'b-teorico', centro: 'a-coruna', provincia: null });
});

test('rankingRows: porcentaje descendente, pocos exámenes al final y sin los centros sin la prueba', () => {
  const rows = rankingRows(
    [
      viewCentre('bajo', 0.4, 100),
      viewCentre('pocos', null, 5),
      viewCentre('alto', 0.7, 50),
      viewCentre('empate-menos', 0.5, 10),
      viewCentre('empate-mas', 0.5, 90),
      viewCentre('sin-prueba', null, null),
    ],
    OPTION,
  );
  assert.deepEqual(rows.map((row) => row.slug), ['alto', 'empate-mas', 'empate-menos', 'bajo', 'pocos']);
  assert.equal(rows[4].rate, null);
});

test('comparisonText: sobre, bajo y en la media', () => {
  assert.equal(comparisonText(0.523, 0.5), '2,3 puntos sobre la media nacional');
  assert.equal(comparisonText(0.45, 0.5), '5,0 puntos bajo la media nacional');
  assert.equal(comparisonText(0.5, 0.5), 'En la media nacional');
  assert.equal(comparisonText(0.50004, 0.5), 'En la media nacional');
});

test('distanceText y tooltipText', () => {
  assert.equal(distanceText(12.4), '12 km');
  assert.match(tooltipText('Albacete', 0.523), /^Albacete · 52,3\s%$/);
  assert.equal(tooltipText('Soria', null), 'Soria · pocos exámenes');
});
