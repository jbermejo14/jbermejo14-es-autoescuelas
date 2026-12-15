import { loadMapData } from '@/lib/pages';

// Con `output: 'export'` el handler debe ser estático: se escribe como out/mapa/datos.json.
export const dynamic = 'force-static';

/** Datos del mapa: siempre salen del mismo dataset que las páginas. */
export function GET(): Response {
  return Response.json(loadMapData());
}
