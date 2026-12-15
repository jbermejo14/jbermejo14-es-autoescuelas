// Lógica pura de la vista del mapa: colores, tamaño de marcadores, distancias, parámetros de la URL,
// orden de la lista y textos. Es la fuente única de `rateClass`, `markerRadius`, `distanceKm` y
// `nearestCentres` (`lib/mapData.ts` las reexporta). Es seguro importarla desde el cliente: no toca fs
// ni Leaflet, y de `lib/mapData.ts` solo importa tipos (ese módulo importa `lib/schools.ts`, que usa fs).
import { formatPercent } from './format';
import type { MapCentre, MapCentreInfo, MapCentreStat } from './mapData';

/** Clase de color frente a la media nacional. */
export type RateClass = 'much-lower' | 'lower' | 'similar' | 'higher' | 'much-higher' | 'few-exams';

/** Umbrales de color, en puntos porcentuales respecto a la media nacional. */
export const RATE_CLASS_MUCH_LOWER_MAX = -10;
export const RATE_CLASS_LOWER_MAX = -3;
export const RATE_CLASS_HIGHER_MIN = 3;
export const RATE_CLASS_MUCH_HIGHER_MIN = 10;
/** Radio mínimo y máximo de los marcadores, en px. */
export const MARKER_MIN_RADIUS = 7;
export const MARKER_MAX_RADIUS = 22;
/** Factor del radio según el zoom: pequeño con la vista de toda España, normal desde `MARKER_FULL_SIZE_ZOOM`. */
export const MARKER_FAR_ZOOM_MAX = 5;
export const MARKER_FAR_ZOOM_FACTOR = 0.55;
export const MARKER_MID_ZOOM_FACTOR = 0.75;
export const MARKER_FULL_SIZE_ZOOM = 7;

const EARTH_RADIUS_KM = 6371;
const DEGREES_TO_RADIANS = Math.PI / 180;
const PERCENT_FACTOR = 100;
// Evita que la resta de dos proporciones deje un « −10,000000000000002 » en un borde exacto.
const POINTS_PRECISION = 1e6;

/** Colores de relleno: divergente apto para daltonismo, iguales en los dos temas. Fuente única del mapa y de la leyenda. */
export const RATE_CLASS_COLORS: Readonly<Record<Exclude<RateClass, 'few-exams'>, string>> = {
  'much-lower': '#b2182b',
  lower: '#ef8a62',
  similar: '#bdbdbd',
  higher: '#67a9cf',
  'much-higher': '#2166ac',
};
/** Borde del marcador « pocos exámenes » (sin relleno). */
export const FEW_EXAMS_STROKE_COLOR = '#737373';
export const MARKER_OUTLINE_COLOR = '#ffffff';
export const MARKER_SELECTED_COLOR = '#000000';
export const MARKER_OUTLINE_WEIGHT = 1.5;
export const MARKER_SELECTED_WEIGHT = 3;
export const MARKER_FILL_OPACITY = 0.85;
/** Punto azul de la posición del visitante. */
export const USER_POSITION_COLOR = '#1d4ed8';
export const USER_POSITION_OUTLINE_COLOR = '#ffffff';
export const USER_POSITION_RADIUS = 8;
export const USER_POSITION_WEIGHT = 2;
export const USER_POSITION_FILL_OPACITY = 1;

/** Clases con relleno, de « mucho peor » a « mucho mejor »: el orden de la leyenda. */
export const LEGEND_CLASSES = ['much-lower', 'lower', 'similar', 'higher', 'much-higher'] as const;

/** Texto de cada clase con relleno, para lectores de pantalla (la leyenda visual solo muestra colores). */
export const RATE_CLASS_LABELS: Readonly<Record<Exclude<RateClass, 'few-exams'>, string>> = {
  'much-lower': '10 puntos o más por debajo de la media',
  lower: 'Entre 3 y 10 puntos por debajo de la media',
  similar: 'Cerca de la media (menos de 3 puntos de diferencia)',
  higher: 'Entre 3 y 10 puntos por encima de la media',
  'much-higher': '10 puntos o más por encima de la media',
};

