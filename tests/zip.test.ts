import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crc32, deflateRawSync } from 'node:zlib';
import { readSingleTextEntry } from '../lib/zip';

const METHOD_STORED = 0;
const METHOD_DEFLATE = 8;
const LOCAL_SIZE = 30;
const CENTRAL_SIZE = 46;
const END_SIZE = 22;

interface TestEntry {
  name: string;
  content: Buffer;
  method?: number;
  flags?: number;
  crc?: number;
  declaredSize?: number;
}

function localHeader(entry: TestEntry, data: Buffer, name: Buffer): Buffer {
  const header = Buffer.alloc(LOCAL_SIZE);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(entry.flags ?? 0, 6);
  header.writeUInt16LE(entry.method ?? METHOD_DEFLATE, 8);
  header.writeUInt32LE(data.length, 18);
  header.writeUInt32LE(entry.content.length, 22);
  header.writeUInt16LE(name.length, 26);
  return header;
}

function centralHeader(entry: TestEntry, data: Buffer, name: Buffer, localOffset: number): Buffer {
  const header = Buffer.alloc(CENTRAL_SIZE);
  header.writeUInt32LE(0x02014b50, 0);
  header.writeUInt16LE(entry.flags ?? 0, 8);
  header.writeUInt16LE(entry.method ?? METHOD_DEFLATE, 10);
  header.writeUInt32LE(entry.crc ?? crc32(entry.content), 16);
  header.writeUInt32LE(data.length, 20);
  header.writeUInt32LE(entry.declaredSize ?? entry.content.length, 24);
  header.writeUInt16LE(name.length, 28);
  header.writeUInt32LE(localOffset, 42);
  return header;
}

function buildZip(entries: TestEntry[]): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const entry of entries) {
    const name = Buffer.from(entry.name, 'latin1');
    const data = (entry.method ?? METHOD_DEFLATE) === METHOD_STORED ? entry.content : deflateRawSync(entry.content);
    const local = Buffer.concat([localHeader(entry, data, name), name, data]);
    centrals.push(Buffer.concat([centralHeader(entry, data, name, offset), name]));
    locals.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(END_SIZE);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

const CONTENT = Buffer.from('DESC_PROVINCIA;CENTRO\nAlbacete;Albacete\n'.repeat(20), 'latin1');
const NAME = 'export_auto_20260901_20260930.txt';

test('lee una entrada comprimida con deflate', () => {
  assert.deepEqual(readSingleTextEntry(buildZip([{ name: NAME, content: CONTENT }])), CONTENT);
});

test('lee una entrada almacenada sin comprimir', () => {
  const zip = buildZip([{ name: NAME, content: CONTENT, method: METHOD_STORED }]);
  assert.deepEqual(readSingleTextEntry(zip), CONTENT);
});

test('ignora directorios y otras entradas', () => {
  const other = Buffer.from('otra cosa');
  const zip = buildZip([
    { name: 'carpeta/', content: Buffer.alloc(0), method: METHOD_STORED },
    { name: 'LEEME.txt', content: other },
    { name: `carpeta/${NAME}`, content: CONTENT },
  ]);
  assert.deepEqual(readSingleTextEntry(zip), CONTENT);
});

test('error si no hay ninguna entrada export_auto_*.txt o hay varias', () => {
  assert.throws(() => readSingleTextEntry(buildZip([{ name: 'otro.txt', content: CONTENT }])), /hay 0/);
  const two = buildZip([
    { name: NAME, content: CONTENT },
    { name: 'export_auto_20260801_20260831.txt', content: CONTENT },
  ]);
  assert.throws(() => readSingleTextEntry(two), /hay 2/);
});

test('error si el fichero es demasiado corto o no es un zip', () => {
  assert.throws(() => readSingleTextEntry(Buffer.alloc(10)), /solo tiene 10 bytes/);
  assert.throws(() => readSingleTextEntry(Buffer.alloc(100)), /registro final/);
});

test('error si la entrada está cifrada', () => {
  const zip = buildZip([{ name: NAME, content: CONTENT, flags: 1 }]);
  assert.throws(() => readSingleTextEntry(zip), /cifrada/);
});

test('error si el CRC no coincide', () => {
  const zip = buildZip([{ name: NAME, content: CONTENT, crc: 12345 }]);
  assert.throws(() => readSingleTextEntry(zip), /CRC/);
});

test('error si el tamaño descomprimido no coincide', () => {
  const zip = buildZip([{ name: NAME, content: CONTENT, declaredSize: CONTENT.length + 1 }]);
  assert.throws(() => readSingleTextEntry(zip), /declara/);
});

test('error si el zip está truncado y los datos se salen del fichero', () => {
  const zip = buildZip([{ name: NAME, content: CONTENT, method: METHOD_STORED }]);
  const tampered = Buffer.from(zip);
  const centralStart = tampered.length - END_SIZE - CENTRAL_SIZE - NAME.length;
  tampered.writeUInt32LE(tampered.length, centralStart + 20);
  assert.throws(() => readSingleTextEntry(tampered), /se sale del fichero/);
});

test('error con un método de compresión no soportado', () => {
  const zip = buildZip([{ name: NAME, content: CONTENT, method: 12 }]);
  assert.throws(() => readSingleTextEntry(zip), /método de compresión 12/);
});
