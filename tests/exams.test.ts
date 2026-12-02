import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { decodeLatin1, firstAttemptShare, parseExamFile, passRate } from '../lib/exams';

const FIXTURE = new URL('./fixtures/export_auto_muestra_202609.txt', import.meta.url);
const HEADER =
  'DESC_PROVINCIA;CENTRO_EXAMEN;CODIGO_AUTOESCUELA;NOMBRE_AUTOESCUELA;CODIGO_SECCION;MES;ANYO;TIPO_EXAMEN;NOMBRE_PERMISO;NUM_APTOS;NUM_APTOS_1conv;NUM_APTOS_2conv;NUM_APTOS_3o4conv;NUM_APTOS_5_o_mas_conv;NUM_NO_APTOS';
const VALID_LINE = 'Albacete;Albacete;AB0198;ALARCON;01;9 ;2026;PRUEBA TEÓRICA;B  ;17;10;3;3;1;7';

function readFixtureRows() {
  return parseExamFile(decodeLatin1(readFileSync(FIXTURE)));
}

test('decodeLatin1 conserva los acentos', () => {
  assert.equal(decodeLatin1(new Uint8Array([0x54, 0x45, 0xd3, 0x52])), 'TEÓR');
});

test('lee las 16 filas del fixture real', () => {
  assert.equal(readFixtureRows().length, 16);
});

test('primera fila del fixture: acentos, relleno recortado y números', () => {
  assert.deepEqual(readFixtureRows()[0], {
    province: 'Albacete',
    examCentre: 'Albacete',
    schoolCode: 'AB0198',
    schoolName: 'ALARCON',
    section: '01',
    month: 9,
    year: 2026,
    examType: 'PRUEBA TEÓRICA',
    licence: 'B',
    passed: 17,
    passedFirst: 10,
    passedSecond: 3,
    passedThirdFourth: 3,
    passedFifthPlus: 1,
    failed: 7,
  });
});

test('recorta el relleno también en el centro de examen', () => {
  const centres = new Set(readFixtureRows().map((row) => row.examCentre));
  assert.ok(centres.has('Albacete ( municipio sin especificar)'));
});

test('N.D. en la provincia da null', () => {
  const rows = readFixtureRows();
  assert.equal(rows.filter((row) => row.province === null).length, 5);
  assert.ok(rows.every((row) => row.province !== 'N.D.'));
});

test('admite fin de línea CRLF y líneas vacías finales', () => {
  const rows = parseExamFile(`${HEADER}\r\n${VALID_LINE}\r\n\r\n`);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].failed, 7);
});

test('las columnas se buscan por nombre, no por posición', () => {
  const swapped = HEADER.replace('MES;ANYO', 'ANYO;MES');
  const line = VALID_LINE.replace(';9 ;2026;', ';2026;9 ;');
  const [row] = parseExamFile(`${swapped}\n${line}`);
  assert.equal(row.month, 9);
  assert.equal(row.year, 2026);
});

test('error con nº de línea si falta una columna', () => {
  const header = HEADER.replace('NUM_NO_APTOS', 'OTRA');
  assert.throws(() => parseExamFile(`${header}\n${VALID_LINE}`), /Línea 1.*NUM_NO_APTOS/);
});

test('error con nº de línea si un número no es válido', () => {
  const broken = VALID_LINE.replace(';17;', ';x7;');
  assert.throws(() => parseExamFile(`${HEADER}\n${VALID_LINE}\n${broken}`), /Línea 3.*NUM_APTOS.*x7/);
});

test('error con nº de línea si faltan campos', () => {
  assert.throws(() => parseExamFile(`${HEADER}\nAlbacete;Albacete`), /Línea 2/);
});

test('error si el mes está fuera de rango', () => {
  const broken = VALID_LINE.replace(';9 ;', ';13;');
  assert.throws(() => parseExamFile(`${HEADER}\n${broken}`), /Línea 2.*mes 13/);
});

test('error si el fichero está vacío', () => {
  assert.throws(() => parseExamFile(''), /Línea 1.*cabecera/);
});

test('passRate: casos normales y límite', () => {
  assert.equal(passRate({ passed: 1, failed: 3, passedFirst: 0 }), 0.25);
  assert.equal(passRate({ passed: 0, failed: 4, passedFirst: 0 }), 0);
  assert.equal(passRate({ passed: 0, failed: 0, passedFirst: 0 }), null);
});

test('firstAttemptShare: casos normales y límite', () => {
  assert.equal(firstAttemptShare({ passed: 4, failed: 9, passedFirst: 3 }), 0.75);
  assert.equal(firstAttemptShare({ passed: 0, failed: 9, passedFirst: 0 }), null);
});

test('rechaza negativos, decimales y vacíos en columnas numéricas', () => {
  for (const bad of ['-1', '1.5', '1,5', '']) {
    const line = VALID_LINE.replace(';17;', `;${bad};`);
    assert.throws(() => parseExamFile(`${HEADER}
${line}`), /Línea 2.*NUM_APTOS/, bad);
  }
});

test('un fichero con solo cabecera da una lista vacía', () => {
  assert.deepEqual(parseExamFile(HEADER), []);
  assert.deepEqual(parseExamFile(`${HEADER}
`), []);
});

test('ignora la marca BOM al principio de la primera línea', () => {
  const rows = parseExamFile(`﻿${HEADER}
${VALID_LINE}`);
  assert.equal(rows.length, 1);
});
