// Datos del mapa de aprobados por centro de examen: opciones de prueba y estadísticas por centro y
// provincia. Funciones puras; los hrefs van sin BASE_PATH (lo añade el cliente). Las utilidades de color,
// tamaño y distancia viven en `lib/mapView.ts` (que sí puede llegar al cliente) y se reexportan aquí.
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

export {
  MARKER_MAX_RADIUS,
  MARKER_MIN_RADIUS,
  RATE_CLASS_HIGHER_MIN,
  RATE_CLASS_LOWER_MAX,
  RATE_CLASS_MUCH_HIGHER_MIN,
  RATE_CLASS_MUCH_LOWER_MAX,
  distanceKm,
  markerRadius,
  nearestCentres,
  rateClass,
} from './mapView';
export type { RateClass } from './mapView';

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

/** Centro sin coordenadas: los « sin especificar » que no están en el mapa pero sí en la lista. */
export interface MapCentreInfo {
  slug: string;
  name: string;
  province: string;
  provinceSlug: string;
  /** Página del centro. */
  href: string;
  /** Por `MapOption.id`; solo las opciones con algún examen en el centro. */
  stats: Record<string, MapCentreStat>;
}

/** Centro con ubicación: se dibuja en el mapa. */
export interface MapCentre extends MapCentreInfo {
  lat: number;
  lon: number;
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
  /** Centros con ubicación: van al mapa y a la lista. */
  centres: MapCentre[];
  /** Centros « sin especificar » sin ubicación: no van al mapa, solo a la lista (« sin ubicación en el mapa »). */
  unlocated: MapCentreInfo[];
  provinces: MapProvince[];
}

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

function buildCentreInfo(centre: ExamCentre, options: MapOption[]): MapCentreInfo {
  return {
    slug: centre.slug,
    name: centreLabel(centre.name),
    province: provinceLabel(centre.province),
    provinceSlug: provinceSlug(centre.province),
    href: examCentrePath(centre.slug),
    stats: buildCentreStats(centre, options),
  };
}

function buildMapCentre(centre: ExamCentre, location: CentreLocation, options: MapOption[]): MapCentre {
  return { ...buildCentreInfo(centre, options), lat: location.lat, lon: location.lon };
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

/** Lanza un Error con los slugs de los centros con municipio que no tienen ubicación. */
function assertAllLocated(centres: ExamCentre[], locations: ReadonlyMap<string, CentreLocation>): void {
  const missing = centres.filter((centre) => !isUnlocatedCentre(centre.name) && !locations.has(centre.slug)).map((centre) => centre.slug);
  if (missing.length === 0) return;
  throw new Error(
    `Faltan ubicaciones de ${missing.length} centros de examen: ${missing.join(', ')}. ` +
      'Ejecuta « npm run geocode-centres » o añádelos a config/centre-location-overrides.json.',
  );
}

/**
 * Datos del mapa. Un centro « sin especificar » va al mapa si tiene ubicación (override) y, si no, a
 * `unlocated`. Lanza un Error con la lista de slugs si algún centro con municipio no tiene ubicación
 * (hay que ejecutar `npm run geocode-centres` o añadir overrides).
 */
export function buildMapData(model: SchoolsModel, dataset: ExamsDataset, locations: ReadonlyMap<string, CentreLocation>): MapData {
  const options = mapOptions(dataset.national);
  assertAllLocated(model.examCentres, locations);
  const located = model.examCentres.filter((centre) => locations.has(centre.slug));
  const unlocated = model.examCentres.filter((centre) => !locations.has(centre.slug));
  return {
    period: dataset.period,
    generatedAt: dataset.generatedAt,
    options,
    centres: located.map((centre) => buildMapCentre(centre, locations.get(centre.slug) as CentreLocation, options)),
    unlocated: unlocated.map((centre) => buildCentreInfo(centre, options)),
    provinces: buildMapProvinces(model, options),
  };
}