/** Zonas del mapa: [[sur, oeste], [norte, este]]. La península incluye Baleares, Ceuta y Melilla; es también la vista inicial. */
export const MAP_PENINSULA_BOUNDS: [[number, number], [number, number]] = [
  [35.1, -9.6],
  [43.9, 4.5],
];
export const MAP_CANARIAS_BOUNDS: [[number, number], [number, number]] = [
  [27.5, -18.3],
  [29.5, -13.3],
];
export const MAP_MIN_ZOOM = 5;
export const MAP_MAX_ZOOM = 13;
/** Zoom al abrir un centro desde la URL o desde « Cerca de mí ». */
export const MAP_CENTRE_ZOOM = 10;
/** Margen en px alrededor del radio de un marcador dentro del cual un toque todavía lo elige. */
export const MAP_TAP_TOLERANCE_PX = 10;

/** Filas de la lista antes de pulsar « Ver los N centros ». */
export const RANKING_INITIAL_ROWS = 20;
/** Centros que « Cerca de mí » enseña con su distancia. */
export const NEARBY_COUNT = 3;
/** Si el centro más cercano está a más de esta distancia, se avisa y no se acerca el mapa. */
export const NEARBY_FAR_KM = 300;

const PARAM_TEST = 'prueba';
const PARAM_CENTRE = 'centro';
const PARAM_PROVINCE = 'provincia';
const COMPARISON_DECIMALS = 1;
const COMPARISON_FACTOR = 10 ** COMPARISON_DECIMALS;
const COMPARISON_LOCALE = 'es-ES';
const NAME_LOCALE = 'es';
const comparisonFormatter = new Intl.NumberFormat(COMPARISON_LOCALE, {
  minimumFractionDigits: COMPARISON_DECIMALS,
  maximumFractionDigits: COMPARISON_DECIMALS,
});
const distanceFormatter = new Intl.NumberFormat(COMPARISON_LOCALE, { maximumFractionDigits: 0 });

/**
 * Clase de color frente a la media nacional, en puntos porcentuales: ≤ −10 `much-lower`, (−10, −3]
 * `lower`, (−3, 3) `similar`, [3, 10) `higher`, ≥ 10 `much-higher`; `few-exams` si `rate` es `null`.
 */
export function rateClass(rate: number | null, nationalRate: number): RateClass {
  if (rate === null) return 'few-exams';
  const points = Math.round((rate - nationalRate) * PERCENT_FACTOR * POINTS_PRECISION) / POINTS_PRECISION;
  if (points <= RATE_CLASS_MUCH_LOWER_MAX) return 'much-lower';
  if (points <= RATE_CLASS_LOWER_MAX) return 'lower';
  if (points < RATE_CLASS_HIGHER_MIN) return 'similar';
  if (points < RATE_CLASS_MUCH_HIGHER_MIN) return 'higher';
  return 'much-higher';
}

/** Radio del círculo en px: proporcional a la raíz cuadrada de los exámenes, entre `MARKER_MIN_RADIUS` y `MARKER_MAX_RADIUS`. */
export function markerRadius(exams: number, maxExams: number): number {
  if (maxExams <= 0 || exams <= 0) return MARKER_MIN_RADIUS;
  const share = Math.min(1, Math.sqrt(exams / maxExams));
  return MARKER_MIN_RADIUS + (MARKER_MAX_RADIUS - MARKER_MIN_RADIUS) * share;
}

/** Distancia en km entre dos puntos (fórmula de haversine). */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const dLat = (bLat - aLat) * DEGREES_TO_RADIANS;
  const dLon = (bLon - aLon) * DEGREES_TO_RADIANS;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(aLat * DEGREES_TO_RADIANS) * Math.cos(bLat * DEGREES_TO_RADIANS) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Los `n` centros más cercanos a un punto, del más cercano al más lejano, con su distancia en km. */
