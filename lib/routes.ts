// Rutas de la web (sin BASE_PATH) y su construcción.
export const HOME_PATH = '/';
export const RANKINGS_PATH = '/rankings';

export function provincePath(slug: string): string {
  return `/provincia/${slug}`;
}

export function examCentrePath(slug: string): string {
  return `/centro-examen/${slug}`;
}

export function schoolPath(slug: string): string {
  return `/autoescuela/${slug}`;
}

export const MAP_PATH = '/mapa';
/** Datos del mapa (JSON estático generado en la exportación). */
export const MAP_DATA_PATH = '/mapa/datos.json';

/** Mapa encajado en los centros de una provincia. */
export function mapProvincePath(provinceSlug: string): string {
  return `${MAP_PATH}?provincia=${encodeURIComponent(provinceSlug)}`;
}

/** Mapa con un centro de examen seleccionado. */
export function mapCentrePath(centreSlug: string): string {
  return `${MAP_PATH}?centro=${encodeURIComponent(centreSlug)}`;
}
