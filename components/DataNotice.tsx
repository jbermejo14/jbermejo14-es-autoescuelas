import React from 'react';
import { formatPeriod } from '@/lib/format';
import { loadDataset } from '@/lib/schools';
import {
  DEFINITION_FIRST_ATTEMPT,
  DEFINITION_PASS_RATE,
  DATA_NOTICE_ID,
  DGT_LISTING_URL,
  FEW_EXAMS_NOTICE,
  LIMITS_NOTICE,
  SOURCE_NAME,
} from '@/lib/texts';

const DATA_NOTICE_HEADING_ID = 'data-notice-title';

/** Periodo, definiciones, fuente y límites de los datos. Debe aparecer en todas las páginas con cifras. */
export function DataNotice() {
  const period = formatPeriod(loadDataset().period);
  return (
    <section id={DATA_NOTICE_ID} aria-labelledby={DATA_NOTICE_HEADING_ID} className="card">
      <h2 id={DATA_NOTICE_HEADING_ID} className="text-xl font-bold mb-3">
        Cómo leer estos datos
      </h2>
      <ul className="data-sources-list text-sm">
        <li>
          <strong>Periodo:</strong> últimos 12 meses publicados ({period}).
        </li>
        <li>
          <strong>Definiciones:</strong> {DEFINITION_PASS_RATE} {DEFINITION_FIRST_ATTEMPT} {FEW_EXAMS_NOTICE}
        </li>
        <li>
          <strong>Fuente:</strong>{' '}
          <a href={DGT_LISTING_URL} target="_blank" rel="noopener noreferrer">
            {SOURCE_NAME}
          </a>
          .
        </li>
        <li>
          <strong>Límites:</strong> {LIMITS_NOTICE}
        </li>
      </ul>
    </section>
  );
}
