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
