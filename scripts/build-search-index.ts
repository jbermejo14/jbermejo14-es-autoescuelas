// Genera public/search-index.json: índice ligero para el buscador del cliente, solo con las
// autoescuelas que tienen página. Uso: npm run build-index
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { writeJsonAtomically } from '../lib/atomic-write';
import { buildSearchIndex } from '../lib/searchIndex';
import { schoolsWithPage } from '../lib/schools';

const OUTPUT_FILE = resolve(import.meta.dirname, '..', 'public', 'search-index.json');

const index = buildSearchIndex(schoolsWithPage());
mkdirSync(dirname(OUTPUT_FILE), { recursive: true });
writeJsonAtomically(OUTPUT_FILE, index);
console.log(`Escritas ${index.length} autoescuelas en ${OUTPUT_FILE}`);
