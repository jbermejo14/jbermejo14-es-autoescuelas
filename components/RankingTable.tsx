import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { formatInteger, formatPercent } from '@/lib/format';
import { schoolPath } from '@/lib/routes';
import { summarizeTally } from '@/lib/results';
import type { RankedSchool } from '@/lib/schools';
import { firstShareText } from '@/components/RateValue';
import { DATA_NOTICE_ID, RANKING_SAMPLE_NOTICE } from '@/lib/texts';

export interface RankingTableProps {
  rows: RankedSchool[];
  /** Ámbito de los resultados de cada autoescuela: « en la provincia » o « en este centro ». */
  scope: string;
  caption: string;
}

/** Clasificación de autoescuelas por porcentaje de aprobados (todas las filas superan el umbral de exámenes). */
export function RankingTable({ rows, scope, caption }: RankingTableProps) {
  return (
    <>
      <div className="card table-card">
        <div className="table-responsive">
          <table className="guide-table">
            <caption className="text-left text-sm text-muted p-3">{caption}</caption>
            <thead>
              <tr>
                <th scope="col">Pos.</th>
                <th scope="col">Autoescuela</th>
                <th scope="col">Aprobados {scope}</th>
                <th scope="col">Exámenes</th>
                <th scope="col">A la primera</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => (
                <tr key={row.school.code}>
                  <td>{index + 1}</td>
                  <th scope="row">
                    {row.school.hasPage ? (
                      <InternalLink href={schoolPath(row.school.slug)}>{row.school.displayName}</InternalLink>
                    ) : (
                      row.school.displayName
                    )}
                  </th>
                  <td>{formatPercent(row.rate)}</td>
                  <td>{formatInteger(row.exams)}</td>
                  <td>{firstShareText(summarizeTally(row.tally))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-sm text-muted mt-3">
        {RANKING_SAMPLE_NOTICE} Más información en <a href={`#${DATA_NOTICE_ID}`}>Cómo leer estos datos</a>.
      </p>
    </>
  );
}
