import { renameSync, unlinkSync, writeFileSync } from 'node:fs';

const TEMPORARY_SUFFIX = '.tmp';

/**
 * Escribe `value` como JSON compacto en `path` sin dejar nunca un fichero a medias: primero
 * serializa (si falla, el fichero previo queda intacto), luego escribe un `.tmp` y lo renombra.
 * Si algo falla se borra el `.tmp` y se relanza el error original.
 */
export function writeJsonAtomically(path: string, value: unknown): void {
  const json = JSON.stringify(value);
  const temporary = `${path}${TEMPORARY_SUFFIX}`;
  try {
    writeFileSync(temporary, json);
    renameSync(temporary, path);
  } catch (error) {
    removeQuietly(temporary);
    throw error;
  }
}

function removeQuietly(path: string): void {
  try {
    unlinkSync(path);
  } catch {
    // El .tmp puede no existir (falló antes de crearlo); el error que importa es el original.
  }
}
