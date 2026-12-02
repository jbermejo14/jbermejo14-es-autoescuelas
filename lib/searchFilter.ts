// Filtrado del índice del buscador. Puro y sin dependencias de servidor: lo usa el componente cliente.
import type { SearchIndexEntry } from './searchIndex';

/** Máximo de resultados que muestra el buscador. */
export const SEARCH_MAX_RESULTS = 20;
/** Longitud mínima de la consulta (sin espacios) para buscar. */
export const SEARCH_MIN_QUERY_LENGTH = 2;

const SEARCH_COMBINING_MARKS = /[̀-ͯ]/g;
const SEARCH_WHITESPACE_RUN = /\s+/g;
const SEARCH_WORD_SEPARATOR = ' ';

/** Minúsculas, sin acentos y con los espacios colapsados: « Estopiñán  » -> « estopinan ». */
export function normalizeSearchText(text: string): string {
  return text
    .normalize('NFD')
    .replace(SEARCH_COMBINING_MARKS, '')
    .toLowerCase()
    .replace(SEARCH_WHITESPACE_RUN, SEARCH_WORD_SEPARATOR)
    .trim();
}

function searchHaystack(entry: SearchIndexEntry): string {
  const name = normalizeSearchText(entry.name);
  const code = normalizeSearchText(entry.code);
  // El código aparece también sin espacios para que « z0252 » encuentre « Z 0252 ».
  return [name, code, code.replaceAll(SEARCH_WORD_SEPARATOR, '')].join(SEARCH_WORD_SEPARATOR);
}

/**
 * Autoescuelas cuyo nombre o código contiene todas las palabras de la consulta, sin distinguir
 * mayúsculas ni acentos. Primero las que empiezan por la consulta; luego, el orden del índice.
 */
export function filterSearchIndex(
  entries: readonly SearchIndexEntry[],
  query: string,
  limit: number = SEARCH_MAX_RESULTS,
): SearchIndexEntry[] {
  const normalized = normalizeSearchText(query);
  if (normalized.replaceAll(SEARCH_WORD_SEPARATOR, '').length < SEARCH_MIN_QUERY_LENGTH) return [];
  const words = normalized.split(SEARCH_WORD_SEPARATOR);
  const matches = entries.filter((entry) => {
    const haystack = searchHaystack(entry);
    return words.every((word) => haystack.includes(word));
  });
  const startsWith = (entry: SearchIndexEntry) => normalizeSearchText(entry.name).startsWith(normalized);
  const prefixed = matches.filter(startsWith);
  const others = matches.filter((entry) => !startsWith(entry));
  return [...prefixed, ...others].slice(0, limit);
}
