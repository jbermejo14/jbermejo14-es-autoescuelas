import React from 'react';
import { formatExams, formatPercent } from '@/lib/format';
import type { ResultSummary } from '@/lib/results';

const NO_RESULT_TEXT = 'sin exámenes';

/** Texto de un porcentaje: « 48,1 % », o « pocos exámenes (n) » cuando no hay exámenes suficientes. */
export function rateText(summary: ResultSummary | undefined): string {
  if (summary === undefined || summary.exams === 0) return NO_RESULT_TEXT;
  if (summary.rate === null) return `pocos exámenes (${summary.exams})`;
  return formatPercent(summary.rate);
}

/** Porcentaje de aprobados o aviso de pocos exámenes. */
export function RateValue({ summary }: { summary: ResultSummary | undefined }) {
  const hasRate = summary !== undefined && summary.rate !== null;
  return <span className={hasRate ? undefined : 'text-muted'}>{rateText(summary)}</span>;
}

/** Texto de la parte de aprobados a la primera, o guion si no se muestra. */
export function firstShareText(summary: ResultSummary | undefined): string {
  return summary === undefined || summary.firstShare === null ? '–' : formatPercent(summary.firstShare);
}

/** Cifra de exámenes con su unidad. */
export function examsText(summary: ResultSummary | undefined): string {
  return summary === undefined ? '–' : formatExams(summary.exams);
}
