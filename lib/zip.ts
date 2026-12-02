// Lectura mínima de ficheros zip con node:zlib, sin dependencias.
//
// Se usa esto en vez de `tar -xf`: el tar de Git Bash (GNU) no abre zip y el de Windows (bsdtar)
// depende del PATH. Solo hace falta el directorio central; no se soporta zip64 ni cifrado.
import { crc32, inflateRawSync } from 'node:zlib';

const END_RECORD_SIGNATURE = 0x06054b50;
const CENTRAL_ENTRY_SIGNATURE = 0x02014b50;
const LOCAL_HEADER_SIGNATURE = 0x04034b50;
const END_RECORD_SIZE = 22;
const MAX_END_COMMENT_LENGTH = 0xffff;
const END_RECORD_ENTRY_COUNT_OFFSET = 10;
const END_RECORD_DIRECTORY_OFFSET = 16;
const CENTRAL_HEADER_SIZE = 46;
const CENTRAL_FLAGS_OFFSET = 8;
const CENTRAL_METHOD_OFFSET = 10;
const CENTRAL_CRC_OFFSET = 16;
const CENTRAL_COMPRESSED_SIZE_OFFSET = 20;
const CENTRAL_SIZE_OFFSET = 24;
const CENTRAL_NAME_LENGTH_OFFSET = 28;
const CENTRAL_EXTRA_LENGTH_OFFSET = 30;
const CENTRAL_COMMENT_LENGTH_OFFSET = 32;
const CENTRAL_LOCAL_OFFSET = 42;
const LOCAL_NAME_LENGTH_OFFSET = 26;
const LOCAL_EXTRA_LENGTH_OFFSET = 28;
const LOCAL_HEADER_SIZE = 30;
const METHOD_STORED = 0;
const METHOD_DEFLATE = 8;
const FLAG_ENCRYPTED = 0x1;
const ZIP64_MARKER = 0xffffffff;
const WANTED_ENTRY = /(^|\/)export_auto_[^/]*\.txt$/i;

interface ZipEntry {
  name: string;
  flags: number;
  method: number;
  crc: number;
  compressedSize: number;
  size: number;
  localOffset: number;
}

function assertWithin(zip: Buffer, start: number, length: number, what: string): void {
  if (start < 0 || start + length > zip.length) {
    throw new Error(`zip dañado: ${what} se sale del fichero (${zip.length} bytes).`);
  }
}

function findEndRecord(zip: Buffer): number {
  if (zip.length < END_RECORD_SIZE) {
    throw new Error(`no es un zip válido: solo tiene ${zip.length} bytes.`);
  }
  const lowest = Math.max(0, zip.length - END_RECORD_SIZE - MAX_END_COMMENT_LENGTH);
  for (let offset = zip.length - END_RECORD_SIZE; offset >= lowest; offset--) {
    if (zip.readUInt32LE(offset) === END_RECORD_SIGNATURE) return offset;
  }
  throw new Error('no es un zip válido: falta el registro final del directorio central.');
}

function readCentralEntry(zip: Buffer, offset: number): { entry: ZipEntry; next: number } {
  assertWithin(zip, offset, CENTRAL_HEADER_SIZE, 'una entrada del directorio central');
  if (zip.readUInt32LE(offset) !== CENTRAL_ENTRY_SIGNATURE) {
    throw new Error('zip dañado: directorio central con firma incorrecta.');
  }
  const nameLength = zip.readUInt16LE(offset + CENTRAL_NAME_LENGTH_OFFSET);
  const extraLength = zip.readUInt16LE(offset + CENTRAL_EXTRA_LENGTH_OFFSET);
  const commentLength = zip.readUInt16LE(offset + CENTRAL_COMMENT_LENGTH_OFFSET);
  const nameStart = offset + CENTRAL_HEADER_SIZE;
  assertWithin(zip, nameStart, nameLength, 'el nombre de una entrada');
  const entry: ZipEntry = {
    name: zip.toString('latin1', nameStart, nameStart + nameLength),
    flags: zip.readUInt16LE(offset + CENTRAL_FLAGS_OFFSET),
    method: zip.readUInt16LE(offset + CENTRAL_METHOD_OFFSET),
    crc: zip.readUInt32LE(offset + CENTRAL_CRC_OFFSET),
    compressedSize: zip.readUInt32LE(offset + CENTRAL_COMPRESSED_SIZE_OFFSET),
    size: zip.readUInt32LE(offset + CENTRAL_SIZE_OFFSET),
    localOffset: zip.readUInt32LE(offset + CENTRAL_LOCAL_OFFSET),
  };
  if ([entry.compressedSize, entry.size, entry.localOffset].includes(ZIP64_MARKER)) {
    throw new Error(`zip64 no soportado (entrada «${entry.name}»).`);
  }
  return { entry, next: nameStart + nameLength + extraLength + commentLength };
}

