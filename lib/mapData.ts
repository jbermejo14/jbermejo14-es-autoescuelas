// Datos del mapa de aprobados por centro de examen: opciones de prueba, estadísticas por centro y
// provincia, y utilidades de color, tamaño y distancia. Funciones puras; los hrefs van sin BASE_PATH
// (lo añade el cliente).
import type { ExamsDataset, ExamsPeriod, ResultEntry } from './aggregate';
import { isUnlocatedCentre } from './centreLocations';
import type { CentreLocation } from './centreLocations';
import { passRate } from './exams';
import type { ResultKey } from './exams';
import {
  EXAM_TYPE_DRIVING,
  EXAM_TYPE_SKILLS,
  EXAM_TYPE_SPECIFIC,
  EXAM_TYPE_THEORY,
  centreLabel,
  examTypeLabel,
  provinceLabel,
} from './labels';
import { examCentrePath, schoolPath } from './routes';
import { HEADLINE, MIN_EXAMS_FOR_RATE, findResult, provinceSlug, rankSchools } from './schools';
import type { ExamCentre, SchoolsModel } from './schools';
import { slugify } from './slug';

/** Pruebas que ofrece el selector: las de más de MAP_MIN_NATIONAL_EXAMS exámenes nacionales en 12 meses. */
export const MAP_MIN_NATIONAL_EXAMS = 25_000;
/** Autoescuelas por centro y prueba que viajan al cliente. */
export const MAP_TOP_SCHOOLS = 5;
/** Prueba que se muestra al abrir el mapa: el práctico del B. */
export const DEFAULT_MAP_KEY: ResultKey = HEADLINE;

/** Umbrales de color, en puntos porcentuales respecto a la media nacional. */
export const RATE_CLASS_MUCH_LOWER_MAX = -10;
export const RATE_CLASS_LOWER_MAX = -3;
export const RATE_CLASS_HIGHER_MIN = 3;
export const RATE_CLASS_MUCH_HIGHER_MIN = 10;
/** Radio mínimo y máximo de los marcadores, en px. */
export const MARKER_MIN_RADIUS = 7;
export const MARKER_MAX_RADIUS = 22;

const EARTH_RADIUS_KM = 6371;
const DEGREES_TO_RADIANS = Math.PI / 180;
const PERCENT_FACTOR = 100;
// Evita que la resta de dos proporciones deje un « −10,000000000000002 » en un borde exacto.
const POINTS_PRECISION = 1e6;
const ID_JOINER = '-';
const LABEL_JOINER = ' · ';

/** Palabra corta (para el id de la URL) y nombre (para el selector) de cada tipo de prueba conocido. */
const EXAM_TYPE_SHORT: ReadonlyMap<string, { id: string; label: string }> = new Map([
  [EXAM_TYPE_THEORY, { id: 'teorico', label: 'Teórico' }],
  [EXAM_TYPE_DRIVING, { id: 'practico', label: 'Práctico' }],
  [EXAM_TYPE_SKILLS, { id: 'destreza', label: 'Destreza' }],
  [EXAM_TYPE_SPECIFIC, { id: 'especifico', label: 'Específico' }],
]);

export interface MapOption {
  /** Estable y legible para la URL: « b-practico », « b-teorico », « a2-destreza »… */
  id: string;
  /** « Práctico · B », « Destreza · A2 »… */
  label: string;
  key: ResultKey;
  nationalRate: number;
  nationalExams: number;
}

export interface MapSchool {
  name: string;
  /** Solo si la autoescuela tiene página propia. */
  href: string | null;
  rate: number;
  exams: number;
}

export interface MapCentreStat {
  /** `null` si hay menos de `MIN_EXAMS_FOR_RATE` exámenes. */
  rate: number | null;
  exams: number;
  top: MapSchool[];
}

export interface MapCentre {
  slug: string;
  name: string;
  province: string;
  provinceSlug: string;
  /** Página del centro. */
  href: string;
  lat: number;
  lon: number;
  /** Por `MapOption.id`; solo las opciones con algún examen en el centro. */
  stats: Record<string, MapCentreStat>;
}

export interface MapProvince {
  slug: string;
  name: string;
  /** Por `MapOption.id`; `null` si no hay exámenes suficientes. */
  rates: Record<string, number | null>;
}

export interface MapData {
  period: ExamsPeriod;
  generatedAt: string;
  options: MapOption[];
  centres: MapCentre[];
  provinces: MapProvince[];
}

/** Clase de color frente a la media nacional. */
export type RateClass = 'much-lower' | 'lower' | 'similar' | 'higher' | 'much-higher' | 'few-exams';

function sameKey(a: ResultKey, b: ResultKey): boolean {
  return a.examType === b.examType && a.licence === b.licence;
}

