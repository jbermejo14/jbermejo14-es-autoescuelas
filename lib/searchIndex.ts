// Índice ligero del buscador de la portada. Puro: la escritura del fichero la hace scripts/build-search-index.ts.
import type { School } from './schools';

export interface SearchIndexEntry {
  code: string;
  /** Nombre para mostrar (capitalizado, con la Ñ restaurada). */
  name: string;
  province: string;
  slug: string;
}

/**
 * Entradas del índice: solo autoescuelas con página. Las que no tienen provincia (todas sus filas son
 * `N.D.`) se omiten porque su página no tendría contexto.
 */
export function buildSearchIndex(schools: School[]): SearchIndexEntry[] {
  return schools.flatMap((school) =>
    school.hasPage && school.province !== null
      ? [{ code: school.code, name: school.displayName, province: school.province, slug: school.slug }]
      : [],
  );
}
