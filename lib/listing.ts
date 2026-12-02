// Listado de ficheros mensuales de la DGT: selección de meses y comprobaciones de continuidad.

/** Página de la DGT que lista los ficheros mensuales. */
export const LISTING_URL =
  'https://www.dgt.es/menusecundario/dgt-en-cifras/matraba-listados/conductores-autoescuelas.html';

/** Enlace a un fichero mensual publicado por la DGT. */
export interface ExportLink {
  /** URL absoluta. */
  url: string;
  /** Primer día del mes, `AAAAMMDD`. */
  from: string;
}

const MONTHS_PER_YEAR = 12;
const MONTH_DIGITS = 2;
const YEAR_DIGITS = 4;
const EXPORT_HREF_PATTERN = /href\s*=\s*"([^"]*export_auto_(\d{8})_\d{8}\.zip)"/gi;
const EXPORT_NAME_PATTERN = /export_auto_(\d{4})(\d{2})\d{2}_\d{8}\.zip$/i;

export function monthIndex(year: number, month: number): number {
  return year * MONTHS_PER_YEAR + (month - 1);
}

/** Formatea un índice de mes como `AAAA-MM`. */
export function formatMonthIndex(index: number): string {
  const year = Math.floor(index / MONTHS_PER_YEAR);
  const month = (index % MONTHS_PER_YEAR) + 1;
  return `${year}-${String(month).padStart(MONTH_DIGITS, '0')}`;
}

function parseMonth(text: string): number {
  const [year, month] = text.split('-').map(Number);
  return monthIndex(year, month);
}

/** Mes (`AAAA-MM`) que indica el nombre de un fichero `export_auto_AAAAMMDD_AAAAMMDD.zip`. */
export function exportMonthFromName(fileName: string): string {
  const match = EXPORT_NAME_PATTERN.exec(fileName);
  if (match === null) {
    throw new Error(`${fileName}: el nombre no tiene la forma export_auto_AAAAMMDD_AAAAMMDD.zip.`);
  }
  return `${match[1]}-${match[2]}`;
}

function monthIndexOfLink(link: ExportLink): number {
  return monthIndex(Number(link.from.slice(0, YEAR_DIGITS)), Number(link.from.slice(YEAR_DIGITS, YEAR_DIGITS + MONTH_DIGITS)));
}

function collectLinks(html: string): Map<number, ExportLink> {
  const byMonth = new Map<number, ExportLink>();
  for (const match of html.matchAll(EXPORT_HREF_PATTERN)) {
    const link = { url: new URL(match[1], LISTING_URL).href, from: match[2] };
    const index = monthIndexOfLink(link);
    const previous = byMonth.get(index);
    if (previous !== undefined && previous.url !== link.url) {
      throw new Error(`El listado de la DGT tiene dos ficheros para ${formatMonthIndex(index)}: ${previous.url} y ${link.url}.`);
    }
    byMonth.set(index, link);
  }
  return byMonth;
}

/**
 * Extrae del HTML del listado los `count` meses más recientes, de más antiguo a más reciente.
 * Acepta enlaces relativos y absolutos. Falla si no hay enlaces, si hay menos de `count`, si no
 * son consecutivos o si dos enlaces distintos comparten mes.
 */
export function selectLatestExports(html: string, count: number): ExportLink[] {
  const byMonth = collectLinks(html);
  if (byMonth.size === 0) {
    throw new Error('El listado de la DGT no contiene ningún enlace export_auto_*.zip: el HTML de la DGT puede haber cambiado.');
  }
  const latest = [...byMonth.entries()].sort((a, b) => a[0] - b[0]).slice(-count);
  if (latest.length < count) {
    throw new Error(`El listado de la DGT solo tiene ${latest.length} meses; se esperaban ${count}.`);
  }
  assertConsecutiveMonths(latest.map(([index]) => formatMonthIndex(index)), count);
  return latest.map(([, link]) => link);
}

/**
 * Comprueba que `months` (`AAAA-MM`, uno por fichero, en cualquier orden) son exactamente `count`
 * meses consecutivos: un hueco o un mes repetido falsearía el periodo de 12 meses.
 */
export function assertConsecutiveMonths(months: string[], count: number): void {
  if (months.length !== count) {
    throw new Error(`Se esperaban ${count} meses y hay ${months.length}.`);
  }
  const indexes = months.map(parseMonth).sort((a, b) => a - b);
  indexes.forEach((index, position) => {
    if (position > 0 && index === indexes[position - 1]) {
      throw new Error(`El mes ${formatMonthIndex(index)} está repetido.`);
    }
    if (position > 0 && index !== indexes[position - 1] + 1) {
      throw new Error(`Faltan meses entre ${formatMonthIndex(indexes[position - 1])} y ${formatMonthIndex(index)}.`);
    }
  });
}
