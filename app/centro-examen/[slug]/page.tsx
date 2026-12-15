import type { Metadata } from 'next';
import React from 'react';
import { notFound } from 'next/navigation';
import { AdSlot } from '@/components/AdSlot';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DataNotice } from '@/components/DataNotice';
import { InternalLink } from '@/components/InternalLink';
import { HeadlineCards } from '@/components/HeadlineCards';
import { RankingTable } from '@/components/RankingTable';
import { loadCentreLocations } from '@/lib/centreLocations';
import { centreWithProvince, provinceLabel } from '@/lib/labels';
import { toMetadata } from '@/lib/pageMetadata';
import { examCentrePath, HOME_PATH, mapCentrePath, provincePath } from '@/lib/routes';
import {
  examCentres,
  HEADLINE,
  loadDataset,
  MIN_EXAMS_FOR_RATE,
  provinceSlug,
  rankSchools,
} from '@/lib/schools';
import { examCentreSeo } from '@/lib/seo';
import { examCentreBySlug } from '@/lib/siteData';
import { SCOPE_CENTRE, unrankedNotice } from '@/lib/texts';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return examCentres().map((centre) => ({ slug: centre.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const centre = examCentreBySlug((await params).slug);
  return centre === undefined ? {} : toMetadata(examCentreSeo(centre, loadDataset().period));
}

export default async function ExamCentrePage({ params }: Props) {
  const centre = examCentreBySlug((await params).slug);
  if (centre === undefined) notFound();
  const place = centreWithProvince(centre.name, centre.province);
  const ranking = rankSchools(centre.schools, HEADLINE);
  const notRanked = centre.schools.filter((school) => !school.freeTurn).length - ranking.length;

  return (
    <main className="main-wrapper flex flex-col gap-8">
      <div>
        <Breadcrumbs
          items={[
            { name: 'Inicio', url: HOME_PATH },
            { name: provinceLabel(centre.province), url: provincePath(provinceSlug(centre.province)) },
            { name: place, url: examCentrePath(centre.slug) },
          ]}
        />
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">
          Aprobados en el centro de examen de {place}
        </h1>
        <p className="text-muted max-w-3xl">
          Porcentaje de aprobados en los exámenes realizados en este centro y clasificación de las autoescuelas que examinan allí por su resultado en el práctico del permiso B.
        </p>
        {loadCentreLocations().has(centre.slug) && (
          <p className="mt-3">
            <InternalLink href={mapCentrePath(centre.slug)}>Ver en el mapa</InternalLink>
          </p>
        )}
      </div>
      <HeadlineCards
        results={centre.results}
        scope={`media ${SCOPE_CENTRE}`}
        headingId="centre-average-title"
        heading="Media del centro"
      />
      <AdSlot />
      <section aria-labelledby="ranking-title">
        <h2 id="ranking-title" className="text-xl font-bold mb-3">
          Autoescuelas por porcentaje de aprobados en el práctico del B
        </h2>
        <RankingTable
          rows={ranking}
          scope={SCOPE_CENTRE}
          caption={`Práctico del B: resultado de cada autoescuela ${SCOPE_CENTRE}, de mayor a menor porcentaje. Solo autoescuelas con al menos ${MIN_EXAMS_FOR_RATE} exámenes.`}
        />
        {notRanked > 0 && <p className="text-sm text-muted mt-3">{unrankedNotice(notRanked, 'en este centro')}</p>}
      </section>
      <DataNotice />
    </main>
  );
}
