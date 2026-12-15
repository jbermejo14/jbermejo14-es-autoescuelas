// Funciones puras de geocodificación de centros de examen con Nominatim (OpenStreetMap). La red
// (peticiones, espera entre ellas, ficheros) vive en scripts/geocode-centres.ts.
import { isInsideSpain } from './centreLocations';
import type { CentreLocation } from './centreLocations';
import { provinceLabel } from './labels';
import { slugify } from './slug';

/** Punto de búsqueda de Nominatim. */
export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';
/** Política de uso de Nominatim: identificar la aplicación y su sitio web. */
export const NOMINATIM_USER_AGENT = 'ododex-autoescuelas/1.0 (+https://ododex.com/es/autoescuelas)';

const COUNTRY_CODE = 'es';
const COUNTRY_NAME = 'España';
const RESPONSE_FORMAT = 'jsonv2';
const RESULT_LIMIT = '1';
const NAME_FORM_SEPARATOR = '/';
// state_district: Nominatim pone ahí la provincia en Galicia (« Ferrol » → « A Coruña »). city: Ceuta y Melilla
// no tienen provincia ni comunidad en la dirección, solo la ciudad, que coincide con la « provincia » de la DGT.
const ADDRESS_PROVINCE_FIELDS = ['province', 'state', 'state_district', 'county', 'city'] as const;
// En las comunidades uniprovinciales la dirección no trae provincia, solo la comunidad: « Comunidad de Madrid »,
// « Región de Murcia ». Se compara sin ese prefijo.
const REGION_PREFIX = /^(comunidad-de|region-de|comunidad-foral-de|principado-de)-/;

/** Campos de `address` (con `addressdetails=1`) que usa la comprobación de provincia. */
export type NominatimAddress = Readonly<Record<string, string | undefined>>;

/** Primer resultado de Nominatim ya convertido a números. */
export interface NominatimCandidate {
  lat: number;
  lon: number;
  osmName: string;
  address: NominatimAddress;
}

function baseParams(): URLSearchParams {
  return new URLSearchParams({
    format: RESPONSE_FORMAT,
    countrycodes: COUNTRY_CODE,
    limit: RESULT_LIMIT,
    addressdetails: '1',
  });
}

/**
 * Parámetros de la consulta estructurada (`city` + `county`) para `NOMINATIM_SEARCH_URL`. Devuelve solo
 * los parámetros; la URL base y la cabecera `User-Agent` las pone el script.
 */
export function buildStructuredQuery(municipality: string, province: string): URLSearchParams {
  const params = baseParams();
  params.set('city', municipality);
  params.set('county', province);
  return params;
}

/** Parámetros de la consulta libre « municipio, provincia, España », para cuando la estructurada no da resultado. */
export function buildFreeQuery(municipality: string, province: string): URLSearchParams {
  const params = baseParams();
  params.set('q', [municipality, province, COUNTRY_NAME].join(', '));
  return params;
}

/** Formas de un nombre bilingüe: « Alcoy/Alcoi » -> « Alcoy », « Alcoi ». Un nombre sin barra se devuelve tal cual. */
export function nameVariants(name: string): string[] {
  const forms = name
    .split(NAME_FORM_SEPARATOR)
    .map((form) => form.trim())
    .filter((form) => form !== '');
  return forms.length === 0 ? [name] : forms;
}

function normalizedForms(name: string): string[] {
  return nameVariants(name).map(slugify).flatMap((form) => [form, form.replace(REGION_PREFIX, '')]);
}

/**
 * `true` si alguno de los campos `province`, `state` o `county` de la dirección de Nominatim coincide con la
 * provincia del centro, sin acentos ni mayúsculas y con cualquiera de las formas « A/B »
 * (« Alicante/Alacant » = « Alacant / Alicante », « Coruña (A) » = « A Coruña », « Araba/Álava » = « Álava »).
 */
export function provinceMatches(address: NominatimAddress, province: string): boolean {
  const expected = new Set(normalizedForms(provinceLabel(province)));
  return ADDRESS_PROVINCE_FIELDS.some((field) => {
    const value = address[field];
    return value !== undefined && normalizedForms(provinceLabel(value)).some((form) => expected.has(form));
  });
}

function parseAddress(value: unknown): NominatimAddress {
  if (typeof value !== 'object' || value === null) return {};
  const entries = Object.entries(value).filter((entry): entry is [string, string] => typeof entry[1] === 'string');
  return Object.fromEntries(entries);
}

/** Primer resultado de una respuesta de Nominatim; `null` si la lista está vacía o el resultado no trae coordenadas válidas. */
export function parseNominatimResponse(response: unknown): NominatimCandidate | null {
  if (!Array.isArray(response) || response.length === 0) return null;
  const first: unknown = response[0];
  if (typeof first !== 'object' || first === null) return null;
  const { lat, lon, display_name: displayName, address } = first as Record<string, unknown>;
  const latitude = Number(lat);
  const longitude = Number(lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || typeof displayName !== 'string') return null;
  return { lat: latitude, lon: longitude, osmName: displayName, address: parseAddress(address) };
}

/** Acepta el resultado solo si está dentro de España y en la provincia del centro; si no, `null`. */
export function acceptCandidate(candidate: NominatimCandidate | null, province: string): CentreLocation | null {
  if (candidate === null) return null;
  if (!isInsideSpain(candidate.lat, candidate.lon) || !provinceMatches(candidate.address, province)) return null;
  return { lat: candidate.lat, lon: candidate.lon, osmName: candidate.osmName };
}
