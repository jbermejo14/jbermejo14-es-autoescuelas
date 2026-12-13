import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { formatExams, formatPercent } from '@/lib/format';
import { RANKINGS_PATH, provincePath } from '@/lib/routes';
import type { ProvinceRankingRow } from '@/lib/siteData';

export interface ProvinceRankingsPreviewProps {
  rows: ProvinceRankingRow[];
  limit?: number;
  showAllLink?: boolean;
}

function ProvinceRankingListCard({
  title,
  subtitle,
  items,
}: {
  title: string;
  subtitle: string;
  items: ProvinceRankingRow[];
}) {
  return (
    <div className="card">
      <h3 className="card-title">{title}</h3>
      <p className="text-xs text-muted mb-3">{subtitle}</p>
      <ol className="flex flex-col gap-2">
        {items.map((item, idx) => (
          <li key={item.slug} className="flex items-center justify-between gap-2 text-sm border-b border-line/60 pb-1.5 last:border-none last:pb-0">
            <span className="flex items-center gap-2 min-w-0">
              <span className="font-mono text-xs text-muted w-5 shrink-0">{idx + 1}.</span>
              <InternalLink href={provincePath(item.slug)} className="truncate font-medium">
                {item.label}
              </InternalLink>
            </span>
            <span className="shrink-0 font-mono font-bold text-right">
              {formatPercent(item.practicalRate)}
              <span className="text-xs font-normal text-muted ml-1.5">({formatExams(item.practicalExams)})</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function ProvinceRankingsPreview({ rows, limit = 5, showAllLink = false }: ProvinceRankingsPreviewProps) {
  const best = rows.slice(0, limit);
  const worst = [...rows].reverse().slice(0, limit);

  return (
    <section aria-labelledby="province-rankings-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 id="province-rankings-title" className="text-xl font-bold">
          Mejores y peores provincias (Práctico del B)
        </h2>
        {showAllLink && (
          <InternalLink href={RANKINGS_PATH} className="text-sm font-semibold">
            Ver ranking completo ({rows.length} provincias) →
          </InternalLink>
        )}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <ProvinceRankingListCard
          title={`Top ${limit} con más aprobados`}
          subtitle="Mayor porcentaje de aptos en el examen práctico del permiso B"
          items={best}
        />
        <ProvinceRankingListCard
          title={`Top ${limit} con menos aprobados`}
          subtitle="Menor porcentaje de aptos en el examen práctico del permiso B"
          items={worst}
        />
      </div>
    </section>
  );
}
