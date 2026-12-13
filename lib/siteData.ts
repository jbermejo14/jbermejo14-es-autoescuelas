// Acceso por slug o nombre a provincias, centros y autoescuelas. Solo para servidor (lee el dataset con fs).
import type { ExamCentre, Province, School } from './schools';
import { provinceLabel, THEORY_B } from './labels';
import { summarizeResult } from './results';
import { examCentres, HEADLINE, provinces, schoolsWithPage } from './schools';

function siteDataIndex<T>(items: T[], keyOf: (item: T) => string): Map<string, T> {
  return new Map(items.map((item) => [keyOf(item), item]));
}

let schoolIndex: Map<string, School> | null = null;
let provinceIndex: Map<string, Province> | null = null;
let provinceByNameIndex: Map<string, Province> | null = null;
let centreIndex: Map<string, ExamCentre> | null = null;

export function schoolBySlug(slug: string): School | undefined {
  schoolIndex ??= siteDataIndex(schoolsWithPage(), (school) => school.slug);
  return schoolIndex.get(slug);
}

export function provinceBySlug(slug: string): Province | undefined {
  provinceIndex ??= siteDataIndex(provinces(), (province) => province.slug);
  return provinceIndex.get(slug);
}

export function provinceByName(name: string): Province | undefined {
  provinceByNameIndex ??= siteDataIndex(provinces(), (province) => province.name);
  return provinceByNameIndex.get(name);
}

export function examCentreBySlug(slug: string): ExamCentre | undefined {
  centreIndex ??= siteDataIndex(examCentres(), (centre) => centre.slug);
  return centreIndex.get(slug);
}

const SITE_DATA_LOCALE = 'es';
let centresByProvinceIndex: Map<string, ExamCentre[]> | null = null;

/** Provincias ordenadas por su nombre para mostrar (« A Coruña » va con la A). */
export function provincesByLabel(): Province[] {
  return [...provinces()].sort((a, b) =>
    provinceLabel(a.name).localeCompare(provinceLabel(b.name), SITE_DATA_LOCALE),
  );
}

/** Centros de examen de una provincia (por su nombre en la fuente). */
export function centresOfProvince(provinceName: string): ExamCentre[] {
  if (centresByProvinceIndex === null) {
    centresByProvinceIndex = new Map();
    for (const centre of examCentres()) {
      centresByProvinceIndex.set(centre.province, [...(centresByProvinceIndex.get(centre.province) ?? []), centre]);
    }
  }
  return centresByProvinceIndex.get(provinceName) ?? [];
}

export interface ProvinceRankingRow {
  slug: string;
  label: string;
  practicalRate: number;
  practicalExams: number;
  practicalFirstShare: number;
  theoryRate: number | null;
  schoolsCount: number;
}

/** Provincias ordenadas de mayor a menor % de aprobados en el práctico del permiso B. */
export function provinceRankings(): ProvinceRankingRow[] {
  const rows: ProvinceRankingRow[] = [];
  for (const province of provinces()) {
    const practical = summarizeResult(province.results, HEADLINE);
    if (practical?.rate == null) continue;
    const theory = summarizeResult(province.results, THEORY_B);
    rows.push({
      slug: province.slug,
      label: provinceLabel(province.name),
      practicalRate: practical.rate,
      practicalExams: practical.exams,
      practicalFirstShare: practical.firstShare ?? 0,
      theoryRate: theory?.rate ?? null,
      schoolsCount: province.schools.filter((school) => !school.freeTurn).length,
    });
  }
  return rows.sort((a, b) => b.practicalRate - a.practicalRate || b.practicalExams - a.practicalExams);
}
