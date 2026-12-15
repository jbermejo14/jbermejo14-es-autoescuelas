'use client';

import React, { useMemo, useState } from 'react';
import { InternalLink } from '@/components/InternalLink';
import { ResponsiveHeading } from '@/components/ResponsiveHeading';
import { RowExtraLine } from '@/components/RowExtraLine';
import { formatExams } from '@/lib/format';
import { provincePath } from '@/lib/routes';

export interface SerializedProvinceRankingRow {
  slug: string;
  label: string;
  practicalRate: number;
  practicalRateFormatted: string;
  practicalExams: number;
  practicalExamsFormatted: string;
  practicalFirstShare: number;
  practicalFirstFormatted: string;
  theoryRate: number;
  theoryRateFormatted: string;
  schoolsCount: number;
}

export interface ProvinceRankingTableClientProps {
  rows: SerializedProvinceRankingRow[];
}

type ProvinceSortKey = 'best' | 'worst' | 'theory' | 'first' | 'exams';

/** Segunda línea de móvil: « 1.234 exámenes · 52 % a la primera · teórico 68 % ». */
function extraLineText(row: SerializedProvinceRankingRow): string {
  return `${formatExams(row.practicalExams)} · ${row.practicalFirstFormatted} a la primera · teórico ${row.theoryRateFormatted}`;
}

export function ProvinceRankingTableClient({ rows }: ProvinceRankingTableClientProps) {
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<ProvinceSortKey>('best');

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? rows.filter((row) => row.label.toLowerCase().includes(q)) : rows;

    return [...filtered]
      .sort((a, b) => {
        if (sortBy === 'worst') return a.practicalRate - b.practicalRate || b.practicalExams - a.practicalExams;
        if (sortBy === 'theory') return b.theoryRate - a.theoryRate || b.practicalExams - a.practicalExams;
        if (sortBy === 'first') return b.practicalFirstShare - a.practicalFirstShare || b.practicalExams - a.practicalExams;
        if (sortBy === 'exams') return b.practicalExams - a.practicalExams;
        return b.practicalRate - a.practicalRate || b.practicalExams - a.practicalExams;
      })
      .map((row, idx) => ({ row, pos: idx + 1 }));
  }, [rows, query, sortBy]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={`Filtrar entre ${rows.length} provincias…`}
          aria-label="Filtrar provincias por nombre"
          className="w-full sm:w-72 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-fg focus:border-accent focus:outline-none"
        />
        <div className="flex items-center gap-2 text-xs">
          <span className="text-muted">Ordenar por:</span>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ProvinceSortKey)}
            aria-label="Ordenar ranking de provincias"
            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-fg focus:border-accent focus:outline-none"
          >
            <option value="best">Mejores primero (% práctico)</option>
            <option value="worst">Peores primero (% práctico)</option>
            <option value="theory">% teórico del B</option>
            <option value="first">% a la primera (práctico)</option>
            <option value="exams">Más exámenes</option>
          </select>
        </div>
      </div>

      <div className="card table-card">
        <div className="table-responsive">
          <table className="guide-table">
            <caption className="text-left text-sm text-muted p-3">
              Clasificación oficial de provincias por porcentaje de aprobados en el permiso B.
            </caption>
            <thead>
              <tr>
                <th scope="col">
                  <ResponsiveHeading long="Pos." short="#" fullText="Posición" />
                </th>
                <th scope="col">Provincia</th>
                <th scope="col" className="col-rate">
                  <ResponsiveHeading long="Práctico del B" short="Práctico B" />
                </th>
                <th scope="col" className="col-secondary">Exámenes</th>
                <th scope="col" className="col-secondary">A la primera</th>
                <th scope="col" className="col-secondary">Teórico del B</th>
              </tr>
            </thead>
            <tbody>
              {visibleRows.map(({ row, pos }) => (
                <tr key={row.slug}>
                  <td>{pos}</td>
                  <th scope="row">
                    <InternalLink href={provincePath(row.slug)}>{row.label}</InternalLink>
                    <RowExtraLine text={extraLineText(row)} />
                  </th>
                  <td className="col-rate font-mono font-bold">{row.practicalRateFormatted}</td>
                  <td className="col-secondary">{row.practicalExamsFormatted}</td>
                  <td className="col-secondary">{row.practicalFirstFormatted}</td>
                  <td className="col-secondary font-mono">{row.theoryRateFormatted}</td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-sm text-muted py-6">
                    No hay provincias que coincidan con «{query}».
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
