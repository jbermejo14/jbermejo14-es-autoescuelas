// Acceso por slug o nombre a provincias, centros y autoescuelas. Solo para servidor (lee el dataset con fs).
import type { ExamCentre, Province, School } from './schools';
import { provinceLabel } from './labels';
import { examCentres, provinces, schoolsWithPage } from './schools';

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
