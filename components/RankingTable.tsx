import React from 'react';
import { formatInteger, formatPercent } from '@/lib/format';
import { summarizeTally } from '@/lib/results';
import type { RankedSchool } from '@/lib/schools';
import { firstShareText } from '@/components/RateValue';
import { DATA_NOTICE_ID, RANKING_SAMPLE_NOTICE } from '@/lib/texts';
import { RankingTableClient, type SerializedRankingRow } from '@/components/RankingTableClient';

export interface RankingTableProps {
  rows: RankedSchool[];
  /** Ámbito de los resultados de cada autoescuela: « en la provincia » o « en este centro ». */
  scope: string;
  caption: string;
}

/** Clasificación de autoescuelas por porcentaje de aprobados (todas las filas superan el umbral de exámenes). */
export function RankingTable({ rows, scope, caption }: RankingTableProps) {
  const serialized: SerializedRankingRow[] = rows.map((row) => {
    const tallySummary = summarizeTally(row.tally);
    const firstRate = tallySummary.firstShare ?? 0;
    return {
      code: row.school.code,
      slug: row.school.slug,
      displayName: row.school.displayName,
      hasPage: row.school.hasPage,
      rateFormatted: formatPercent(row.rate),
      examsFormatted: formatInteger(row.exams),
      exams: row.exams,
      firstText: firstShareText(tallySummary),
      firstRate,
    };
  });

  return (
    <RankingTableClient
      rows={serialized}
      scope={scope}
      caption={caption}
      noticeText={RANKING_SAMPLE_NOTICE}
      dataNoticeId={DATA_NOTICE_ID}
    />
  );
}
