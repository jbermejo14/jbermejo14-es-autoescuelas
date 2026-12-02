// Modelo de datos para las páginas: autoescuelas, provincias y centros de examen a partir de
// data/exams-12m.json. Solo debe importarse desde código de servidor (páginas y scripts): lee el
// fichero con fs y no puede llegar al bundle del cliente.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ExamsDataset, ResultEntry, SchoolData } from './aggregate';
import { passRate } from './exams';
import type { ResultKey, Tally } from './exams';
import { restoreEnye, slugify } from './slug';

/** Mínimo de exámenes de una prueba para mostrar su porcentaje. */
export const MIN_EXAMS_FOR_RATE = 20;
/** Mínimo de exámenes (todas las pruebas) en 12 meses para que una autoescuela tenga página propia. */
export const MIN_EXAMS_FOR_PAGE = 50;
/** Dato principal que se muestra y con el que se clasifica: el práctico del B. */
export const HEADLINE = { examType: 'PRUEBA CONDUCCIÓN Y CIRCULACIÓN', licence: 'B' } as const;

const DATASET_PATH = join(process.cwd(), 'data', 'exams-12m.json');
const SLUG_JOINER = '-';
const GROUP_KEY_SEPARATOR = '\u0000';
const NAME_LOCALE = 'es';
const FREE_TURN_CODE_SUFFIX = '0000';
const FREE_TURN_NAME = 'TURNO LIBRE';
const WORD_SEPARATORS = /([ \-/]+)/;
const LOWERCASE_WORDS = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'e', 'en']);
const KEEP_CASE_WORD = /[\d.]/;
// SC: los 10 casos de los datos van al final del nombre (« ORTIZ SC », « JULIAN SC »), todos sociedad civil.
const UPPERCASE_WORDS = new Set(['sl', 'sll', 'slu', 'sa', 'cb', 'scp', 'sc']);

/** Autoescuela con sus resultados. En las listas de provincia o centro, `results` son los de ese lugar. */
export interface School {
  code: string;
  /** Nombre original de la DGT (en mayúsculas), del mes más reciente. */
  name: string;
  /** Nombre para mostrar (ver `displayName`). */
  displayName: string;
  slug: string;
  sections: string[];
  /** Exámenes de todas las pruebas en 12 meses (siempre el total de la autoescuela). */
  exams: number;
  /** Agrupa a quienes se presentan sin autoescuela (ver `isFreeTurn`): sin página ni clasificación. */
  freeTurn: boolean;
  /** Tiene página propia (`exams >= MIN_EXAMS_FOR_PAGE` y no es turno libre). */
  hasPage: boolean;
  /** Provincia con más exámenes de la autoescuela; `null` si todas sus filas tienen provincia `N.D.`. */
  province: string | null;
  results: ResultEntry[];
  byProvince: SchoolData['byProvince'];
  byExamCentre: SchoolData['byExamCentre'];
}

export interface Province {
  name: string;
  slug: string;
  results: ResultEntry[];
  /** Autoescuelas que examinan en la provincia, con SUS resultados en ella. */
  schools: School[];
}

export interface ExamCentre {
  province: string;
  name: string;
  slug: string;
  results: ResultEntry[];
  /** Autoescuelas que examinan en el centro, con SUS resultados en él. */
  schools: School[];
}

export interface RankedSchool {
  school: School;
  /** Totales de la prueba clasificada. */
  tally: Tally;
  exams: number;
  /** Proporción de aprobados entre 0 y 1. */
  rate: number;
}

export interface SchoolsModel {
  schools: School[];
  provinces: Province[];
  examCentres: ExamCentre[];
}

/** Slug de autoescuela: código en minúsculas y nombre, « ab0198-alarcon ». */
export function schoolSlug(code: string, name: string): string {
  return slugify(`${code} ${restoreEnye(name)}`);
}

/** Slug de provincia: « alicante-alacant », « coruna-a », « palmas-las ». */
export function provinceSlug(name: string): string {
  return slugify(name);
}

/** Slug de centro de examen: slug de la provincia y del centro, para que un mismo nombre en dos provincias no choque. */
export function examCentreSlug(province: string, centre: string): string {
  return [provinceSlug(province), slugify(centre)].join(SLUG_JOINER);
}

