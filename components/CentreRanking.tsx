'use client';

import React, { useState } from 'react';
import { InternalLink } from '@/components/InternalLink';
import { formatInteger, formatPercent } from '@/lib/format';
import { RANKING_INITIAL_ROWS } from '@/lib/mapView';
import type { RankingRow } from '@/lib/mapView';

const FEW_EXAMS_TEXT = 'pocos exámenes';
const NO_POSITION = '–';
const UNLOCATED_TEXT = 'sin ubicación en el mapa';

export interface CentreRankingProps {
  /** Filas ya ordenadas con `rankingRows`. */
  rows: RankingRow[];
  /** Prueba elegida, para el título: « Práctico · B ». */
  optionLabel: string;
}

function positionOf(row: RankingRow, index: number): string {
  return row.rate === null ? NO_POSITION : String(index + 1);
}

function RankingBody({ rows }: { rows: RankingRow[] }) {
  return (
    <tbody>
      {rows.map((row, index) => (
        <tr key={row.slug}>
          <td>{positionOf(row, index)}</td>
          <th scope="row">
            <InternalLink href={row.href}>{row.name}</InternalLink>
            <span className="map-ranking-province text-muted">{row.province}</span>
            {!row.located && <span className="map-ranking-province text-muted">{UNLOCATED_TEXT}</span>}
          </th>
          <td className={row.rate === null ? 'text-muted' : undefined}>
            {row.rate === null ? FEW_EXAMS_TEXT : formatPercent(row.rate)}
          </td>
          <td>{formatInteger(row.exams)}</td>
        </tr>
      ))}
    </tbody>
  );
}

/**
 * Centros de examen ordenados por porcentaje de aprobados. Se renderiza en el servidor con la prueba
 * por defecto (se ve e indexa sin JavaScript) y en el cliente con la que elija el visitante.
 */
export function CentreRanking({ rows, optionLabel }: CentreRankingProps) {
  const [expanded, setExpanded] = useState(false);
  const visibleRows = expanded ? rows : rows.slice(0, RANKING_INITIAL_ROWS);
  return (
    <section aria-labelledby="centre-ranking-title" className="flex flex-col gap-3">
      <h2 id="centre-ranking-title" className="text-xl font-bold">
        Centros de examen ordenados por aprobados
      </h2>
      <div className="card table-card">
        <div className="table-responsive">
          <table className="guide-table map-ranking">
            <caption className="text-left text-sm text-muted p-3">
              Prueba: {optionLabel}. Los centros con pocos exámenes van al final, sin porcentaje.
            </caption>
            <thead>
              <tr>
                <th scope="col">Pos.</th>
                <th scope="col">Centro</th>
                <th scope="col">Aprobados</th>
                <th scope="col">Exámenes</th>
              </tr>
            </thead>
            <RankingBody rows={visibleRows} />
          </table>
        </div>
      </div>
      {rows.length > RANKING_INITIAL_ROWS && (
        <button
          type="button"
          className="btn btn-secondary self-start"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? `Ver solo los ${RANKING_INITIAL_ROWS} primeros` : `Ver los ${rows.length} centros`}
        </button>
      )}
    </section>
  );
}
