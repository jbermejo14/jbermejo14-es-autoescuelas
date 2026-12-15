import type { Metadata } from 'next';
import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { notFound } from 'next/navigation';
import { AdSlot } from '@/components/AdSlot';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DataNotice } from '@/components/DataNotice';
import { FreeTurnSection } from '@/components/FreeTurnSection';
import { HeadlineCards } from '@/components/HeadlineCards';
import { NetworkLinks, provinceNetworkKey } from '@/components/NetworkLinks';
import { RankingTable } from '@/components/RankingTable';
import { centreLabel, provinceLabel } from '@/lib/labels';
import { toMetadata } from '@/lib/pageMetadata';
import { mergeResults } from '@/lib/results';
import { examCentrePath, HOME_PATH, mapProvincePath, provincePath } from '@/lib/routes';
import { HEADLINE, loadDataset, MIN_EXAMS_FOR_RATE, provinces, rankSchools } from '@/lib/schools';
import { provinceSeo } from '@/lib/seo';
import { centresOfProvince, provinceBySlug } from '@/lib/siteData';
import { SCOPE_PROVINCE, unrankedNotice } from '@/lib/texts';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return provinces().map((province) => ({ slug: province.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const province = provinceBySlug((await params).slug);
  return province === undefined ? {} : toMetadata(provinceSeo(province, loadDataset().period));
}

export default async function ProvincePage({ params }: Props) {
  const province = provinceBySlug((await params).slug);
  if (province === undefined) notFound();
  const name = provinceLabel(province.name);
  const ranking = rankSchools(province.schools, HEADLINE);
  // Los turnos libres de otras provincias también examinan aquí: se suman todos.
  const freeTurnResults = mergeResults(province.schools.filter((school) => school.freeTurn).map((school) => school.results));
  const notRanked = province.schools.filter((school) => !school.freeTurn).length - ranking.length;
  const centres = centresOfProvince(province.name);

  return (
    <main className="main-wrapper flex flex-col gap-8">
      <div>
        <Breadcrumbs
          items={[
            { name: 'Inicio', url: HOME_PATH },
            { name: name, url: provincePath(province.slug) },
          ]}
        />
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">
          Aprobados en las autoescuelas de {name}
        </h1>
        <p className="text-muted max-w-3xl">
          Porcentaje de aprobados de todas las autoescuelas que examinan en {name}, y clasificación de cada autoescuela por su resultado en el práctico del permiso B.
        </p>
      </div>
      <HeadlineCards
        results={province.results}
        scope={`media ${SCOPE_PROVINCE}`}
        headingId="province-average-title"
        heading={`Media de ${name}`}
      />
      <AdSlot />
      <section aria-labelledby="ranking-title">
        <h2 id="ranking-title" className="text-xl font-bold mb-3">
          Autoescuelas de {name} por porcentaje de aprobados en el práctico del B
        </h2>
        <RankingTable
          rows={ranking}
          scope={SCOPE_PROVINCE}
          caption={`Práctico del B: resultado de cada autoescuela ${SCOPE_PROVINCE} de ${name}, de mayor a menor porcentaje. Solo autoescuelas con al menos ${MIN_EXAMS_FOR_RATE} exámenes.`}
        />
        {notRanked > 0 && <p className="text-sm text-muted mt-3">{unrankedNotice(notRanked, `en ${name}`)}</p>}
      </section>
      <FreeTurnSection results={freeTurnResults} name={name} />
      <section aria-labelledby="centres-title">
        <h2 id="centres-title" className="text-xl font-bold mb-3">
          Centros de examen de {name}
        </h2>
        <nav aria-label={`Centros de examen de ${name}`} className="card">
          <ul className="province-list">
            {centres.map((centre) => (
              <li key={centre.slug}>
                <InternalLink href={examCentrePath(centre.slug)}>{centreLabel(centre.name)}</InternalLink>
              </li>
            ))}
          </ul>
        </nav>
        <p className="mt-3">
          <InternalLink href={mapProvincePath(province.slug)}>Ver los centros de {name} en el mapa</InternalLink>
        </p>
      </section>
      <DataNotice />
      <NetworkLinks pageKey={provinceNetworkKey(province.slug)} />
    </main>
  );
}
