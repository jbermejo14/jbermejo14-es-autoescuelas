// Lista de todas las páginas de la web con su SEO: la usan el mapa del sitio y las pruebas.
import { loadDataset, examCentres, provinces, schoolsWithPage } from './schools';
import { LEGAL_METAS } from './legalPages';
import type { PageMeta } from './pageMetadata';
import { examCentreSeo, homeSeo, provinceSeo, rankingsSeo, schoolSeo } from './seo';

export type PageKind = 'home' | 'rankings' | 'province' | 'centre' | 'school' | 'legal';

export interface SitePage {
  kind: PageKind;
  meta: PageMeta;
}

/** Todas las páginas: portada, rankings, provincias, centros, autoescuelas con página y legales. */
export function listSitePages(): SitePage[] {
  const { period } = loadDataset();
  return [
    { kind: 'home', meta: homeSeo(period) },
    { kind: 'rankings', meta: rankingsSeo(period) },
    ...provinces().map((province): SitePage => ({ kind: 'province', meta: provinceSeo(province, period) })),
    ...examCentres().map((centre): SitePage => ({ kind: 'centre', meta: examCentreSeo(centre, period) })),
    ...schoolsWithPage().map((school): SitePage => ({ kind: 'school', meta: schoolSeo(school, period) })),
    ...Object.values(LEGAL_METAS).map((meta): SitePage => ({ kind: 'legal', meta })),
  ];
}
