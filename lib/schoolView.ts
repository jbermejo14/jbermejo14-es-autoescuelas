// Datos de la página de una autoescuela preparados para pintar: tablas por prueba y comparaciones.
import type { ResultEntry } from './aggregate';
import { examTypeOrder, examTypeLabel, centreWithProvince, provinceLabel } from './labels';
import { examCentrePath, provincePath } from './routes';
import { summarizeResult, summarizeTally } from './results';
import type { ResultSummary } from './results';
import { HEADLINE, examCentreSlug } from './schools';
import type { School } from './schools';
import { examCentreBySlug, provinceByName } from './siteData';

/** Permisos que van primero en las tablas; el resto, por orden alfabético. */
const SCHOOL_VIEW_LOCALE = 'es';
const SCHOOL_VIEW_FIRST_LICENCES = ['B', 'A2', 'A1', 'AM'] as const;

export interface SchoolResultRow {
  licence: string;
  summary: ResultSummary;
}

export interface SchoolResultGroup {
  examType: string;
  label: string;
  rows: SchoolResultRow[];
}

export interface PlaceComparisonRow {
  /** Nombre del lugar para mostrar. */
  placeName: string;
  /** Ruta de la página del lugar (sin BASE_PATH). */
  href: string;
  /** Práctico del B de la autoescuela en ese lugar. */
  school: ResultSummary | undefined;
  /** Práctico del B de todas las autoescuelas en ese lugar. */
  average: ResultSummary | undefined;
  /** Exámenes del práctico del B de la autoescuela en ese lugar, para ordenar. */
  exams: number;
}

function schoolViewLicenceRank(licence: string): number {
  const index = SCHOOL_VIEW_FIRST_LICENCES.indexOf(licence as (typeof SCHOOL_VIEW_FIRST_LICENCES)[number]);
  return index === -1 ? SCHOOL_VIEW_FIRST_LICENCES.length : index;
}

function schoolViewCompareLicences(a: string, b: string): number {
  return schoolViewLicenceRank(a) - schoolViewLicenceRank(b) || a.localeCompare(b, SCHOOL_VIEW_LOCALE);
}

/** Resultados totales de la autoescuela agrupados por prueba, con los permisos en orden de presentación. */
export function schoolResultGroups(results: ResultEntry[]): SchoolResultGroup[] {
  const groups = new Map<string, SchoolResultGroup>();
  for (const entry of results) {
    const group = groups.get(entry.examType) ?? {
      examType: entry.examType,
      label: examTypeLabel(entry.examType),
      rows: [],
    };
    group.rows.push({ licence: entry.licence, summary: summarizeTally(entry) });
    groups.set(entry.examType, group);
  }
  const ordered = [...groups.values()].sort((a, b) => examTypeOrder(a.examType) - examTypeOrder(b.examType));
  for (const group of ordered) group.rows.sort((a, b) => schoolViewCompareLicences(a.licence, b.licence));
  return ordered;
}

function schoolViewHasExams(row: PlaceComparisonRow): boolean {
  return row.exams > 0;
}

/** Práctico del B de la autoescuela frente a la media de cada provincia en la que examina. */
export function provinceComparisons(school: School): PlaceComparisonRow[] {
  return school.byProvince
    .map((entry): PlaceComparisonRow => {
      const province = provinceByName(entry.province);
      const summary = summarizeResult(entry.results, HEADLINE);
      return {
        placeName: provinceLabel(entry.province),
        href: province === undefined ? '' : provincePath(province.slug),
        school: summary,
        average: province === undefined ? undefined : summarizeResult(province.results, HEADLINE),
        exams: summary?.exams ?? 0,
      };
    })
    .filter(schoolViewHasExams)
    .sort((a, b) => b.exams - a.exams);
}

/** Práctico del B de la autoescuela frente a la media de cada centro de examen en el que examina. */
export function centreComparisons(school: School): PlaceComparisonRow[] {
  return school.byExamCentre
    .map((entry): PlaceComparisonRow => {
      const centre = examCentreBySlug(examCentreSlug(entry.province, entry.name));
      const summary = summarizeResult(entry.results, HEADLINE);
      return {
        placeName: centreWithProvince(entry.name, entry.province),
        href: centre === undefined ? '' : examCentrePath(centre.slug),
        school: summary,
        average: centre === undefined ? undefined : summarizeResult(centre.results, HEADLINE),
        exams: summary?.exams ?? 0,
      };
    })
    .filter(schoolViewHasExams)
    .sort((a, b) => b.exams - a.exams);
}

/** « Sección: 01 », « Secciones: 01, 02 » o nada si la fuente no trae ninguna. */
export function schoolSectionsText(sections: readonly string[]): string {
  const present = sections.filter((section) => section.trim() !== '');
  if (present.length === 0) return '';
  return `${present.length === 1 ? 'Sección' : 'Secciones'}: ${present.join(', ')}.`;
}
