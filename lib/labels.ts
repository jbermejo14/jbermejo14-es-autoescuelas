// Etiquetas legibles para provincias, centros de examen y pruebas, a partir de los nombres de la DGT.
import { slugify } from './slug';
import type { ResultKey } from './exams';

const ARTICLES = 'A|O|As|Os|La|Las|El|Los|Els|Les|Illes';
// « Coruña, A » y « Pinar de El Hierro, El (Santa Cruz...) »: el artículo va tras una coma.
const TRAILING_ARTICLE = new RegExp(`^(.+?), (${ARTICLES})(?= \\(|$)`, 'i');
// « Palmas (Las) » y « Palmas (Las) (sin municipio) »: el artículo va entre paréntesis.
const PARENTHESIZED_ARTICLE = new RegExp(`^(.+?) \\((${ARTICLES})\\)`, 'i');
const OPEN_PAREN_SPACE = /\(\s+/g;
const WHITESPACE_RUN = /\s+/g;
const UNSPECIFIED_MUNICIPALITY = /\(municipio sin especificar\)/i;
const UNSPECIFIED_MUNICIPALITY_SHORT = '(sin municipio)';
const WORD_SEPARATORS = /([\s/()-]+)/;
const SHOUTED_WORD = /^\p{Lu}{3,}$/u;
const SHOUTED_CONNECTORS = new Set(['DE', 'DEL', 'LA', 'LAS', 'EL', 'LOS', 'Y', 'E', 'EN']);
const SCHOOL_PREFIX = 'Autoescuela';
const NAME_ALREADY_SCHOOL = /escuela|escola|academia|academy/i;
const NAME_STARTS_AS_SCHOOL = /^(centro|centre|agrupaci[oó]n|agrupacion|grup|formaci[oó]n|formacion)(?!\p{L})/iu;

/**
 * Nombres que la regla general no resuelve. La fuente repite la isla en el nombre del centro:
 * « Santa Cruz de Tenerife TENERIFE ( municipio sin especificar) ».
 */
const NAME_EXCEPTIONS: ReadonlyMap<string, string> = new Map([
  ['Santa Cruz de Tenerife TENERIFE (municipio sin especificar)', 'Santa Cruz de Tenerife (isla de Tenerife, sin municipio)'],
]);

export const EXAM_TYPE_THEORY = 'PRUEBA TEÓRICA';
export const EXAM_TYPE_DRIVING = 'PRUEBA CONDUCCIÓN Y CIRCULACIÓN';
export const EXAM_TYPE_SKILLS = 'PRUEBA DESTREZA';
export const EXAM_TYPE_SPECIFIC = 'PRUEBA ESPECÍFICO';

/** Orden y nombre de las pruebas conocidas; las demás van detrás con su nombre de la fuente. */
const EXAM_TYPE_LABELS: ReadonlyArray<readonly [string, string]> = [
  [EXAM_TYPE_THEORY, 'Teórico'],
  [EXAM_TYPE_DRIVING, 'Práctico (conducción y circulación)'],
  [EXAM_TYPE_SKILLS, 'Destreza'],
  [EXAM_TYPE_SPECIFIC, 'Específico'],
];

/** Prueba teórica del permiso B: segundo dato principal junto al práctico. */
export const THEORY_B: ResultKey = { examType: EXAM_TYPE_THEORY, licence: 'B' };

function capitalizeShoutedWord(part: string, isFirstWord: boolean): string {
  if (!isFirstWord && SHOUTED_CONNECTORS.has(part)) return part.toLowerCase();
  return SHOUTED_WORD.test(part) ? part.charAt(0) + part.slice(1).toLowerCase() : part;
}

function capitalizeShoutedWords(text: string): string {
  return text
    .split(WORD_SEPARATORS)
    .map((part, index) => capitalizeShoutedWord(part, index === 0))
    .join('');
}

function moveArticleFirst(text: string): string {
  const trailing = TRAILING_ARTICLE.exec(text);
  if (trailing !== null) return `${trailing[2]} ${trailing[1]}${text.slice(trailing[0].length)}`;
  const parenthesized = PARENTHESIZED_ARTICLE.exec(text);
  if (parenthesized !== null) return `${parenthesized[2]} ${parenthesized[1]}${text.slice(parenthesized[0].length)}`;
  return text;
}

/**
 * Nombre legible de una provincia o un centro de examen: sin espacios sobrantes, con el artículo delante
 * (« Coruña, A » -> « A Coruña », « Palmas (Las) (sin municipio) » -> « Las Palmas (sin municipio) »),
 * las palabras de más de dos letras en mayúsculas pasadas a capitalizadas y « (municipio sin especificar) »
 * abreviado a « (sin municipio) ».
 */
export function readableName(name: string): string {
  const cleaned = name.replace(OPEN_PAREN_SPACE, '(').replace(WHITESPACE_RUN, ' ').trim();
  const exception = NAME_EXCEPTIONS.get(cleaned);
  if (exception !== undefined) return exception;
  const shortened = cleaned.replace(UNSPECIFIED_MUNICIPALITY, UNSPECIFIED_MUNICIPALITY_SHORT);
  return capitalizeShoutedWords(moveArticleFirst(shortened));
}

/** Nombre de provincia para mostrar. */
export function provinceLabel(name: string): string {
  return readableName(name);
}

/** Nombre de centro de examen para mostrar. */
export function centreLabel(name: string): string {
  return readableName(name);
}

/** « Almansa (Albacete) »; solo « Albacete » si el centro ya empieza por el nombre de la provincia. */
export function centreWithProvince(centre: string, province: string): string {
  const centreName = centreLabel(centre);
  const centreSlug = slugify(centreName);
  const alreadyIncluded = [province, provinceLabel(province)].some((name) => centreSlug.startsWith(slugify(name)));
  return alreadyIncluded ? centreName : `${centreName} (${provinceLabel(province)})`;
}

/** Nombre de prueba para mostrar. */
export function examTypeLabel(examType: string): string {
  return EXAM_TYPE_LABELS.find(([type]) => type === examType)?.[1] ?? examType;
}

/** Posición de la prueba en el orden de presentación. */
export function examTypeOrder(examType: string): number {
  const index = EXAM_TYPE_LABELS.findIndex(([type]) => type === examType);
  return index === -1 ? EXAM_TYPE_LABELS.length : index;
}

/**
 * « Autoescuela Manlia ». No se antepone si el nombre ya dice escuela, escola, academia o academy, ni si
 * empieza por Centro, Centre, Agrupación, Grup o Formación.
 */
export function schoolHeading(displayName: string): string {
  const alreadyNamed = NAME_ALREADY_SCHOOL.test(displayName) || NAME_STARTS_AS_SCHOOL.test(displayName);
  return alreadyNamed ? displayName : `${SCHOOL_PREFIX} ${displayName}`;
}