function listEntries(zip: Buffer): ZipEntry[] {
  const endRecord = findEndRecord(zip);
  const count = zip.readUInt16LE(endRecord + END_RECORD_ENTRY_COUNT_OFFSET);
  let offset = zip.readUInt32LE(endRecord + END_RECORD_DIRECTORY_OFFSET);
  const entries: ZipEntry[] = [];
  for (let index = 0; index < count; index++) {
    const { entry, next } = readCentralEntry(zip, offset);
    entries.push(entry);
    offset = next;
  }
  return entries;
}

function compressedData(zip: Buffer, entry: ZipEntry): Buffer {
  assertWithin(zip, entry.localOffset, LOCAL_HEADER_SIZE, `la cabecera local de «${entry.name}»`);
  if (zip.readUInt32LE(entry.localOffset) !== LOCAL_HEADER_SIGNATURE) {
    throw new Error(`zip dañado: cabecera local incorrecta para «${entry.name}».`);
  }
  const nameLength = zip.readUInt16LE(entry.localOffset + LOCAL_NAME_LENGTH_OFFSET);
  const extraLength = zip.readUInt16LE(entry.localOffset + LOCAL_EXTRA_LENGTH_OFFSET);
  const start = entry.localOffset + LOCAL_HEADER_SIZE + nameLength + extraLength;
  assertWithin(zip, start, entry.compressedSize, `los datos de «${entry.name}»`);
  return zip.subarray(start, start + entry.compressedSize);
}

function decompress(entry: ZipEntry, data: Buffer): Buffer {
  if (entry.method === METHOD_STORED) return data;
  if (entry.method === METHOD_DEFLATE) return inflateRawSync(data);
  throw new Error(`método de compresión ${entry.method} no soportado en «${entry.name}».`);
}

function extractEntry(zip: Buffer, entry: ZipEntry): Buffer {
  if ((entry.flags & FLAG_ENCRYPTED) !== 0) {
    throw new Error(`la entrada «${entry.name}» está cifrada y no se puede leer.`);
  }
  const content = decompress(entry, compressedData(zip, entry));
  if (content.length !== entry.size) {
    throw new Error(`«${entry.name}» mide ${content.length} bytes y el zip declara ${entry.size}.`);
  }
  if (crc32(content) !== entry.crc) {
    throw new Error(`«${entry.name}» tiene un CRC incorrecto: el zip está dañado.`);
  }
  return content;
}

/**
 * Devuelve el contenido del único fichero `export_auto_*.txt` del zip (se ignoran los directorios y
 * las demás entradas). Falla si hay cero o varios, o si el zip está dañado, cifrado o es zip64.
 */
export function readSingleTextEntry(zip: Buffer): Buffer {
  const wanted = listEntries(zip).filter((entry) => !entry.name.endsWith('/') && WANTED_ENTRY.test(entry.name));
  if (wanted.length !== 1) {
    throw new Error(`se esperaba un único fichero export_auto_*.txt y hay ${wanted.length}.`);
  }
  return extractEntry(zip, wanted[0]);
}
