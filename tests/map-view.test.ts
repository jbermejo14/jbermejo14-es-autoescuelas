import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { MapCentre, MapCentreInfo } from '../lib/mapData';
import {
  FEW_EXAMS_STROKE_COLOR,
  LEGEND_CLASSES,
  MARKER_FAR_ZOOM_FACTOR,
  MARKER_FULL_SIZE_ZOOM,
  MARKER_MAX_RADIUS,
  MARKER_MID_ZOOM_FACTOR,
  MARKER_MIN_RADIUS,
  MARKER_SELECTED_COLOR,
  RATE_CLASS_COLORS,
  buildMapSearch,
  comparisonText,
  distanceKm,
  distanceText,
  markerRadius,
  markerStyle,
  markerZoomFactor,
  MAP_TAP_TOLERANCE_PX,
  nearestCentres,
  parseMapSearch,
  pickCentreAt,
  rankingRows,
  rateClass,
  tooltipText,
  unlocatedExamsShare,
  unlocatedNoticeText,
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

test('rateClass, markerRadius y distanceKm de mapView', () => {
  assert.equal(rateClass(null, 0.5), 'few-exams');
  assert.equal(rateClass(0.4, 0.5), 'much-lower');
  assert.equal(rateClass(0.5, 0.5), 'similar');
  assert.equal(rateClass(0.6, 0.5), 'much-higher');
  assert.equal(markerRadius(0, 100), MARKER_MIN_RADIUS);
  assert.equal(markerRadius(100, 100), MARKER_MAX_RADIUS);
  assert.ok(Math.abs(distanceKm(40.4168, -3.7038, 41.3874, 2.1686) - 505) <= 5);
});

test('markerZoomFactor: 0,55 hasta el zoom 5, 0,75 en el 6 y 1 desde el 7', () => {
  assert.equal(markerZoomFactor(4), 0.55);
  assert.equal(markerZoomFactor(5), MARKER_FAR_ZOOM_FACTOR);
  assert.equal(markerZoomFactor(5.25), 0.75);
  assert.equal(markerZoomFactor(6), MARKER_MID_ZOOM_FACTOR);
  assert.equal(markerZoomFactor(6.75), 0.75);
  assert.equal(markerZoomFactor(MARKER_FULL_SIZE_ZOOM), 1);
  assert.equal(markerZoomFactor(13), 1);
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

function infoCentre(slug: string, exams: number | null): MapCentreInfo {
  const { lat: _lat, lon: _lon, ...info } = viewCentre(slug, 0.5, exams);
  return info;
}

test('rankingRows incluye los centros sin ubicación marcados como no localizados', () => {
  const rows = rankingRows([viewCentre('mapa', 0.6, 10)], OPTION, [infoCentre('lista', 5), infoCentre('sin-prueba', null)]);
  assert.deepEqual(rows.map((row) => [row.slug, row.located]), [['mapa', true], ['lista', false]]);
});

test('unlocatedExamsShare: proporción de exámenes fuera del mapa para la prueba elegida', () => {
  const located = [viewCentre('a', 0.5, 75), viewCentre('b', 0.5, null)];
  assert.equal(unlocatedExamsShare(located, [infoCentre('x', 25)], OPTION), 0.25);
  assert.equal(unlocatedExamsShare(located, [], OPTION), 0);
  assert.equal(unlocatedExamsShare([], [], OPTION), 0);
  assert.equal(unlocatedExamsShare(located, [infoCentre('x', 25)], 'otra-prueba'), 0);
});

test('unlocatedNoticeText formatea el porcentaje', () => {
  assert.match(unlocatedNoticeText(0.125), /^El 12,5\s%.*sin municipio.*no salen en el mapa, pero sí en la lista\.$/);
});

// A zoom de país: Madrid (22 px × 0,55) y Guadalajara (7 px × 0,55) a unos 9 px, dibujada encima.
const TAP_MADRID = { slug: 'madrid', x: 200, y: 200, radius: MARKER_MAX_RADIUS * MARKER_FAR_ZOOM_FACTOR };
const TAP_GUADALAJARA = { slug: 'guadalajara', x: 208, y: 196, radius: MARKER_MIN_RADIUS * MARKER_FAR_ZOOM_FACTOR };

test('pickCentreAt: tocar el centro de Madrid devuelve Madrid y no Guadalajara', () => {
  assert.equal(pickCentreAt({ x: 200, y: 200 }, [TAP_MADRID, TAP_GUADALAJARA], MAP_TAP_TOLERANCE_PX), 'madrid');
});

test('pickCentreAt: tocar a 2 px del centro de Guadalajara devuelve Guadalajara', () => {
  assert.equal(pickCentreAt({ x: 210, y: 196 }, [TAP_MADRID, TAP_GUADALAJARA], MAP_TAP_TOLERANCE_PX), 'guadalajara');
});

test('pickCentreAt: sin ningún marcador a tiro devuelve null', () => {
  assert.equal(pickCentreAt({ x: 400, y: 400 }, [TAP_MADRID, TAP_GUADALAJARA], MAP_TAP_TOLERANCE_PX), null);
});

test('pickCentreAt: fuera del radio pero dentro de la tolerancia elige el más cercano', () => {
  const justOutside = { x: 200 + TAP_MADRID.radius + MAP_TAP_TOLERANCE_PX - 1, y: 200 };
  assert.equal(pickCentreAt(justOutside, [TAP_MADRID], MAP_TAP_TOLERANCE_PX), 'madrid');
  assert.equal(pickCentreAt({ x: justOutside.x + 2, y: 200 }, [TAP_MADRID], MAP_TAP_TOLERANCE_PX), null);
});