function capitalizeWord(word: string, isFirstWord: boolean): string {
  if (KEEP_CASE_WORD.test(word)) return word;
  const lower = word.toLowerCase();
  if (UPPERCASE_WORDS.has(lower)) return word.toUpperCase();
  if (!isFirstWord && LOWERCASE_WORDS.has(lower)) return lower;
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

/**
 * Nombre legible a partir del original en mayúsculas: restaura la Ñ que la fuente escribe como « / »,
 * capitaliza por palabra (« AUTO ESCUELA SOL » -> « Auto Escuela Sol »), deja los conectores en
 * minúscula, las siglas societarias (SL, SA, CB...) en mayúsculas y las palabras con cifras o puntos
 * sin tocar. No recupera acentos, que la fuente no trae.
 */
export function displayName(name: string): string {
  const parts = restoreEnye(name).split(WORD_SEPARATORS);
  // Con el separador capturado, las posiciones pares son palabras (la primera puede ser '' si el nombre empieza por separador).
  const firstWordIndex = parts.findIndex((part, index) => index % 2 === 0 && part !== '');
  return parts
    .map((part, index) => (index % 2 === 1 || part === '' ? part : capitalizeWord(part, index === firstWordIndex)))
    .join('');
}

function examsOf(results: ResultEntry[]): number {
  return results.reduce((sum, entry) => sum + entry.passed + entry.failed, 0);
}

/** Totales de una prueba dentro de una lista de resultados; `undefined` si no hay ninguno. */
export function findResult(results: ResultEntry[], key: ResultKey): ResultEntry | undefined {
  return results.find((entry) => entry.examType === key.examType && entry.licence === key.licence);
}

function mainProvince(data: SchoolData): string | null {
  let best: { province: string; exams: number } | null = null;
  for (const entry of data.byProvince) {
    const exams = examsOf(entry.results);
    if (best === null || exams > best.exams) best = { province: entry.province, exams };
  }
  return best === null ? null : best.province;
}

/**
 * Turno libre: el código `<provincia>0000` (sin espacios) con nombre « TURNO LIBRE ». No es una autoescuela,
 * sino quienes se presentan por libre.
 */
export function isFreeTurn(code: string, name: string): boolean {
  return code.replaceAll(' ', '').endsWith(FREE_TURN_CODE_SUFFIX) && name.trim().toUpperCase() === FREE_TURN_NAME;
}

function buildSchool(data: SchoolData): School {
  const exams = examsOf(data.results);
  const freeTurn = isFreeTurn(data.code, data.name);
  return {
    code: data.code,
    name: data.name,
    displayName: displayName(data.name),
    slug: schoolSlug(data.code, data.name),
    sections: data.sections,
    exams,
    freeTurn,
    hasPage: !freeTurn && exams >= MIN_EXAMS_FOR_PAGE,
    province: mainProvince(data),
    results: data.results,
    byProvince: data.byProvince,
    byExamCentre: data.byExamCentre,
  };
}

function groupKey(province: string, centre: string | null): string {
  return centre === null ? province : [province, centre].join(GROUP_KEY_SEPARATOR);
}

function addToGroup(groups: Map<string, School[]>, key: string, school: School, results: ResultEntry[]): void {
  const list = groups.get(key) ?? [];
  list.push({ ...school, results });
  groups.set(key, list);
}

function groupSchools(schools: School[]): { byProvince: Map<string, School[]>; byCentre: Map<string, School[]> } {
  const byProvince = new Map<string, School[]>();
  const byCentre = new Map<string, School[]>();
  for (const school of schools) {
    for (const entry of school.byProvince) {
      addToGroup(byProvince, groupKey(entry.province, null), school, entry.results);
    }
    for (const entry of school.byExamCentre) {
      addToGroup(byCentre, groupKey(entry.province, entry.name), school, entry.results);
    }
  }
  return { byProvince, byCentre };
}

/** Construye el modelo completo a partir del conjunto de datos (función pura, para probar con datos sintéticos). */
export function buildSchoolsModel(dataset: ExamsDataset): SchoolsModel {
  const schools = dataset.schools.map(buildSchool);
  const groups = groupSchools(schools);
  return {
    schools,
    provinces: dataset.provinces.map((province) => ({
      name: province.name,
      slug: provinceSlug(province.name),
      results: province.results,
      schools: groups.byProvince.get(groupKey(province.name, null)) ?? [],
    })),
    examCentres: dataset.examCentres.map((centre) => ({
      province: centre.province,
      name: centre.name,
      slug: examCentreSlug(centre.province, centre.name),
      results: centre.results,
      schools: groups.byCentre.get(groupKey(centre.province, centre.name)) ?? [],
    })),
  };
}

function compareNames(a: School, b: School): number {
  return a.name.localeCompare(b.name, NAME_LOCALE) || a.code.localeCompare(b.code, NAME_LOCALE);
}

/**
 * Clasifica las autoescuelas (sin el turno libre) por porcentaje de aprobados en una prueba. Solo entran las que tienen al
 * menos `MIN_EXAMS_FOR_RATE` exámenes en ella. Orden: porcentaje descendente, después nº de exámenes
 * descendente y por último nombre.
 */
export function rankSchools(schools: School[], key: ResultKey): RankedSchool[] {
  const ranked: RankedSchool[] = [];
  for (const school of schools) {
    if (school.freeTurn) continue;
    const tally = findResult(school.results, key);
    if (tally === undefined) continue;
    const exams = tally.passed + tally.failed;
    const rate = passRate(tally);
    if (rate === null || exams < MIN_EXAMS_FOR_RATE) continue;
    ranked.push({ school, tally, exams, rate });
  }
  return ranked.sort((a, b) => b.rate - a.rate || b.exams - a.exams || compareNames(a.school, b.school));
}

let cachedDataset: ExamsDataset | null = null;
let cachedModel: SchoolsModel | null = null;

/** Lee data/exams-12m.json con fs (una vez por proceso). Nunca con `import`: acabaría en el bundle del cliente. */
export function loadDataset(): ExamsDataset {
  if (cachedDataset === null) {
    cachedDataset = JSON.parse(readFileSync(DATASET_PATH, 'utf8')) as ExamsDataset;
  }
  return cachedDataset;
}

function loadModel(): SchoolsModel {
  if (cachedModel === null) cachedModel = buildSchoolsModel(loadDataset());
  return cachedModel;
}

/** Autoescuelas con página propia. */
export function schoolsWithPage(): School[] {
  return loadModel().schools.filter((school) => school.hasPage);
}

export function provinces(): Province[] {
  return loadModel().provinces;
}

export function examCentres(): ExamCentre[] {
  return loadModel().examCentres;
}