function examsOf(entry: ResultEntry): number {
  return entry.passed + entry.failed;
}

function optionId(key: ResultKey): string {
  const shortId = EXAM_TYPE_SHORT.get(key.examType)?.id ?? slugify(key.examType);
  return [slugify(key.licence), shortId].join(ID_JOINER);
}

function optionLabel(key: ResultKey): string {
  const shortLabel = EXAM_TYPE_SHORT.get(key.examType)?.label ?? examTypeLabel(key.examType);
  return [shortLabel, key.licence].join(LABEL_JOINER);
}

function buildOption(entry: ResultEntry): MapOption | null {
  const nationalRate = passRate(entry);
  if (nationalRate === null) return null;
  const key = { examType: entry.examType, licence: entry.licence };
  return { id: optionId(key), label: optionLabel(key), key, nationalRate, nationalExams: examsOf(entry) };
}

function compareOptions(a: MapOption, b: MapOption): number {
  const aIsDefault = sameKey(a.key, DEFAULT_MAP_KEY);
  const bIsDefault = sameKey(b.key, DEFAULT_MAP_KEY);
  if (aIsDefault !== bIsDefault) return aIsDefault ? -1 : 1;
  return b.nationalExams - a.nationalExams;
}

/** Opciones del selector: las pruebas con más de `MAP_MIN_NATIONAL_EXAMS` exámenes; el práctico del B primero y el resto por exámenes descendente. */
export function mapOptions(national: ResultEntry[]): MapOption[] {
  return national
    .filter((entry) => examsOf(entry) > MAP_MIN_NATIONAL_EXAMS)
    .map(buildOption)
    .filter((option): option is MapOption => option !== null)
    .sort(compareOptions);
}

function rateIfEnoughExams(entry: ResultEntry): number | null {
  return examsOf(entry) >= MIN_EXAMS_FOR_RATE ? passRate(entry) : null;
}

function buildTop(centre: ExamCentre, key: ResultKey): MapSchool[] {
  return rankSchools(centre.schools, key)
    .slice(0, MAP_TOP_SCHOOLS)
    .map(({ school, rate, exams }) => ({
      name: school.displayName,
      href: school.hasPage ? schoolPath(school.slug) : null,
      rate,
      exams,
    }));
}

function buildCentreStats(centre: ExamCentre, options: MapOption[]): Record<string, MapCentreStat> {
  const stats: Record<string, MapCentreStat> = {};
  for (const option of options) {
    const entry = findResult(centre.results, option.key);
    if (entry === undefined || examsOf(entry) === 0) continue;
    stats[option.id] = { rate: rateIfEnoughExams(entry), exams: examsOf(entry), top: buildTop(centre, option.key) };
  }
  return stats;
}

function buildMapCentre(centre: ExamCentre, location: CentreLocation, options: MapOption[]): MapCentre {
  return {
    slug: centre.slug,
    name: centreLabel(centre.name),
    province: provinceLabel(centre.province),
    provinceSlug: provinceSlug(centre.province),
    href: examCentrePath(centre.slug),
    lat: location.lat,
    lon: location.lon,
    stats: buildCentreStats(centre, options),
  };
}

function buildMapProvinces(model: SchoolsModel, options: MapOption[]): MapProvince[] {
  return model.provinces.map((province) => ({
    slug: province.slug,
    name: provinceLabel(province.name),
    rates: Object.fromEntries(
      options.map((option) => {
        const entry = findResult(province.results, option.key);
        return [option.id, entry === undefined ? null : rateIfEnoughExams(entry)];
      }),
    ),
  }));
}

/**
 * Datos del mapa. Excluye los centros « sin especificar ». Lanza un Error con la lista de slugs si algún
 * centro localizable no tiene ubicación (hay que ejecutar `npm run geocode-centres` o añadir overrides).
 */
export function buildMapData(model: SchoolsModel, dataset: ExamsDataset, locations: ReadonlyMap<string, CentreLocation>): MapData {
  const options = mapOptions(dataset.national);
  const localizable = model.examCentres.filter((centre) => !isUnlocatedCentre(centre.name));
  const missing = localizable.filter((centre) => !locations.has(centre.slug)).map((centre) => centre.slug);
  if (missing.length > 0) {
    throw new Error(
      `Faltan ubicaciones de ${missing.length} centros de examen: ${missing.join(', ')}. ` +
        'Ejecuta « npm run geocode-centres » o añádelos a config/centre-location-overrides.json.',
    );
  }
  return {
    period: dataset.period,
    generatedAt: dataset.generatedAt,
    options,
    centres: localizable.map((centre) => buildMapCentre(centre, locations.get(centre.slug) as CentreLocation, options)),
    provinces: buildMapProvinces(model, options),
  };
}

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
