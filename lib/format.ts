// Formato de cifras y fechas en español para las páginas.
import type { ExamsPeriod } from './aggregate';

const FORMAT_LOCALE = 'es-ES';
const FORMAT_TIME_ZONE = 'UTC';
/** Espacio duro: evita que la cifra y su unidad queden en líneas distintas. */
const FORMAT_NBSP = ' ';
const FORMAT_RATE_DECIMALS = 1;
const FORMAT_PERCENT_FACTOR = 100;
const FORMAT_PERIOD_SEPARATOR = ' – ';
const FORMAT_PERIOD_PART = /^(\d{4})-(\d{2})$/;
const FORMAT_MONTHS_PER_YEAR = 12;

// 'always' agrupa también los miles de cuatro cifras ("1.234"), que es-ES omite por defecto.
const formatIntegerFormatter = new Intl.NumberFormat(FORMAT_LOCALE, {
  maximumFractionDigits: 0,
  useGrouping: 'always',
});
const formatPercentFormatter = new Intl.NumberFormat(FORMAT_LOCALE, {
  minimumFractionDigits: FORMAT_RATE_DECIMALS,
  maximumFractionDigits: FORMAT_RATE_DECIMALS,
});
const formatMonthYearFormatter = new Intl.DateTimeFormat(FORMAT_LOCALE, {
  month: 'long',
  year: 'numeric',
  timeZone: FORMAT_TIME_ZONE,
});
const formatLongDateFormatter = new Intl.DateTimeFormat(FORMAT_LOCALE, {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: FORMAT_TIME_ZONE,
});

/** "1.234": entero con separador de miles. */
export function formatInteger(value: number): string {
  return formatIntegerFormatter.format(value);
}

/** "1 examen", "1.234 exámenes". */
export function formatExams(value: number): string {
  return `${formatInteger(value)} ${value === 1 ? 'examen' : 'exámenes'}`;
}

/** "48,1 %" a partir de una proporción entre 0 y 1, con espacio duro antes del símbolo. */
export function formatPercent(rate: number): string {
  return `${formatPercentFormatter.format(rate * FORMAT_PERCENT_FACTOR)}${FORMAT_NBSP}%`;
}

/** Igual que `formatPercent` pero con espacio normal: para títulos, descripciones y JSON-LD. */
export function formatPercentPlain(rate: number): string {
  return formatPercent(rate).replace(FORMAT_NBSP, ' ');
}

/** "noviembre de 2025" a partir de `AAAA-MM`. Lanza Error si el formato no es válido. */
export function formatPeriodMonth(month: string): string {
  const match = FORMAT_PERIOD_PART.exec(month);
  if (match === null) throw new Error(`Mes con formato inválido "${month}": se esperaba AAAA-MM.`);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > FORMAT_MONTHS_PER_YEAR) {
    throw new Error(`Mes fuera de rango en "${month}": se esperaba un mes entre 01 y 12.`);
  }
  return formatMonthYearFormatter.format(new Date(Date.UTC(Number(match[1]), monthNumber - 1, 1)));
}

/** "noviembre de 2025 – octubre de 2026". */
export function formatPeriod(period: ExamsPeriod): string {
  return [formatPeriodMonth(period.from), formatPeriodMonth(period.to)].join(FORMAT_PERIOD_SEPARATOR);
}

/** "2 de diciembre de 2026" a partir de una fecha ISO (día en UTC). */
export function formatLongDate(iso: string): string {
  return formatLongDateFormatter.format(new Date(iso));
}
