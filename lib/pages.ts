// Lista de todas las páginas de la web con su SEO: la usan el mapa del sitio y las pruebas.
import { loadCentreLocations } from './centreLocations';
import { buildMapData } from './mapData';
import type { MapData } from './mapData';
import { buildSchoolsModel, loadDataset, examCentres, provinces, schoolsWithPage } from './schools';
import { LEGAL_METAS } from './legalPages';
import type { PageMeta } from './pageMetadata';
import { examCentreSeo, homeSeo, mapSeo, provinceSeo, rankingsSeo, schoolSeo } from './seo';

export type PageKind = 'home' | 'rankings' | 'map' | 'province' | 'centre' | 'school' | 'legal';

export interface SitePage {
  kind: PageKind;
  meta: PageMeta;
}

/** Todas las páginas: portada, rankings, mapa, provincias, centros, autoescuelas con página y legales. */
export function listSitePages(): SitePage[] {
  const { period } = loadDataset();
  return [
    { kind: 'home', meta: homeSeo(period) },
    { kind: 'rankings', meta: rankingsSeo(period) },
    { kind: 'map', meta: mapSeo(period) },
    ...provinces().map((province): SitePage => ({ kind: 'province', meta: provinceSeo(province, period) })),
    ...examCentres().map((centre): SitePage => ({ kind: 'centre', meta: examCentreSeo(centre, period) })),
    ...schoolsWithPage().map((school): SitePage => ({ kind: 'school', meta: schoolSeo(school, period) })),
    ...Object.values(LEGAL_METAS).map((meta): SitePage => ({ kind: 'legal', meta })),
  ];
}

let cachedMapData: MapData | null = null;

/** Datos del mapa (una vez por proceso): los usan la página /mapa y el JSON que descarga el cliente. */
export function loadMapData(): MapData {
  if (cachedMapData === null) {
    const dataset = loadDataset();
    cachedMapData = buildMapData(buildSchoolsModel(dataset), dataset, loadCentreLocations());
  }
  return cachedMapData;
}
