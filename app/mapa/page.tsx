import type { Metadata } from 'next';
import React from 'react';
import { AdSlot } from '@/components/AdSlot';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { CentreRanking } from '@/components/CentreRanking';
import { DataNotice } from '@/components/DataNotice';
import { ExamMap } from '@/components/ExamMap';
import { formatPeriod } from '@/lib/format';
import { loadMapData } from '@/lib/pages';
import { rankingRows } from '@/lib/mapView';
import { toMetadata } from '@/lib/pageMetadata';
import { HOME_PATH, MAP_PATH } from '@/lib/routes';
import { loadDataset } from '@/lib/schools';
import { mapSeo } from '@/lib/seo';
import { SOURCE_NAME } from '@/lib/texts';

export function generateMetadata(): Metadata {
  return toMetadata(mapSeo(loadDataset().period));
}

export default function MapPage() {
  const data = loadMapData();
  const defaultOption = data.options[0];
  return (
    <main className="main-wrapper flex flex-col gap-8">
      <div>
        <Breadcrumbs
          items={[
            { name: 'Inicio', url: HOME_PATH },
            { name: 'Mapa', url: MAP_PATH },
          ]}
        />
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-3">
          Mapa de aprobados por centro de examen de la DGT
        </h1>
        <p className="text-muted max-w-3xl">
          Cada círculo es un centro de examen, coloreado según su porcentaje de aprobados en la prueba elegida frente a la media nacional. Periodo: {formatPeriod(data.period)}. Fuente: {SOURCE_NAME}.
        </p>
      </div>
      <ExamMap
        defaultRanking={<CentreRanking rows={rankingRows(data.centres, defaultOption.id, data.unlocated)} optionLabel={defaultOption.label} />}
      />
      <DataNotice />
      <AdSlot />
    </main>
  );
}
