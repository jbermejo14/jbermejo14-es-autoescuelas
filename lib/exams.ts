// Lectura de los microdatos de exámenes por autoescuela de la DGT (ver ARCHITECTURE.md, §2).

/** Una fila del fichero mensual: resultados de una sección de autoescuela en una prueba y un permiso. */
export interface ExamRow {
  /** `null` cuando la DGT indica `N.D.` (no disponible). */
  province: string | null;
  examCentre: string;
  schoolCode: string;
  schoolName: string;
  section: string;
  month: number;
  year: number;
  examType: string;
  licence: string;
  passed: number;
  passedFirst: number;
  passedSecond: number;
  passedThirdFourth: number;
  passedFifthPlus: number;
  failed: number;
}

/** Totales de una prueba: aprobados, suspensos y aprobados en la primera convocatoria. */
export interface Tally {
  passed: number;
  failed: number;
  passedFirst: number;
}

/** Identifica una prueba concreta: tipo de examen y permiso. */
export interface ResultKey {
  examType: string;
  licence: string;
}

const FIELD_SEPARATOR = ';';
const NOT_AVAILABLE = 'N.D.';
const HEADER_LINE_NUMBER = 1;
const FIRST_MONTH = 1;
const LAST_MONTH = 12;
const BYTE_ORDER_MARK = '\uFEFF';
const DIGITS_ONLY = /^\d+$/;

const TEXT_COLUMNS = {
  province: 'DESC_PROVINCIA',
  examCentre: 'CENTRO_EXAMEN',
  schoolCode: 'CODIGO_AUTOESCUELA',
  schoolName: 'NOMBRE_AUTOESCUELA',
  section: 'CODIGO_SECCION',
  examType: 'TIPO_EXAMEN',
  licence: 'NOMBRE_PERMISO',
} as const;

const NUMBER_COLUMNS = {
  month: 'MES',
  year: 'ANYO',
  passed: 'NUM_APTOS',
  passedFirst: 'NUM_APTOS_1conv',
  passedSecond: 'NUM_APTOS_2conv',
  passedThirdFourth: 'NUM_APTOS_3o4conv',
  passedFifthPlus: 'NUM_APTOS_5_o_mas_conv',
  failed: 'NUM_NO_APTOS',
} as const;

type ColumnIndexes = Record<string, number>;

/** Decodifica bytes ISO-8859-1 (cada byte es un carácter Unicode del mismo valor). */
export function decodeLatin1(bytes: Uint8Array): string {
  return new TextDecoder('latin1').decode(bytes);
}

function findColumnIndexes(headerLine: string): ColumnIndexes {
  const names = headerLine.split(FIELD_SEPARATOR).map((name) => name.trim());
  const indexes: ColumnIndexes = {};
  const required = [...Object.values(TEXT_COLUMNS), ...Object.values(NUMBER_COLUMNS)];
  for (const column of required) {
    const index = names.indexOf(column);
    if (index < 0) {
      throw new Error(`Línea ${HEADER_LINE_NUMBER}: falta la columna ${column} en la cabecera.`);
    }
    indexes[column] = index;
  }
  return indexes;
}

function readNumber(fields: string[], column: string, indexes: ColumnIndexes, lineNumber: number): number {
  const value = (fields[indexes[column]] ?? '').trim();
  if (!DIGITS_ONLY.test(value)) {
    throw new Error(`Línea ${lineNumber}: la columna ${column} no es un entero válido («${value}»).`);
  }
  return Number(value);
}

function readText(fields: string[], column: string, indexes: ColumnIndexes): string {
  return (fields[indexes[column]] ?? '').trim();
}

function parseExamLine(line: string, indexes: ColumnIndexes, lineNumber: number): ExamRow {
  const fields = line.split(FIELD_SEPARATOR);
  const text = (column: string) => readText(fields, column, indexes);
  const number = (column: string) => readNumber(fields, column, indexes, lineNumber);
  const month = number(NUMBER_COLUMNS.month);
  if (month < FIRST_MONTH || month > LAST_MONTH) {
    throw new Error(`Línea ${lineNumber}: el mes ${month} está fuera del rango ${FIRST_MONTH}-${LAST_MONTH}.`);
  }
  const province = text(TEXT_COLUMNS.province);
  return {
    province: province === NOT_AVAILABLE ? null : province,
    examCentre: text(TEXT_COLUMNS.examCentre),
    schoolCode: text(TEXT_COLUMNS.schoolCode),
    schoolName: text(TEXT_COLUMNS.schoolName),
    section: text(TEXT_COLUMNS.section),
    month,
    year: number(NUMBER_COLUMNS.year),
    examType: text(TEXT_COLUMNS.examType),
    licence: text(TEXT_COLUMNS.licence),
    passed: number(NUMBER_COLUMNS.passed),
    passedFirst: number(NUMBER_COLUMNS.passedFirst),
    passedSecond: number(NUMBER_COLUMNS.passedSecond),
    passedThirdFourth: number(NUMBER_COLUMNS.passedThirdFourth),
    passedFifthPlus: number(NUMBER_COLUMNS.passedFifthPlus),
    failed: number(NUMBER_COLUMNS.failed),
  };
}

/**
 * Interpreta el texto de un fichero mensual (ya decodificado). Las columnas se buscan por nombre.
 * Lanza un `Error` con el número de línea si falta una columna o un valor numérico no es válido.
 */
export function parseExamFile(text: string): ExamRow[] {
  const lines = text.replace(BYTE_ORDER_MARK, '').split('\n').map((line) => line.replace(/\r$/, ''));
  if (lines[0] === undefined || lines[0].trim() === '') {
    throw new Error(`Línea ${HEADER_LINE_NUMBER}: el fichero no tiene cabecera.`);
  }
  const indexes = findColumnIndexes(lines[0]);
  const rows: ExamRow[] = [];
  for (let position = 1; position < lines.length; position++) {
    if (lines[position].trim() === '') continue;
    rows.push(parseExamLine(lines[position], indexes, position + 1));
  }
  return rows;
}

/** Proporción de aprobados sobre exámenes realizados; `null` si no hubo exámenes. */
export function passRate(tally: Tally): number | null {
  const exams = tally.passed + tally.failed;
  return exams === 0 ? null : tally.passed / exams;
}

/** Parte de los aprobados que aprobó en la primera convocatoria; `null` si no hubo aprobados. */
export function firstAttemptShare(tally: Tally): number | null {
  return tally.passed === 0 ? null : tally.passedFirst / tally.passed;
}
