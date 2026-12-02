'use client';

import React, { useRef, useState } from 'react';
import { InternalLink } from '@/components/InternalLink';
import { provinceLabel } from '@/lib/labels';
import { filterSearchIndex, SEARCH_MAX_RESULTS, SEARCH_MIN_QUERY_LENGTH } from '@/lib/searchFilter';
import type { SearchIndexEntry } from '@/lib/searchIndex';
import { schoolPath } from '@/lib/routes';
import { BASE_PATH } from '@/lib/site';

/** Dirección del índice del buscador: es un fichero de esta misma web. */
export const SEARCH_INDEX_URL = `${BASE_PATH}/search-index.json`;
const SEARCH_INPUT_ID = 'school-search';
const SEARCH_RESULTS_ID = 'school-search-results';

export type SearchStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Descarga el índice del buscador. Lanza Error si la respuesta no es correcta. */
export async function homeSearchFetchIndex(): Promise<SearchIndexEntry[]> {
  const response = await fetch(SEARCH_INDEX_URL);
  if (!response.ok) throw new Error(`No se pudo cargar el índice del buscador (HTTP ${response.status}).`);
  return (await response.json()) as SearchIndexEntry[];
}

/** Mensaje de estado del buscador para lectores de pantalla y para quien mira la pantalla. */
export function homeSearchMessage(status: SearchStatus, query: string, count: number): string {
  if (status === 'idle') return 'La búsqueda se hace en tu navegador: no se envía nada.';
  if (status === 'loading') return 'Cargando el listado de autoescuelas…';
  if (status === 'error') return 'No se pudo cargar el buscador. Recarga la página o elige tu provincia más abajo.';
  if (query.trim().length < SEARCH_MIN_QUERY_LENGTH) return `Escribe al menos ${SEARCH_MIN_QUERY_LENGTH} letras.`;
  if (count === 0) return 'Ninguna autoescuela con página coincide con tu búsqueda.';
  return count === SEARCH_MAX_RESULTS ? `Mostrando las ${SEARCH_MAX_RESULTS} primeras coincidencias.` : `${count} ${count === 1 ? 'coincidencia' : 'coincidencias'}.`;
}

/**
 * Buscador de autoescuelas por nombre o código. Descarga el índice ligero de esta misma web la primera
 * vez que se enfoca o se escribe, y filtra en el navegador: no se envía nada a ningún servidor.
 */
export function HomeSearch() {
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<SearchIndexEntry[]>([]);
  const [status, setStatus] = useState<SearchStatus>('idle');
  const requested = useRef(false);

  function loadIndex(): void {
    if (requested.current) return;
    requested.current = true;
    setStatus('loading');
    homeSearchFetchIndex()
      .then((loaded) => {
        setEntries(loaded);
        setStatus('ready');
      })
      .catch((error: unknown) => {
        console.error('Error al cargar el índice del buscador', error);
        setStatus('error');
      });
  }

  const results = status === 'ready' ? filterSearchIndex(entries, query) : [];

  return (
    <section aria-labelledby="school-search-title" className="card">
      <h2 id="school-search-title" className="card-title mb-3">
        Busca tu autoescuela
      </h2>
      <label htmlFor={SEARCH_INPUT_ID} className="form-label">
        Nombre o código de la autoescuela
      </label>
      <input
        id={SEARCH_INPUT_ID}
        className="form-control"
        type="search"
        autoComplete="off"
        value={query}
        placeholder="Por ejemplo: Manlia o Z 0252"
        aria-controls={SEARCH_RESULTS_ID}
        onFocus={loadIndex}
        onChange={(event) => {
          loadIndex();
          setQuery(event.target.value);
        }}
      />
      <p className="text-sm text-muted mt-2" role="status" aria-live="polite">
        {homeSearchMessage(status, query, results.length)}
      </p>
      <ul id={SEARCH_RESULTS_ID} className="province-list">
        {results.map((entry) => (
          <li key={entry.slug}>
            <InternalLink href={schoolPath(entry.slug)}>
              {entry.name} <span className="text-muted">({entry.code}, {provinceLabel(entry.province)})</span>
            </InternalLink>
          </li>
        ))}
      </ul>
    </section>
  );
}
