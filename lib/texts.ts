// Textos y enlaces fijos que se repiten en varias páginas de datos.
import { formatInteger } from './format';
import { MIN_EXAMS_FOR_PAGE, MIN_EXAMS_FOR_RATE } from './schools';

/** Listado oficial de la DGT donde se publican los microdatos. */
export const DGT_LISTING_URL =
  'https://www.dgt.es/menusecundario/dgt-en-cifras/matraba-listados/conductores-autoescuelas.html';
export const SOURCE_NAME = 'DGT, microdatos de exámenes por autoescuela';
export const DEFINITION_PASS_RATE = 'Aprobados = aptos / exámenes realizados en esa prueba.';
export const DEFINITION_FIRST_ATTEMPT =
  '“A la primera” = parte de los aprobados que aprobó en su primera convocatoria.';
export const LIMITS_NOTICE =
  'El porcentaje de aprobados no mide la calidad de una autoescuela: depende también del centro de examen, del número de alumnos que presenta y de cuándo presenta a cada uno. Úsalo como un dato más, no como una valoración.';
export const FEW_EXAMS_NOTICE = `Solo se muestra el porcentaje cuando hay al menos ${MIN_EXAMS_FOR_RATE} exámenes de esa prueba; con menos, el resultado sería poco fiable.`;
export const PAGE_THRESHOLD_NOTICE = `Solo tienen página propia las autoescuelas con al menos ${MIN_EXAMS_FOR_PAGE} exámenes en el periodo.`;
/** Etiquetas de ámbito: los resultados por lugar solo cuentan los exámenes hechos allí. */
export const SCOPE_PROVINCE = 'en la provincia';
export const SCOPE_CENTRE = 'en este centro';
export const SCOPE_TOTAL = 'total';

/** Ancla de la sección « Cómo leer estos datos » (la enlazan las clasificaciones). */
export const DATA_NOTICE_ID = 'como-leer-los-datos';
/** Aviso fijo bajo cada clasificación: el número de exámenes condiciona el porcentaje. */
export const RANKING_SAMPLE_NOTICE =
  'Con pocos exámenes, el porcentaje varía mucho de un mes a otro: una diferencia pequeña entre dos autoescuelas puede deberse al azar.';

/** « 1 autoescuela más examina en X, pero no aparece... » / « 3 autoescuelas más examinan... ». `place`: « en Zaragoza ». */
export function unrankedNotice(count: number, place: string): string {
  const reason = `menos de ${MIN_EXAMS_FOR_RATE} exámenes del práctico del B`;
  return count === 1
    ? `1 autoescuela más examina ${place}, pero no aparece en la clasificación porque tiene ${reason}.`
    : `${formatInteger(count)} autoescuelas más examinan ${place}, pero no aparecen en la clasificación porque tienen ${reason}.`;
}
