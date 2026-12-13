import type { Metadata } from 'next';
import React from 'react';
import { AdSlot } from '@/components/AdSlot';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { DataNotice } from '@/components/DataNotice';
import { FaqSection } from '@/components/FaqSection';
import { JsonLd } from '@/components/JsonLd';
import { ProvinceRankingsPreview } from '@/components/ProvinceRankingsPreview';
import { ProvinceRankingTableClient } from '@/components/ProvinceRankingTableClient';
import type { SerializedProvinceRankingRow } from '@/components/ProvinceRankingTableClient';
import { formatInteger, formatPercent, formatPeriod } from '@/lib/format';
import { faqJsonLd, toMetadata } from '@/lib/pageMetadata';
import { HOME_PATH, RANKINGS_PATH } from '@/lib/routes';
import { loadDataset } from '@/lib/schools';
import { rankingsSeo } from '@/lib/seo';
import { provinceRankings } from '@/lib/siteData';

const RANKINGS_FAQ = [
  {
    question: '¿Por qué varía tanto el porcentaje de aprobados entre provincias?',
    answer:
      'Influyen factores como la complejidad del tráfico urbano en grandes ciudades, las rutas habituales de examen, la saturación de los centros de examen y el número medio de clases prácticas antes de presentarse.',
  },
  {
    question: '¿Qué examen se usa para ordenar el ranking de provincias?',
    answer:
      'La clasificación principal ordena las provincias por su porcentaje de aprobados en la prueba práctica de circulación del permiso B. También puedes ordenar la tabla por aprobados en el teórico, por aprobados a la primera o por volumen total de exámenes.',
  },
  {
    question: '¿De dónde proceden los datos de este ranking?',
    answer:
      'Todas las cifras se calculan directamente a partir de los microdatos oficiales publicados por la Dirección General de Tráfico (DGT) durante los últimos 12 meses disponibles.',
  },
] as const;

export function generateMetadata(): Metadata {
  return toMetadata(rankingsSeo(loadDataset().period));
}

export default function RankingsPage() {
  const dataset = loadDataset();
  const rows = provinceRankings();
  const serializedRows: SerializedProvinceRankingRow[] = rows.map((row) => ({
    slug: row.slug,
    label: row.label,
    practicalRate: row.practicalRate,
    practicalRateFormatted: formatPercent(row.practicalRate),
    practicalExams: row.practicalExams,
    practicalExamsFormatted: formatInteger(row.practicalExams),
    practicalFirstShare: row.practicalFirstShare,
    practicalFirstFormatted: formatPercent(row.practicalFirstShare),
    theoryRate: row.theoryRate ?? 0,
    theoryRateFormatted: row.theoryRate !== null ? formatPercent(row.theoryRate) : '—',
    schoolsCount: row.schoolsCount,
  }));

  return (
    <main className="main-wrapper flex flex-col gap-8">
      <JsonLd data={faqJsonLd(RANKINGS_FAQ)} />
      <div>
        <Breadcrumbs
          items={[
            { name: 'Inicio', url: HOME_PATH },
            { name: 'Rankings por provincia', url: RANKINGS_PATH },
          ]}
        />
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">
          Mejores y peores provincias para aprobar el carnet
        </h1>
        <p className="text-muted max-w-3xl">
          Clasificación comparativa de todas las provincias españolas según el porcentaje de aprobados en el examen práctico y teórico del permiso B. Datos oficiales de la DGT ({formatPeriod(dataset.period)}).
        </p>
      </div>

      <ProvinceRankingsPreview rows={rows} limit={5} />

      <AdSlot />

      <section aria-labelledby="all-provinces-ranking-title">
        <h2 id="all-provinces-ranking-title" className="text-xl font-bold mb-3">
          Ranking completo por provincia ({rows.length})
        </h2>
        <ProvinceRankingTableClient rows={serializedRows} />
      </section>

      <DataNotice />
      <FaqSection heading="Preguntas frecuentes sobre el ranking" items={RANKINGS_FAQ} />
    </main>
  );
}
