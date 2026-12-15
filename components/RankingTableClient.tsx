'use client';

import React, { useMemo, useState } from 'react';
import { InternalLink } from '@/components/InternalLink';
import { ResponsiveHeading } from '@/components/ResponsiveHeading';
import { RowExtraLine } from '@/components/RowExtraLine';
import { formatExams } from '@/lib/format';
import { schoolPath } from '@/lib/routes';

export interface SerializedRankingRow {
  code: string;
  slug: string;
  displayName: string;
  hasPage: boolean;
  rateFormatted: string;
  examsFormatted: string;
  exams: number;
  firstText: string;
  firstRate: number;
}

export interface RankingTableClientProps {
  rows: SerializedRankingRow[];
  scope: string;
  caption: string;
  noticeText: string;
  dataNoticeId: string;
}

type SortKey = 'rate' | 'exams' | 'first';

const NO_FIRST_SHARE = '–';

/** Segunda línea de móvil: « 1.234 exámenes · 52 % a la primera » (sin la parte de la primera si no se muestra). */
function extraLineText(row: SerializedRankingRow): string {
  const exams = formatExams(row.exams);
  return row.firstText === NO_FIRST_SHARE ? exams : `${exams} · ${row.firstText} a la primera`;
}

export function RankingTableClient({ rows, scope, caption, noticeText, dataNoticeId }: RankingTableClientProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('rate');

  const indexedRows = useMemo(() => rows.map((row, index) => ({ row, basePos: index + 1 })), [rows]);

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? indexedRows.filter((item) => item.row.displayName.toLowerCase().includes(q))
      : indexedRows;

    if (sortBy === 'rate') return filtered;
    return [...filtered].sort((a, b) => {
      if (sortBy === 'exams') return b.row.exams - a.row.exams;
      return b.row.firstRate - a.row.firstRate;
    });
  }, [indexedRows, query, sortBy]);

  return (
    <>
      {rows.length > 10 && (
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Filtrar entre ${rows.length} autoescuelas…`}
            aria-label="Filtrar autoescuelas por nombre"
            className="w-full sm:w-72 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg focus:border-accent focus:outline-none"
          />
          <div className="flex items-center gap-2 text-xs">
            <span className="text-muted">Ordenar por:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Ordenar autoescuelas"
              className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-fg focus:border-accent focus:outline-none"
            >
              <option value="rate">% aprobados</option>
              <option value="exams">Más exámenes</option>
              <option value="first">% a la primera</option>
            </select>
          </div>
        </div>
      )}
      <div className="card table-card">
        <div className="table-responsive">
          <table className="guide-table">
            <caption className="text-left text-sm text-muted p-3">{caption}</caption>
            <thead>
              <tr>
                <th scope="col">
                  <ResponsiveHeading long="Pos." short="#" fullText="Posición" />
                </th>
                <th scope="col">Autoescuela</th>
                <th scope="col" className="col-rate">
                  <ResponsiveHeading long={`Aprobados ${scope}`} short="Aprobados" />
                </th>
                <th scope="col" className="col-secondary">Exámenes</th>
                <th scope="col" className="col-secondary">A la primera</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ row, basePos }) => (
                <tr key={row.code}>
                  <td>{basePos}</td>
                  <th scope="row">
                    {row.hasPage ? (
                      <InternalLink href={schoolPath(row.slug)}>{row.displayName}</InternalLink>
                    ) : (
                      row.displayName
                    )}
                    <RowExtraLine text={extraLineText(row)} />
                  </th>
                  <td className="col-rate">{row.rateFormatted}</td>
                  <td className="col-secondary">{row.examsFormatted}</td>
                  <td className="col-secondary">{row.firstText}</td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="text-center text-sm text-muted py-6">
                    No hay autoescuelas que coincidan con «{query}».
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
      <p className="text-sm text-muted mt-3">
        {noticeText} Más información en <a href={`#${dataNoticeId}`}>Cómo leer estos datos</a>.
      </p>
    </>
  );
}
