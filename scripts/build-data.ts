// Genera data/exams-12m.json a partir de los 12 últimos meses de microdatos de la DGT.
//
// Uso: npm run build-data [carpeta-con-zips]
//   Sin argumento descarga los 12 últimos meses del listado de la DGT a una carpeta temporal
//   (que se borra al terminar). Con argumento lee todos los .zip de esa carpeta.
//
// public/search-index.json lo genera scripts/build-search-index.ts (necesita los slugs).
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { aggregateExams, assertRowsInMonth } from '../lib/aggregate';
import { writeJsonAtomically } from '../lib/atomic-write';
import { decodeLatin1, parseExamFile } from '../lib/exams';
import type { ExamRow } from '../lib/exams';
import { LISTING_URL, assertConsecutiveMonths, exportMonthFromName, selectLatestExports } from '../lib/listing';
import { readSingleTextEntry } from '../lib/zip';

const MONTHS_TO_USE = 12;
const OUTPUT_FILE = resolve(import.meta.dirname, '..', 'data', 'exams-12m.json');
const TEMP_FOLDER_PREFIX = 'es-autoescuelas-';
const FETCH_TIMEOUT_MS = 60_000;

interface MonthRows {
  month: string;
  rows: ExamRow[];
}

function readZipRows(path: string): MonthRows {
  const month = exportMonthFromName(basename(path));
  try {
    const rows = parseExamFile(decodeLatin1(readSingleTextEntry(readFileSync(path))));
    assertRowsInMonth(rows, month);
    return { month, rows };
  } catch (error) {
    // Se añade el nombre del fichero para que el mensaje diga dónde está el problema.
    throw new Error(`${basename(path)}: ${(error as Error).message}`);
  }
}

async function fetchOk(url: string): Promise<Response> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`la DGT respondió ${response.status}`);
    return response;
  } catch (error) {
    throw new Error(`${url}: ${(error as Error).message}`);
  }
}

async function downloadLatestZips(folder: string): Promise<string[]> {
  const listing = await (await fetchOk(LISTING_URL)).text();
  const links = selectLatestExports(listing, MONTHS_TO_USE);
  console.log(`Descargando ${links.length} meses a ${folder}`);
  const paths: string[] = [];
  for (const link of links) {
    const path = join(folder, basename(link.url));
    writeFileSync(path, Buffer.from(await (await fetchOk(link.url)).arrayBuffer()));
    paths.push(path);
  }
  return paths;
}

function listZipsInFolder(folder: string): string[] {
  const names = readdirSync(folder).filter((name) => name.toLowerCase().endsWith('.zip')).sort();
  return names.map((name) => join(folder, name));
}

function buildDataset(zipPaths: string[]) {
  const months = zipPaths.map(readZipRows);
  assertConsecutiveMonths(months.map((item) => item.month), MONTHS_TO_USE);
  const rows = months.flatMap((item) => item.rows);
  return aggregateExams(rows, { generatedAt: new Date().toISOString(), source: LISTING_URL });
}

async function datasetFromDownload() {
  const folder = mkdtempSync(join(tmpdir(), TEMP_FOLDER_PREFIX));
  try {
    return buildDataset(await downloadLatestZips(folder));
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

async function main(): Promise<void> {
  const folderArgument = process.argv[2];
  const dataset = folderArgument
    ? buildDataset(listZipsInFolder(resolve(folderArgument)))
    : await datasetFromDownload();
  writeJsonAtomically(OUTPUT_FILE, dataset);
  const { period, schools, provinces, examCentres } = dataset;
  console.log(
    `Escrito ${OUTPUT_FILE}: ${period.from} a ${period.to}, ${schools.length} autoescuelas, ` +
      `${provinces.length} provincias, ${examCentres.length} centros.`,
  );
}

main().catch((error: Error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
