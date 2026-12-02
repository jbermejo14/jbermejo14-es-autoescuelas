// Agregación de filas mensuales de la DGT en el conjunto de datos de 12 meses (data/exams-12m.json).
import type { ExamRow, ResultKey, Tally } from './exams';
import { formatMonthIndex, monthIndex } from './listing';

export { selectLatestExports } from './listing';
export type { ExportLink } from './listing';

/** Totales de una prueba concreta (tipo de examen y permiso). */
export interface ResultEntry extends ResultKey, Tally {}

export interface ProvinceData {
  name: string;
  results: ResultEntry[];
}

export interface ExamCentreData {
  province: string;
  name: string;
  results: ResultEntry[];
}

/** Resultados de una autoescuela en una provincia (sin las filas con provincia `N.D.`). */
export interface SchoolProvinceData {
  province: string;
  results: ResultEntry[];
}

/** Resultados de una autoescuela en un centro de examen concreto. */
export interface SchoolExamCentreData {
  province: string;
  name: string;
  results: ResultEntry[];
}

export interface SchoolData {
  code: string;
  /** Nombre del mes más reciente en que aparece el código. */
  name: string;
  sections: string[];
  /** Totales de la autoescuela, incluidas las filas con provincia `N.D.`. */
  results: ResultEntry[];
  byProvince: SchoolProvinceData[];
  byExamCentre: SchoolExamCentreData[];
}

export interface ExamsPeriod {
  /** Primer mes cubierto, `AAAA-MM`. */
  from: string;
  /** Último mes cubierto, `AAAA-MM`. */
  to: string;
}

/** Contenido de data/exams-12m.json. Las listas van ordenadas para que el fichero sea estable. */
export interface ExamsDataset {
  period: ExamsPeriod;
  generatedAt: string;
  source: string;
  /** Totales de todas las filas, también las de provincia `N.D.`. */
  national: ResultEntry[];
  provinces: ProvinceData[];
  examCentres: ExamCentreData[];
  schools: SchoolData[];
}

export interface DatasetMetadata {
  generatedAt: string;
  source: string;
}

type ResultMap = Map<string, ResultEntry>;

interface NamedResults {
  province: string;
  name: string;
  results: ResultMap;
}

interface SchoolAccumulator {
  code: string;
  name: string;
  nameMonthIndex: number;
  sections: Set<string>;
  results: ResultMap;
  byProvince: Map<string, NamedResults>;
  byExamCentre: Map<string, NamedResults>;
}

const KEY_SEPARATOR = '\u0000';

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function getOrCreate<V>(map: Map<string, V>, key: string, create: () => V): V {
  const existing = map.get(key);
  if (existing !== undefined) return existing;
  const created = create();
  map.set(key, created);
  return created;
}

function addToResults(results: ResultMap, row: ExamRow): void {
  const key = [row.examType, row.licence].join(KEY_SEPARATOR);
  const entry = getOrCreate(results, key, () => ({
    examType: row.examType,
    licence: row.licence,
    passed: 0,
    failed: 0,
    passedFirst: 0,
  }));
  entry.passed += row.passed;
  entry.failed += row.failed;
  entry.passedFirst += row.passedFirst;
}

function sortedResults(results: ResultMap): ResultEntry[] {
  return [...results.values()].sort(
    (a, b) => compareText(a.examType, b.examType) || compareText(a.licence, b.licence),
  );
}

function newNamedResults(province: string, name: string): NamedResults {
  return { province, name, results: new Map() };
}

function newSchool(row: ExamRow): SchoolAccumulator {
  return {
    code: row.schoolCode,
    name: row.schoolName,
    nameMonthIndex: monthIndex(row.year, row.month),
    sections: new Set(),
    results: new Map(),
    byProvince: new Map(),
    byExamCentre: new Map(),
  };
}