export function nearestCentres(centres: readonly MapCentre[], lat: number, lon: number, n: number): { centre: MapCentre; km: number }[] {
  return centres
    .map((centre) => ({ centre, km: distanceKm(lat, lon, centre.lat, centre.lon) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, n);
}

/**
 * Factor que se aplica al radio de los marcadores según el zoom: `MARKER_FAR_ZOOM_FACTOR` hasta
 * `MARKER_FAR_ZOOM_MAX`, `MARKER_MID_ZOOM_FACTOR` hasta `MARKER_FULL_SIZE_ZOOM` (sin incluirlo) y 1 desde ahí.
 */
export function markerZoomFactor(zoom: number): number {
  if (zoom <= MARKER_FAR_ZOOM_MAX) return MARKER_FAR_ZOOM_FACTOR;
  return zoom < MARKER_FULL_SIZE_ZOOM ? MARKER_MID_ZOOM_FACTOR : 1;
}

/** Marcador visto desde el toque: centro y radio actuales en píxeles del contenedor del mapa. */
export interface TapCandidate {
  slug: string;
  x: number;
  y: number;
  radius: number;
}

function closestWithin(point: { x: number; y: number }, candidates: readonly TapCandidate[], margin: number): string | null {
  let best: string | null = null;
  let bestDistance = Infinity;
  for (const candidate of candidates) {
    const distance = Math.hypot(point.x - candidate.x, point.y - candidate.y);
    if (distance <= candidate.radius + margin && distance < bestDistance) {
      best = candidate.slug;
      bestDistance = distance;
    }
  }
  return best;
}

/**
 * Centro elegido por un toque. Si el punto cae dentro del radio real de algún marcador gana el de centro
 * más cercano al punto (así el centro de Madrid no se lo quita Guadalajara, que se dibuja encima). Si no,
 * gana el más cercano entre los que quedan a menos de `tolerance` px de su borde. `null` si no hay ninguno.
 */
export function pickCentreAt(point: { x: number; y: number }, candidates: readonly TapCandidate[], tolerance: number): string | null {
  return closestWithin(point, candidates, 0) ?? closestWithin(point, candidates, tolerance);
}

/** Estilo de un marcador circular (opciones de `L.circleMarker`). */
export interface MarkerStyle {
  radius: number;
  color: string;
  weight: number;
  fill: boolean;
  fillColor: string;
  fillOpacity: number;
}

/** Estilo del marcador: relleno por clase, borde blanco; « pocos exámenes » hueco y gris; el seleccionado con borde negro grueso. */
export function markerStyle(className: RateClass, radius: number, selected: boolean): MarkerStyle {
  if (className === 'few-exams') {
    return {
      radius,
      color: selected ? MARKER_SELECTED_COLOR : FEW_EXAMS_STROKE_COLOR,
      weight: selected ? MARKER_SELECTED_WEIGHT : MARKER_OUTLINE_WEIGHT,
      fill: false,
      fillColor: FEW_EXAMS_STROKE_COLOR,
      fillOpacity: 0,
    };
  }
  return {
    radius,
    color: selected ? MARKER_SELECTED_COLOR : MARKER_OUTLINE_COLOR,
    weight: selected ? MARKER_SELECTED_WEIGHT : MARKER_OUTLINE_WEIGHT,
    fill: true,
    fillColor: RATE_CLASS_COLORS[className],
    fillOpacity: MARKER_FILL_OPACITY,
  };
}

/** Estado del mapa que viaja en la URL. `null` = parámetro ausente. */
export interface MapUrlState {
  prueba: string | null;
  centro: string | null;
  provincia: string | null;
}

/** Lee `?prueba=&centro=&provincia=` de una cadena de búsqueda (con o sin « ? »). */
export function parseMapSearch(search: string): MapUrlState {
  const params = new URLSearchParams(search);
  const read = (name: string): string | null => {
    const value = params.get(name);
    return value === null || value === '' ? null : value;
  };
  return { prueba: read(PARAM_TEST), centro: read(PARAM_CENTRE), provincia: read(PARAM_PROVINCE) };
}

/** Cadena de búsqueda (« ?prueba=…&centro=… » o vacía) para `history.replaceState`. */
export function buildMapSearch(state: { prueba: string | null; centro: string | null }): string {
  const params = new URLSearchParams();
  if (state.prueba !== null) params.set(PARAM_TEST, state.prueba);
  if (state.centro !== null) params.set(PARAM_CENTRE, state.centro);
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

/** Fila de la lista de centros. `rate` es `null` con pocos exámenes. */
export interface RankingRow {
  slug: string;
  name: string;
  province: string;
  href: string;
  rate: number | null;
  exams: number;
  /** `false` si el centro no está en el mapa (la lista lo etiqueta « sin ubicación en el mapa »). */
  located: boolean;
}

function toRankingRow(centre: MapCentreInfo, stat: MapCentreStat, located: boolean): RankingRow {
  return { slug: centre.slug, name: centre.name, province: centre.province, href: centre.href, rate: stat.rate, exams: stat.exams, located };
}

function compareRankingRows(a: RankingRow, b: RankingRow): number {
  if ((a.rate === null) !== (b.rate === null)) return a.rate === null ? 1 : -1;
  const byRate = (b.rate ?? 0) - (a.rate ?? 0);
  return byRate || b.exams - a.exams || a.name.localeCompare(b.name, NAME_LOCALE);
}

/**
 * Filas de la lista para una prueba: porcentaje descendente, desempate por exámenes y nombre; los de
 * pocos exámenes al final. Los centros sin exámenes de esa prueba no aparecen. `unlocated` son los
 * centros sin ubicación: salen en la lista con `located: false`.
 */
export function rankingRows(centres: readonly MapCentre[], optionId: string, unlocated: readonly MapCentreInfo[] = []): RankingRow[] {
  const rows = [
    ...centres.map((centre) => ({ centre, located: true })),
    ...unlocated.map((centre) => ({ centre, located: false })),
  ];
  return rows
    .filter(({ centre }) => centre.stats[optionId] !== undefined)
    .map(({ centre, located }) => toRankingRow(centre, centre.stats[optionId], located))
    .sort(compareRankingRows);
}

function totalExams(centres: readonly MapCentreInfo[], optionId: string): number {
  return centres.reduce((sum, centre) => sum + (centre.stats[optionId]?.exams ?? 0), 0);
}

/**
 * Proporción (0–1) de los exámenes de la prueba que son de centros sin ubicación (fuera del mapa).
 * 0 si la prueba no tiene exámenes.
 */
export function unlocatedExamsShare(centres: readonly MapCentre[], unlocated: readonly MapCentreInfo[], optionId: string): number {
  const outside = totalExams(unlocated, optionId);
  const total = outside + totalExams(centres, optionId);
  return total === 0 ? 0 : outside / total;
}

/** Línea bajo el mapa sobre los centros sin municipio: « El 12,5 % de los exámenes… ». */
export function unlocatedNoticeText(share: number): string {
  return `El ${formatPercent(share)} de los exámenes de esta prueba es de centros que la DGT publica sin municipio: no salen en el mapa, pero sí en la lista.`;
}

/** Comparación con la media nacional: « 2,3 puntos sobre la media nacional ». */
export function comparisonText(rate: number, nationalRate: number): string {
  const points = Math.round((rate - nationalRate) * PERCENT_FACTOR * COMPARISON_FACTOR) / COMPARISON_FACTOR;
  if (points === 0) return 'En la media nacional';
  const amount = comparisonFormatter.format(Math.abs(points));
  return `${amount} puntos ${points > 0 ? 'sobre' : 'bajo'} la media nacional`;
}

/** « 12 km » para la ficha de « Cerca de mí ». */
export function distanceText(km: number): string {
  return `${distanceFormatter.format(km)} km`;
}

/** Texto del tooltip de un marcador: « Albacete · 52,3 % ». */
export function tooltipText(name: string, rate: number | null): string {
  return rate === null ? `${name} · pocos exámenes` : `${name} · ${formatPercent(rate)}`;
}

/** Texto de la media nacional de la leyenda: « Media nacional: 47,3 % ». */
export function nationalRateText(nationalRate: number): string {
  return `Media nacional: ${formatPercent(nationalRate)}`;
}
