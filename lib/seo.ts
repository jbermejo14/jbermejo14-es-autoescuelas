// Títulos y descripciones de cada tipo de página, ajustados a los límites de SEO del contrato:
// título completo (con « | Ododex ») de 65 caracteres como máximo y descripción de 120 a 160.
import type { ExamsPeriod, ResultEntry } from './aggregate';
import { formatExams, formatPercentPlain, formatPeriod } from './format';
import { centreLabel, centreWithProvince, provinceLabel, schoolHeading } from './labels';
import { HOME_PATH, MAP_PATH, RANKINGS_PATH, examCentrePath, provincePath, schoolPath } from './routes';
import { HEADLINE, examCentres, schoolsWithPage } from './schools';
import type { ExamCentre, Province, School } from './schools';
import { summarizeResult } from './results';
import type { ResultSummary } from './results';
import {
  PAGE_META_MAX_DESCRIPTION_LENGTH,
  PAGE_META_MAX_TITLE_LENGTH,
  PAGE_META_MIN_DESCRIPTION_LENGTH,
} from './pageMetadata';
import type { PageMeta } from './pageMetadata';

const SEO_ELLIPSIS = '…';
const SEO_WORD_SEPARATOR = ' ';
const SEO_TITLE_SEPARATOR = ': ';
const SEO_SCHOOL_PREFIX = 'Autoescuela';

/** Resumen del práctico del B de unos resultados, con el que se escribe el SEO de cada página. */
function seoHeadline(results: ResultEntry[]): ResultSummary | undefined {
  return summarizeResult(results, HEADLINE);
}

