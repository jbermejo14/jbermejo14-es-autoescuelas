import type { Metadata } from 'next';
import React from 'react';
import { notFound } from 'next/navigation';
import { AdSlot } from '@/components/AdSlot';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DataNotice } from '@/components/DataNotice';
import { HeadlineCards } from '@/components/HeadlineCards';
import { NetworkLinks, provinceNetworkKey } from '@/components/NetworkLinks';
import { PlaceComparisonTable, SchoolResultTables } from '@/components/SchoolTables';
import { provinceLabel, schoolHeading } from '@/lib/labels';
import { toMetadata } from '@/lib/pageMetadata';
import { HOME_PATH, provincePath, schoolPath } from '@/lib/routes';
import { loadDataset, provinceSlug, schoolsWithPage } from '@/lib/schools';
import type { School } from '@/lib/schools';
import { centreComparisons, provinceComparisons, schoolResultGroups, schoolSectionsText } from '@/lib/schoolView';
import { schoolSeo } from '@/lib/seo';
import { schoolBySlug } from '@/lib/siteData';
import { SCOPE_CENTRE, SCOPE_PROVINCE, SCOPE_TOTAL } from '@/lib/texts';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return schoolsWithPage().map((school) => ({ slug: school.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const school = schoolBySlug((await params).slug);
  return school === undefined ? {} : toMetadata(schoolSeo(school, loadDataset().period), { noindex: true });
}

function schoolBreadcrumbs(school: School) {
  const own = { name: schoolHeading(school.displayName), url: schoolPath(school.slug) };
  if (school.province === null) return [{ name: 'Inicio', url: HOME_PATH }, own];
  return [
    { name: 'Inicio', url: HOME_PATH },
    { name: provinceLabel(school.province), url: provincePath(provinceSlug(school.province)) },
    own,
  ];
}

function SchoolIntro({ school }: { school: School }) {
  const where = school.province === null ? '' : ` Examina sobre todo en ${provinceLabel(school.province)}.`;
  const sections = schoolSectionsText(school.sections);
  return (
    <p className="text-muted max-w-3xl">
      Código de autoescuela {school.code}.{where}
      {sections === '' ? '' : ` ${sections}`}
    </p>
  );
}

export default async function SchoolPage({ params }: Props) {
  const school = schoolBySlug((await params).slug);
  if (school === undefined) notFound();
  const provinceRows = provinceComparisons(school);
  const centreRows = centreComparisons(school);

  return (
    <main className="main-wrapper flex flex-col gap-8">
      <div>
        <Breadcrumbs items={schoolBreadcrumbs(school)} />
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">
          {schoolHeading(school.displayName)}
        </h1>
        <SchoolIntro school={school} />
      </div>
      <HeadlineCards
        results={school.results}
        scope={SCOPE_TOTAL}
        headingId="school-headline-title"
        heading="Resultados del permiso B (total de la autoescuela)"
      />
      <AdSlot />
      <section aria-labelledby="school-results-title" className="flex flex-col gap-4">
        <h2 id="school-results-title" className="text-xl font-bold">
          Resultados por prueba y permiso ({SCOPE_TOTAL})
        </h2>
        <SchoolResultTables groups={schoolResultGroups(school.results)} />
      </section>
      {provinceRows.length > 0 && (
        <section aria-labelledby="school-provinces-title" className="flex flex-col gap-3">
          <h2 id="school-provinces-title" className="text-xl font-bold">
            Comparación con la media de {provinceRows.length === 1 ? 'la provincia' : 'cada provincia'}
          </h2>
          <p className="text-sm text-muted">
            Las cifras de la autoescuela cuentan solo los exámenes hechos {SCOPE_PROVINCE}; por eso pueden diferir de su total (la DGT no indica la provincia de algunos exámenes).
          </p>
          <PlaceComparisonTable
            rows={provinceRows}
            caption={`Práctico del B de la autoescuela ${SCOPE_PROVINCE} frente a la media de ${provinceRows.length === 1 ? 'la provincia' : 'cada provincia'}.`}
            placeHeading={provinceRows.length === 1 ? 'Provincia' : 'Provincias'}
            scope={SCOPE_PROVINCE}
            averageHeading={provinceRows.length === 1 ? 'Media de la provincia' : 'Media de cada provincia'}
          />
        </section>
      )}
      {centreRows.length > 0 && (
        <section aria-labelledby="school-centres-title" className="flex flex-col gap-3">
          <h2 id="school-centres-title" className="text-xl font-bold">
            {centreRows.length === 1 ? 'Centro de examen donde examina' : 'Centros de examen donde examina'}
          </h2>
          <PlaceComparisonTable
            rows={centreRows}
            caption={`Práctico del B de la autoescuela ${SCOPE_CENTRE} frente a la media de ${centreRows.length === 1 ? 'su centro' : 'cada centro, de más a menos exámenes'}.`}
            placeHeading={centreRows.length === 1 ? 'Centro de examen' : 'Centros de examen'}
            scope={SCOPE_CENTRE}
            averageHeading={centreRows.length === 1 ? 'Media del centro' : 'Media de cada centro'}
          />
        </section>
      )}
      <DataNotice />
      {school.province !== null && <NetworkLinks pageKey={provinceNetworkKey(provinceSlug(school.province))} />}
    </main>
  );
}
