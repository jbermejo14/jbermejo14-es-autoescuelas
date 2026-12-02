import React from 'react';
import { formatInteger, formatPercent } from '@/lib/format';
import { THEORY_B } from '@/lib/labels';
import { summarizeResult } from '@/lib/results';
import type { ResultSummary } from '@/lib/results';
import type { ResultEntry } from '@/lib/aggregate';
import { HEADLINE } from '@/lib/schools';
import { RateValue } from '@/components/RateValue';

export interface HeadlineCardsProps {
  /** Resultados de los que se toman el práctico y el teórico del B. */
  results: ResultEntry[];
  /** Ámbito de las cifras: « en la provincia », « en este centro », « total »... */
  scope: string;
  /** Identificador del título que describe el bloque, para `aria-labelledby`. */
  headingId: string;
  heading: string;
}

function HeadlineCard({ title, scope, summary }: { title: string; scope: string; summary: ResultSummary | undefined }) {
  return (
    <div className="card">
      <h3 className="card-title">
        {title} <span className="text-muted text-sm font-normal">({scope})</span>
      </h3>
      <p className="text-3xl font-extrabold font-mono my-2">
        <RateValue summary={summary} />
      </p>
      {summary !== undefined && summary.exams > 0 && (
        <p className="text-sm text-muted">
          {formatInteger(summary.exams)} exámenes, {formatInteger(summary.passed)} aprobados
          {summary.firstShare !== null && `; ${formatPercent(summary.firstShare)} de los aprobados, a la primera`}.
        </p>
      )}
    </div>
  );
}

/** Práctico y teórico del permiso B de un conjunto de resultados. */
export function HeadlineCards({ results, scope, headingId, heading }: HeadlineCardsProps) {
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="text-xl font-bold mb-3">
        {heading}
      </h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <HeadlineCard title="Práctico del B" scope={scope} summary={summarizeResult(results, HEADLINE)} />
        <HeadlineCard title="Teórico del B" scope={scope} summary={summarizeResult(results, THEORY_B)} />
      </div>
    </section>
  );
}
