import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { formatInteger } from '@/lib/format';
import type { PlaceComparisonRow, SchoolResultGroup } from '@/lib/schoolView';
import { ResponsiveHeading } from '@/components/ResponsiveHeading';
import { examsText, firstShareText, RateValue } from '@/components/RateValue';

/** Una tabla por prueba con una fila por permiso: total de la autoescuela. */
export function SchoolResultTables({ groups }: { groups: SchoolResultGroup[] }) {
  return (
    <div className="flex flex-col gap-4">
      {groups.map((group) => (
        <div key={group.examType} className="card table-card">
          <div className="table-responsive">
            <table className="guide-table">
              <caption className="text-left font-bold p-3">{group.label}: resultados totales por permiso</caption>
              <thead>
                <tr>
                  <th scope="col">Permiso</th>
                  <th scope="col">Exámenes</th>
                  <th scope="col" className="col-secondary">Aprobados</th>
                  <th scope="col" className="col-rate">
                    <ResponsiveHeading long="Porcentaje de aprobados" short="%" />
                  </th>
                  <th scope="col">
                    <ResponsiveHeading long="A la primera" short="1.ª" />
                  </th>
                </tr>
              </thead>
              <tbody>
                {group.rows.map((row) => (
                  <tr key={row.licence}>
                    <th scope="row">{row.licence}</th>
                    <td>{formatInteger(row.summary.exams)}</td>
                    <td className="col-secondary">{formatInteger(row.summary.passed)}</td>
                    <td className="col-rate">
                      <RateValue summary={row.summary} />
                    </td>
                    <td>{firstShareText(row.summary)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}

export interface PlaceComparisonTableProps {
  rows: PlaceComparisonRow[];
  caption: string;
  /** Cabecera de la primera columna: « Provincia » o « Centro de examen ». */
  placeHeading: string;
  /** Ámbito de las cifras de la autoescuela: « en la provincia » o « en este centro ». */
  scope: string;
  /** Texto de la media: « media de la provincia » o « media del centro ». */
  averageHeading: string;
}

function PlaceName({ row }: { row: PlaceComparisonRow }) {
  return row.href === '' ? <>{row.placeName}</> : <InternalLink href={row.href}>{row.placeName}</InternalLink>;
}

/** Práctico del B de la autoescuela en cada lugar frente a la media de ese lugar. */
export function PlaceComparisonTable({ rows, caption, placeHeading, scope, averageHeading }: PlaceComparisonTableProps) {
  return (
    <div className="card table-card">
      <div className="table-responsive">
        <table className="guide-table">
          <caption className="text-left text-sm text-muted p-3">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">{placeHeading}</th>
              <th scope="col">
                <ResponsiveHeading long={`Exámenes (práctico B) ${scope}`} short="Exámenes" />
              </th>
              <th scope="col" className="col-rate">
                <ResponsiveHeading long={`% aprobados ${scope}`} short="% aprob." />
              </th>
              <th scope="col">
                <ResponsiveHeading long={averageHeading} short="Media" />
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.placeName}>
                <th scope="row">
                  <PlaceName row={row} />
                </th>
                <td>{examsText(row.school)}</td>
                <td className="col-rate">
                  <RateValue summary={row.school} />
                </td>
                <td>
                  <RateValue summary={row.average} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
