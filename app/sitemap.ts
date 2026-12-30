import type { MetadataRoute } from 'next';
import { listSitePages } from '@/lib/pages';
import { loadDataset } from '@/lib/schools';
import { absoluteUrl } from '@/lib/site';

// Con `output: 'export'` el sitemap debe declararse estático para generarse en el build.
export const dynamic = 'force-static';

/** Todas las páginas de datos indexables con la fecha del dataset; las legales y fichas de autoescuela no se incluyen. */
export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(loadDataset().generatedAt);
  return listSitePages()
    .filter((page) => page.kind !== 'legal' && page.kind !== 'school')
    .map((page) => ({ url: absoluteUrl(page.meta.path), lastModified }));
}
