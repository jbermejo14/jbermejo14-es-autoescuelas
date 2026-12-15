// Geocodifica los centros de examen con Nominatim y escribe data/exam-centre-locations.json.
// Uso: npm run geocode-centres [-- --todo]
// Política de Nominatim: una petición por segundo como máximo, sin paralelismo y con User-Agent propio.
// Los centros que no se encuentran o no cuadran con su provincia no se escriben: se listan al final
// para añadirlos a config/centre-location-overrides.json (el script sale con código 1).
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { writeJsonAtomically } from '../lib/atomic-write';
import { CENTRE_LOCATIONS_PATH, isUnlocatedCentre, loadCentreLocations, parseCentreLocationEntries } from '../lib/centreLocations';
import type { CentreLocation, CentreLocationsFile } from '../lib/centreLocations';
import {
  NOMINATIM_SEARCH_URL,
  NOMINATIM_USER_AGENT,
  acceptCandidate,
  buildFreeQuery,
  buildStructuredQuery,
  nameVariants,
  parseNominatimResponse,
} from '../lib/geocodeCentres';
import { centreLabel, provinceLabel } from '../lib/labels';
import { examCentres } from '../lib/schools';
import type { ExamCentre } from '../lib/schools';

const OVERRIDES_PATH = resolve(import.meta.dirname, '..', 'config', 'centre-location-overrides.json');
const REDO_ALL_FLAG = '--todo';
const MIN_REQUEST_INTERVAL_MS = 1000;
const REQUEST_TIMEOUT_MS = 30_000;
const LOCATIONS_SOURCE = 'OpenStreetMap Nominatim';
const LOCATIONS_LICENSE = 'ODbL 1.0, © colaboradores de OpenStreetMap';

interface MissingCentre {
  slug: string;
  reason: string;
}

let lastRequestAt = 0;

function sleep(ms: number): Promise<void> {
  return new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

async function waitForTurn(): Promise<void> {
  const wait = lastRequestAt + MIN_REQUEST_INTERVAL_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequestAt = Date.now();
}

async function searchNominatim(params: URLSearchParams): Promise<unknown> {
  await waitForTurn();
  const response = await fetch(`${NOMINATIM_SEARCH_URL}?${params.toString()}`, {
    headers: { 'User-Agent': NOMINATIM_USER_AGENT },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`Nominatim respondió HTTP ${response.status}. Si es 429 o 403, espera un rato antes de repetir.`);
  }
  return response.json();
}

/** Primero la consulta estructurada con cada forma del nombre y después la libre; devuelve la primera que cuadra. */
async function geocodeCentre(centre: ExamCentre): Promise<CentreLocation | null> {
  const province = provinceLabel(centre.province);
  const variants = nameVariants(centreLabel(centre.name));
  const queries = [
    ...variants.map((variant) => buildStructuredQuery(variant, province)),
    ...variants.map((variant) => buildFreeQuery(variant, province)),
  ];
  for (const query of queries) {
    const location = acceptCandidate(parseNominatimResponse(await searchNominatim(query)), centre.province);
    if (location !== null) return location;
  }
  return null;
}

function readOverrides(): Map<string, CentreLocation> {
  return parseCentreLocationEntries(JSON.parse(readFileSync(OVERRIDES_PATH, 'utf8')), 'config/centre-location-overrides.json');
}

function readExisting(redoAll: boolean): ReadonlyMap<string, CentreLocation> {
  return redoAll || !existsSync(CENTRE_LOCATIONS_PATH) ? new Map() : loadCentreLocations();
}

async function resolveCentre(
  centre: ExamCentre,
  overrides: ReadonlyMap<string, CentreLocation>,
  existing: ReadonlyMap<string, CentreLocation>,
): Promise<CentreLocation | MissingCentre> {
  const known = overrides.get(centre.slug) ?? existing.get(centre.slug);
  if (known !== undefined) return known;
  try {
    const found = await geocodeCentre(centre);
    return found ?? { slug: centre.slug, reason: 'sin resultado en España que coincida con su provincia' };
  } catch (error) {
    return { slug: centre.slug, reason: (error as Error).message };
  }
}

function isMissing(result: CentreLocation | MissingCentre): result is MissingCentre {
  return 'slug' in result;
}

function buildFile(locations: Map<string, CentreLocation>): CentreLocationsFile {
  const sorted = [...locations.entries()].sort(([a], [b]) => a.localeCompare(b));
  return {
    source: LOCATIONS_SOURCE,
    license: LOCATIONS_LICENSE,
    generatedAt: new Date().toISOString(),
    locations: Object.fromEntries(sorted),
  };
}

function reportMissing(missing: MissingCentre[]): void {
  console.error(`Faltan ${missing.length} centros. Añádelos a config/centre-location-overrides.json y repite:`);
  for (const { slug, reason } of missing) console.error(`  ${slug}: ${reason}`);
}

async function main(): Promise<void> {
  const overrides = readOverrides();
  const existing = readExisting(process.argv.includes(REDO_ALL_FLAG));
  const locations = new Map<string, CentreLocation>();
  const missing: MissingCentre[] = [];
  // Los centros « sin especificar » solo se copian si tienen ubicación manual en overrides.
  const centres = examCentres().filter((centre) => !isUnlocatedCentre(centre.name) || overrides.has(centre.slug));
  for (const centre of centres) {
    const result = await resolveCentre(centre, overrides, existing);
    if (isMissing(result)) missing.push(result);
    else locations.set(centre.slug, result);
  }
  writeJsonAtomically(CENTRE_LOCATIONS_PATH, buildFile(locations));
  console.log(`Escritas ${locations.size} ubicaciones de ${centres.length} centros en ${CENTRE_LOCATIONS_PATH}`);
  if (missing.length > 0) {
    reportMissing(missing);
    process.exitCode = 1;
  }
}

await main();
