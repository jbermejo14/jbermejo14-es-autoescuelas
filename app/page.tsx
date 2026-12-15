import type { Metadata } from 'next';
import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { AdSlot } from '@/components/AdSlot';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DataNotice } from '@/components/DataNotice';
import { FaqSection } from '@/components/FaqSection';
import { HeadlineCards } from '@/components/HeadlineCards';
import { HomeSearch } from '@/components/HomeSearch';
import { JsonLd } from '@/components/JsonLd';
import { ProvinceRankingsPreview } from '@/components/ProvinceRankingsPreview';
import { formatPeriod } from '@/lib/format';
import { HOME_FAQ } from '@/lib/homeContent';
import { provinceLabel } from '@/lib/labels';
import { faqJsonLd, toMetadata } from '@/lib/pageMetadata';
import { HOME_PATH, MAP_PATH, provincePath } from '@/lib/routes';
import { loadDataset } from '@/lib/schools';
import { homeSeo } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { provinceRankings, provincesByLabel } from '@/lib/siteData';
import { SCOPE_TOTAL } from '@/lib/texts';

export function generateMetadata(): Metadata {
  return toMetadata(homeSeo(loadDataset().period));
}

export default function HomePage() {
  const dataset = loadDataset();
  const webAppJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Aprobados por autoescuela: datos oficiales de la DGT',
    url: absoluteUrl(HOME_PATH),
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'All',
    inLanguage: 'es',
  };
  return (
    <main className="main-wrapper flex flex-col gap-8">
      <JsonLd data={webAppJsonLd} />
      <JsonLd data={faqJsonLd(HOME_FAQ)} />
      <div>
        <Breadcrumbs items={[{ name: 'Inicio', url: HOME_PATH }]} />
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">
          Aprobados por autoescuela: datos oficiales de la DGT
        </h1>
        <p className="text-muted max-w-3xl">
          Porcentaje de aprobados de cada autoescuela en los exámenes de la DGT, por provincia y centro de examen, calculado a partir de los microdatos oficiales. Son datos, no valoraciones: lee antes cómo interpretarlos.
        </p>
        <p className="text-xs text-muted mt-2">
          Periodo oficial DGT analizado: {formatPeriod(dataset.period)}.
        </p>
      </div>
      <HomeSearch />
      <HeadlineCards
        results={dataset.national}
        scope={`${SCOPE_TOTAL} nacional`}
        headingId="national-title"
        heading="Media nacional"
      />
      <ProvinceRankingsPreview rows={provinceRankings()} limit={5} showAllLink />
      <AdSlot />
      <section aria-labelledby="map-teaser-title" className="card">
        <h2 id="map-teaser-title" className="card-title mb-2">
          Mapa: ¿dónde se aprueba más?
        </h2>
        <p className="text-muted mb-3">
          Todos los centros de examen de la DGT en un mapa, coloreados por su porcentaje de aprobados.
        </p>
        <InternalLink href={MAP_PATH} className="btn btn-secondary">
          Ver el mapa de aprobados
        </InternalLink>
      </section>
      <section aria-labelledby="provinces-title">
        <h2 id="provinces-title" className="text-xl font-bold mb-3">
          Autoescuelas por provincia
        </h2>
        <nav aria-label="Provincias" className="card">
          <ul className="province-list">
            {provincesByLabel().map((province) => (
              <li key={province.slug}>
                <InternalLink href={provincePath(province.slug)}>{provinceLabel(province.name)}</InternalLink>
              </li>
            ))}
          </ul>
        </nav>
      </section>
      <DataNotice />
      <FaqSection heading="Preguntas frecuentes" items={HOME_FAQ} />
    </main>
  );
}