function addToSchool(school: SchoolAccumulator, row: ExamRow, province: string | null): void {
  const index = monthIndex(row.year, row.month);
  if (index > school.nameMonthIndex) {
    school.name = row.schoolName;
    school.nameMonthIndex = index;
  }
  school.sections.add(row.section);
  addToResults(school.results, row);
  if (province === null) return;
  const inProvince = getOrCreate(school.byProvince, province, () => newNamedResults(province, province));
  addToResults(inProvince.results, row);
  const centreKey = [province, row.examCentre].join(KEY_SEPARATOR);
  const inCentre = getOrCreate(school.byExamCentre, centreKey, () => newNamedResults(province, row.examCentre));
  addToResults(inCentre.results, row);
}

function byProvinceAndName(a: NamedResults, b: NamedResults): number {
  return compareText(a.province, b.province) || compareText(a.name, b.name);
}

function finishCentre(item: NamedResults): ExamCentreData {
  return { province: item.province, name: item.name, results: sortedResults(item.results) };
}

function finishSchoolProvince(item: NamedResults): SchoolProvinceData {
  return { province: item.province, results: sortedResults(item.results) };
}

function finishProvince(item: NamedResults): ProvinceData {
  return { name: item.name, results: sortedResults(item.results) };
}

function finishSchool(school: SchoolAccumulator): SchoolData {
  return {
    code: school.code,
    name: school.name,
    sections: [...school.sections].sort(compareText),
    results: sortedResults(school.results),
    byProvince: [...school.byProvince.values()]
      .sort(byProvinceAndName)
      .map(finishSchoolProvince),
    byExamCentre: [...school.byExamCentre.values()]
      .sort(byProvinceAndName)
      .map(finishCentre),
  };
}

function monthBounds(rows: ExamRow[]): ExamsPeriod {
  let first = Infinity;
  let last = -Infinity;
  for (const row of rows) {
    const index = monthIndex(row.year, row.month);
    first = Math.min(first, index);
    last = Math.max(last, index);
  }
  return { from: formatMonthIndex(first), to: formatMonthIndex(last) };
}

/**
 * Suma las filas de todos los meses en totales nacionales, provinciales, por centro de examen y por
 * autoescuela. Las filas con provincia `null` cuentan en el total nacional y en la autoescuela, pero
 * no en ninguna provincia ni centro. Falla si no hay filas (no existe periodo que describir).
 */
export function aggregateExams(rows: ExamRow[], metadata: DatasetMetadata): ExamsDataset {
  if (rows.length === 0) {
    throw new Error('No hay filas que agregar: los ficheros mensuales están vacíos.');
  }
  const national: ResultMap = new Map();
  const provinces = new Map<string, NamedResults>();
  const centres = new Map<string, NamedResults>();
  const schools = new Map<string, SchoolAccumulator>();
  for (const row of rows) {
    addToResults(national, row);
    addToSchool(getOrCreate(schools, row.schoolCode, () => newSchool(row)), row, row.province);
    const province = row.province;
    if (province === null) continue;
    addToResults(getOrCreate(provinces, province, () => newNamedResults(province, province)).results, row);
    const centreKey = [province, row.examCentre].join(KEY_SEPARATOR);
    addToResults(getOrCreate(centres, centreKey, () => newNamedResults(province, row.examCentre)).results, row);
  }
  return {
    period: monthBounds(rows),
    generatedAt: metadata.generatedAt,
    source: metadata.source,
    national: sortedResults(national),
    provinces: [...provinces.values()]
      .sort(byProvinceAndName)
      .map(finishProvince),
    examCentres: [...centres.values()]
      .sort(byProvinceAndName)
      .map(finishCentre),
    schools: [...schools.values()].sort((a, b) => compareText(a.code, b.code)).map(finishSchool),
  };
}

/**
 * Comprueba que todas las filas de un fichero pertenecen al mes `expected` (`AAAA-MM`), el que
 * dice su nombre: un fichero con otro mes dentro falsearía el periodo.
 */
export function assertRowsInMonth(rows: ExamRow[], expected: string): void {
  for (const row of rows) {
    const found = formatMonthIndex(monthIndex(row.year, row.month));
    if (found !== expected) {
      throw new Error(`el fichero es de ${expected} pero contiene filas de ${found}.`);
    }
  }
}