function seoTruncate(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  const cut = text.slice(0, maxLength - SEO_ELLIPSIS.length);
  const lastSpace = cut.lastIndexOf(SEO_WORD_SEPARATOR);
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}${SEO_ELLIPSIS}`;
}

/** Primer título (sin marca) que cabe en el límite; si ninguno cabe, el último recortado. */
function seoFitTitle(candidates: readonly string[]): string {
  const fitting = candidates.find((text) => text.length <= PAGE_META_MAX_TITLE_LENGTH);
  return fitting ?? seoTruncate(candidates[candidates.length - 1], PAGE_META_MAX_TITLE_LENGTH);
}

/** Título con un inicio fijo y un final variable que se recorta para que quepa. */
function seoTitleWithTail(prefix: string, tail: string): string {
  return `${prefix}${seoTruncate(tail, PAGE_META_MAX_TITLE_LENGTH - prefix.length)}`;
}

/** Primera descripción de 120 a 160 caracteres; si ninguna, la primera que no pasa de 160; si no, la última recortada. */
function seoFitDescription(candidates: readonly string[]): string {
  const inRange = (text: string) =>
    text.length >= PAGE_META_MIN_DESCRIPTION_LENGTH && text.length <= PAGE_META_MAX_DESCRIPTION_LENGTH;
  const found = candidates.find(inRange) ?? candidates.find((text) => text.length <= PAGE_META_MAX_DESCRIPTION_LENGTH);
  return found ?? seoTruncate(candidates[candidates.length - 1], PAGE_META_MAX_DESCRIPTION_LENGTH);
}

/** « 52,3 % de aprobados » o, con pocos exámenes, « resultados de los exámenes ». */
function seoRateClause(summary: ResultSummary | undefined): string {
  return summary?.rate == null ? 'resultados de exámenes' : `${formatPercentPlain(summary.rate)} de aprobados`;
}

function seoRateInPractical(summary: ResultSummary | undefined): string | null {
  if (summary?.rate == null) return null;
  return `${formatPercentPlain(summary.rate)} en el práctico del B (${formatExams(summary.exams)})`;
}

export function homeSeo(period: ExamsPeriod): PageMeta {
  const months = formatPeriod(period);
  return {
    title: 'Aprobados por autoescuela: datos oficiales de la DGT',
    description: seoFitDescription([
      `Porcentaje de aprobados de cada autoescuela en el práctico y el teórico, por provincia y centro de examen. Datos de la DGT: ${months}.`,
      `Porcentaje de aprobados de cada autoescuela en los exámenes de la DGT, por provincia y centro de examen. Datos oficiales: ${months}.`,
    ]),
    path: HOME_PATH,
  };
}

export function rankingsSeo(period: ExamsPeriod): PageMeta {
  const months = formatPeriod(period);
  return {
    title: seoFitTitle([
      'Mejores y peores provincias para aprobar el carnet',
      'Ranking de provincias por aprobados DGT',
    ]),
    description: seoFitDescription([
      `Ranking de mejores y peores provincias para aprobar el práctico del carnet B según datos oficiales de la DGT (${months}).`,
      'Ranking de provincias con mayor y menor porcentaje de aprobados en el examen práctico y teórico del permiso B según datos oficiales DGT.',
    ]),
    path: RANKINGS_PATH,
  };
}

export function provinceSeo(province: Province, period: ExamsPeriod): PageMeta {
  const name = provinceLabel(province.name);
  const summary = seoHeadline(province.results);
  const rate = seoRateInPractical(summary);
  const months = formatPeriod(period);
  const average = rate === null ? 'resultados de sus autoescuelas' : `media de ${rate}`;
  const shortAverage = summary?.rate == null ? average : `media de ${formatPercentPlain(summary.rate)} en el práctico del B`;
  return {
    title: seoFitTitle([`Autoescuelas de ${name}: ${seoRateClause(summary)}`, `Aprobados en autoescuelas de ${name}`]),
    description: seoFitDescription([
      `Aprobados en las autoescuelas de ${name}: ${average}. Clasificación y centros de examen. Datos de la DGT, ${months}.`,
      `Aprobados en las autoescuelas de ${name}: ${average}. Clasificación y centros de examen. Datos de la DGT.`,
      `Aprobados en las autoescuelas de ${name}: ${shortAverage}. Clasificación y centros de examen. Datos de la DGT.`,
      `Porcentaje de aprobados de las autoescuelas de ${name}, con su clasificación y sus centros de examen. Datos oficiales de la DGT.`,
    ]),
    path: provincePath(province.slug),
  };
}

let seoAmbiguousCentreLabels: Set<string> | null = null;

/** Nombres de centro que se repiten en varias provincias: su título no puede omitir la provincia. */
function seoIsAmbiguousCentre(centre: ExamCentre): boolean {
  if (seoAmbiguousCentreLabels === null) {
    const seen = new Set<string>();
    seoAmbiguousCentreLabels = new Set<string>();
    for (const other of examCentres()) {
      const label = centreLabel(other.name);
      if (seen.has(label)) seoAmbiguousCentreLabels.add(label);
      seen.add(label);
    }
  }
  return seoAmbiguousCentreLabels.has(centreLabel(centre.name));
}

export function examCentreSeo(centre: ExamCentre, period: ExamsPeriod): PageMeta {
  const place = centreWithProvince(centre.name, centre.province);
  const summary = seoHeadline(centre.results);
  const rate = seoRateInPractical(summary);
  const months = formatPeriod(period);
  const average = rate === null ? 'resultados de las autoescuelas que examinan allí' : `media de ${rate}`;
  const lead = 'Aprobados en el centro de examen de';
  const titleLead = 'Aprobados en el centro de';
  return {
    title: seoFitTitle([
      `${titleLead} ${place}`,
      ...(seoIsAmbiguousCentre(centre) ? [] : [`${titleLead} ${centreLabel(centre.name)}`]),
      seoTitleWithTail(`${titleLead} `, place),
    ]),
    description: seoFitDescription([
      `${lead} ${place}: ${average}. Clasificación de sus autoescuelas. Datos de la DGT, ${months}.`,
      `${lead} ${place}: ${average}. Clasificación de sus autoescuelas. Datos de la DGT.`,
      `${lead} ${place} y clasificación de las autoescuelas que examinan allí. Datos oficiales de la DGT, ${months}.`,
      `${lead} ${place} y clasificación de las autoescuelas que examinan allí. Datos de la DGT.`,
      `Porcentaje de aprobados en el centro de examen de ${place}. Clasificación de sus autoescuelas. Datos de la DGT.`,
    ]),
    path: examCentrePath(centre.slug),
  };
}

let seoAmbiguousKeys: Set<string> | null = null;

function seoNameKey(school: School): string {
  return `${school.displayName}|${school.province ?? ''}`;
}

/** Nombres que se repiten con la misma provincia (p. ej. « Turno Libre »): su título lleva el código para no coincidir. */
function seoIsAmbiguous(school: School): boolean {
  if (seoAmbiguousKeys === null) {
    const seen = new Set<string>();
    seoAmbiguousKeys = new Set<string>();
    for (const other of schoolsWithPage()) {
      const key = seoNameKey(other);
      if (seen.has(key)) seoAmbiguousKeys.add(key);
      seen.add(key);
    }
  }
  return seoAmbiguousKeys.has(seoNameKey(school));
}

function seoSchoolTitle(school: School, clause: string): string {
  const heading = schoolHeading(school.displayName);
  const where = school.province === null ? '' : ` (${provinceLabel(school.province)})`;
  const codeTag = ` (${school.code})`;
  const codeOnly = `${SEO_SCHOOL_PREFIX} ${school.code}${SEO_TITLE_SEPARATOR}${clause}`;
  const nameRoom = PAGE_META_MAX_TITLE_LENGTH - clause.length - SEO_TITLE_SEPARATOR.length - codeTag.length;
  const ambiguous = [
    `${heading}${codeTag}${where}: ${clause}`,
    `${school.displayName}${codeTag}${where}: ${clause}`,
    `${school.displayName}${codeTag}: ${clause}`,
    codeOnly,
    `${seoTruncate(school.displayName, nameRoom)}${codeTag}: ${clause}`,
  ];
  const nameRoomPlain = PAGE_META_MAX_TITLE_LENGTH - clause.length - SEO_TITLE_SEPARATOR.length;
  const plain = [
    `${heading}${where}: ${clause}`,
    `${school.displayName}${where}: ${clause}`,
    `${school.displayName}: ${clause}`,
    codeOnly,
    `${seoTruncate(school.displayName, nameRoomPlain)}: ${clause}`,
  ];
  return seoFitTitle(seoIsAmbiguous(school) ? ambiguous : plain);
}

export function schoolSeo(school: School, period: ExamsPeriod): PageMeta {
  const heading = schoolHeading(school.displayName);
  const summary = seoHeadline(school.results);
  const rate = seoRateInPractical(summary);
  const months = formatPeriod(period);
  const detail = rate === null ? `${formatExams(school.exams)} en total` : rate;
  const place = school.province === null ? '' : ` en ${provinceLabel(school.province)}`;
  return {
    title: seoSchoolTitle(school, seoRateClause(summary)),
    description: seoFitDescription([
      `Resultados de exámenes de ${heading} (${school.code})${place}: ${detail}. Datos de la DGT, ${months}.`,
      `Resultados de exámenes de ${heading} (${school.code})${place}: ${detail}. Datos de la DGT.`,
      `Resultados de exámenes de ${school.displayName} (${school.code})${place}: ${detail}. Datos de la DGT.`,
    ]),
    path: schoolPath(school.slug),
  };
}

export function mapSeo(period: ExamsPeriod): PageMeta {
  const months = formatPeriod(period);
  return {
    title: 'Mapa de aprobados por centro de examen DGT',
    description: seoFitDescription([
      `Mapa de España con el porcentaje de aprobados en cada centro de examen de la DGT, por prueba y permiso. Datos oficiales: ${months}.`,
      'Mapa de España con el porcentaje de aprobados en cada centro de examen de la DGT, por prueba y permiso. Datos oficiales de la DGT.',
    ]),
    path: MAP_PATH,
  };
}
