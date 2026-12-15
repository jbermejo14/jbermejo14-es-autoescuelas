// Ubicaciones de los centros de examen (municipio del centro) para el mapa, a partir de
// data/exam-centre-locations.json. Solo debe importarse desde código de servidor (páginas y scripts):
// lee el fichero con fs y no puede llegar al bundle del cliente.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** Ruta del fichero versionado con las ubicaciones, relativa a la raíz del proyecto (`process.cwd()`). */
export const CENTRE_LOCATIONS_PATH = join(process.cwd(), 'data', 'exam-centre-locations.json');

/** Caja de España con Canarias, Ceuta y Melilla. */
const SPAIN_MIN_LAT = 27;
const SPAIN_MAX_LAT = 44;
const SPAIN_MIN_LON = -18.5;
const SPAIN_MAX_LON = 4.6;

// La fuente escribe « Albacete ( municipio sin especificar) » (con espacio tras el paréntesis).
const UNSPECIFIED_MUNICIPALITY = /\(\s*municipio sin especificar\s*\)/i;
const REGENERATE_HINT = 'Regenéralo con « npm run geocode-centres ».';

export interface CentreLocation {
  lat: number;
  lon: number;
  osmName: string;
}

/** Contenido de data/exam-centre-locations.json. */
export interface CentreLocationsFile {
  source: string;
  license: string;
  generatedAt: string;
  locations: Record<string, CentreLocation>;
}

/** `true` si el centro no tiene municipio (« ( municipio sin especificar) »): no va al mapa. */
export function isUnlocatedCentre(centreName: string): boolean {
  return UNSPECIFIED_MUNICIPALITY.test(centreName);
}

/** Caja de España con Canarias, Ceuta y Melilla: lat 27–44, lon −18,5–4,6. */
export function isInsideSpain(lat: number, lon: number): boolean {
  return lat >= SPAIN_MIN_LAT && lat <= SPAIN_MAX_LAT && lon >= SPAIN_MIN_LON && lon <= SPAIN_MAX_LON;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseLocation(slug: string, value: unknown, origin: string): CentreLocation {
  if (!isRecord(value) || typeof value.lat !== 'number' || typeof value.lon !== 'number' || typeof value.osmName !== 'string') {
    throw new Error(`${origin}: la ubicación de « ${slug} » debe ser { lat: número, lon: número, osmName: texto }.`);
  }
  if (!isInsideSpain(value.lat, value.lon)) {
    throw new Error(`${origin}: la ubicación de « ${slug} » (${value.lat}, ${value.lon}) cae fuera de España.`);
  }
  return { lat: value.lat, lon: value.lon, osmName: value.osmName };
}

/**
 * Valida un objeto `{ <slug>: { lat, lon, osmName } }` (el campo `locations` del fichero o el de
 * overrides) y lo devuelve como mapa. `origin` es el nombre del fichero, para los mensajes de error.
 */
export function parseCentreLocationEntries(entries: unknown, origin: string): Map<string, CentreLocation> {
  if (!isRecord(entries)) {
    throw new Error(`${origin}: se esperaba un objeto con una ubicación por slug de centro.`);
  }
  return new Map(Object.entries(entries).map(([slug, value]) => [slug, parseLocation(slug, value, origin)]));
}

/** Valida el contenido de data/exam-centre-locations.json y devuelve las ubicaciones por slug de centro. */
export function parseCentreLocations(content: unknown): Map<string, CentreLocation> {
  if (!isRecord(content) || !('locations' in content)) {
    throw new Error(`data/exam-centre-locations.json está mal formado: falta el campo « locations ». ${REGENERATE_HINT}`);
  }
  return parseCentreLocationEntries(content.locations, 'data/exam-centre-locations.json');
}

let cachedLocations: ReadonlyMap<string, CentreLocation> | null = null;

/**
 * Lee data/exam-centre-locations.json desde `process.cwd()` (una vez por proceso: lo llaman las
 * páginas de centro y los datos del mapa). Error claro si falta o está mal formado.
 */
export function loadCentreLocations(): ReadonlyMap<string, CentreLocation> {
  if (cachedLocations === null) cachedLocations = readCentreLocations();
  return cachedLocations;
}

function readCentreLocations(): ReadonlyMap<string, CentreLocation> {
  let text: string;
  try {
    text = readFileSync(CENTRE_LOCATIONS_PATH, 'utf8');
  } catch (error) {
    throw new Error(`No se puede leer ${CENTRE_LOCATIONS_PATH}: ${(error as Error).message}. ${REGENERATE_HINT}`, { cause: error });
  }
  try {
    return parseCentreLocations(JSON.parse(text));
  } catch (error) {
    if (error instanceof SyntaxError) {
      throw new Error(`${CENTRE_LOCATIONS_PATH} no es JSON válido: ${error.message}. ${REGENERATE_HINT}`, { cause: error });
    }
    throw error;
  }
}
