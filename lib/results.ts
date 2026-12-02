// Resumen de resultados listo para pintar: aplica el umbral de exámenes para mostrar porcentajes.
import { firstAttemptShare, passRate } from './exams';
import type { ResultKey, Tally } from './exams';
import type { ResultEntry } from './aggregate';
import { findResult, MIN_EXAMS_FOR_RATE } from './schools';

export interface ResultSummary {
  exams: number;
  passed: number;
  passedFirst: number;
  /** Proporción de aprobados (0-1); `null` si hay menos de `MIN_EXAMS_FOR_RATE` exámenes. */
  rate: number | null;
  /** Parte de los aprobados que aprobó a la primera (0-1); `null` si no se muestra el porcentaje. */
  firstShare: number | null;
}

/** Resumen de unos totales. El porcentaje solo se da con exámenes suficientes. */
export function summarizeTally(tally: Tally): ResultSummary {
  const exams = tally.passed + tally.failed;
  const showRate = exams >= MIN_EXAMS_FOR_RATE;
  return {
    exams,
    passed: tally.passed,
    passedFirst: tally.passedFirst,
    rate: showRate ? passRate(tally) : null,
    firstShare: showRate ? firstAttemptShare(tally) : null,
  };
}

/** Resumen de una prueba dentro de una lista de resultados; `undefined` si no hay exámenes de ella. */
export function summarizeResult(results: ResultEntry[], key: ResultKey): ResultSummary | undefined {
  const entry = findResult(results, key);
  return entry === undefined ? undefined : summarizeTally(entry);
}

const MERGE_KEY_SEPARATOR = '\u0000';

/** Suma varias listas de resultados por prueba y permiso (p. ej. los turnos libres que examinan en una provincia). */
export function mergeResults(lists: readonly ResultEntry[][]): ResultEntry[] {
  const merged = new Map<string, ResultEntry>();
  for (const entry of lists.flat()) {
    const key = [entry.examType, entry.licence].join(MERGE_KEY_SEPARATOR);
    const current = merged.get(key) ?? { examType: entry.examType, licence: entry.licence, passed: 0, failed: 0, passedFirst: 0 };
    merged.set(key, {
      ...current,
      passed: current.passed + entry.passed,
      failed: current.failed + entry.failed,
      passedFirst: current.passedFirst + entry.passedFirst,
    });
  }
  return [...merged.values()];
}
