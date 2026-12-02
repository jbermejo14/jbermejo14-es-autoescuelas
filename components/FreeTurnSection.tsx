import React from 'react';
import type { ResultEntry } from '@/lib/aggregate';
import { formatExams } from '@/lib/format';
import { THEORY_B } from '@/lib/labels';
import { summarizeResult } from '@/lib/results';
import type { ResultSummary } from '@/lib/results';
import { HEADLINE } from '@/lib/schools';
import { SCOPE_PROVINCE } from '@/lib/texts';
import { RateValue } from '@/components/RateValue';

export interface FreeTurnSectionProps {
  /** Resultados del turno libre en la provincia. */
  results: ResultEntry[];
  /** Nombre de la provincia para mostrar. */
  name: string;
}

function FreeTurnLine({ title, summary }: { title: string; summary: ResultSummary | undefined }) {
  if (summary === undefined) return null;
  return (
    <li>
      {title} {SCOPE_PROVINCE}: <strong><RateValue summary={summary} /></strong> ({formatExams(summary.exams)})
    </li>
  );
}

/**
 * Turno libre: quienes se presentan sin autoescuela. Va aparte de la clasificación porque no es una
 * autoescuela. Se muestran el práctico y el teórico del B, los que tengan exámenes (en muchas provincias
 * el turno libre solo hace el teórico).
 */
export function FreeTurnSection({ results, name }: FreeTurnSectionProps) {
  const practical = summarizeResult(results, HEADLINE);
  const theory = summarizeResult(results, THEORY_B);
  if (practical === undefined && theory === undefined) return null;
  return (
    <section aria-labelledby="free-turn-title" className="card">
      <h2 id="free-turn-title" className="text-xl font-bold mb-3">
        Turno libre (sin autoescuela)
      </h2>
      <p className="text-sm text-muted mb-2">
        En la DGT figuran como « turno libre » quienes se presentan a examen en {name} sin autoescuela. No es una autoescuela y no entra en la clasificación.
      </p>
      <ul className="data-sources-list">
        <FreeTurnLine title="Práctico del B" summary={practical} />
        <FreeTurnLine title="Teórico del B" summary={theory} />
      </ul>
    </section>
  );
}
