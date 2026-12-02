import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatExams,
  formatInteger,
  formatLongDate,
  formatPercent,
  formatPercentPlain,
  formatPeriod,
  formatPeriodMonth,
} from '../lib/format';
import { centreLabel, centreWithProvince, provinceLabel, readableName, schoolHeading } from '../lib/labels';
import { examCentres } from '../lib/schools';
import { summarizeTally } from '../lib/results';

const NBSP = ' ';

test('formatPercent: una cifra decimal, coma y espacio duro', () => {
  assert.equal(formatPercent(0.4812), `48,1${NBSP}%`);
  assert.equal(formatPercent(1), `100,0${NBSP}%`);
  assert.equal(formatPercent(0), `0,0${NBSP}%`);
  assert.equal(formatPercentPlain(0.523), '52,3 %');
});

test('formatInteger y formatExams: separador de miles también con cuatro cifras', () => {
  assert.equal(formatInteger(1234), '1.234');
  assert.equal(formatInteger(12), '12');
  assert.equal(formatExams(1), '1 examen');
  assert.equal(formatExams(1234), '1.234 exámenes');
});

test('formatPeriod: meses en español', () => {
  assert.equal(formatPeriodMonth('2025-11'), 'noviembre de 2025');
  assert.equal(formatPeriod({ from: '2025-11', to: '2026-10' }), 'noviembre de 2025 – octubre de 2026');
});

test('formatPeriodMonth: error claro con formato o mes inválidos', () => {
  assert.throws(() => formatPeriodMonth('2025/11'), /AAAA-MM/);
  assert.throws(() => formatPeriodMonth('2025-13'), /fuera de rango/);
});

test('formatLongDate', () => {
  assert.equal(formatLongDate('2026-12-02T16:09:35.860Z'), '2 de diciembre de 2026');
});

test('readableName: artículo delante, capitalización y excepción de Tenerife', () => {
  assert.equal(readableName('Coruña, A'), 'A Coruña');
  assert.equal(readableName('Palmas (Las) (sin municipio)'), 'Las Palmas (sin municipio)');
  assert.equal(readableName('Palmas (Las) ( municipio sin especificar)'), 'Las Palmas (sin municipio)');
  assert.equal(readableName('Pinar de El Hierro, El'), 'El Pinar de El Hierro');
  assert.equal(readableName('VILLANUEVA DE LA SERENA'), 'Villanueva de la Serena');
  assert.equal(readableName('Elche/Elx'), 'Elche/Elx');
  assert.equal(
    readableName('Santa Cruz de Tenerife TENERIFE ( municipio sin especificar)'),
    'Santa Cruz de Tenerife (isla de Tenerife, sin municipio)',
  );
});

test('las etiquetas de centro de una misma provincia no chocan', () => {
  const labels = examCentres().map((centre) => centreWithProvince(centre.name, centre.province));
  assert.equal(new Set(labels).size, labels.length);
});

test('etiquetas de provincia: el artículo entre paréntesis pasa delante', () => {
  assert.equal(provinceLabel('Coruña (A)'), 'A Coruña');
  assert.equal(provinceLabel('Palmas (Las)'), 'Las Palmas');
  assert.equal(provinceLabel('Balears (Illes)'), 'Illes Balears');
  assert.equal(provinceLabel('Zaragoza'), 'Zaragoza');
  assert.equal(provinceLabel('Alicante/Alacant'), 'Alicante/Alacant');
});

test('etiquetas de centro: espacios y provincia', () => {
  assert.equal(centreLabel('Albacete ( municipio sin especificar)'), 'Albacete (sin municipio)');
  assert.equal(centreWithProvince('Cádiz (sin municipio)', 'Cádiz'), 'Cádiz (sin municipio)');
  assert.equal(centreWithProvince('Almansa', 'Albacete'), 'Almansa (Albacete)');
  assert.equal(centreWithProvince('Albacete', 'Albacete'), 'Albacete');
  assert.equal(centreWithProvince('Balears (Illes) ( municipio sin especificar)', 'Balears (Illes)'), 'Illes Balears (sin municipio)');
});

test('schoolHeading: antepone « Autoescuela » salvo que el nombre ya diga escuela', () => {
  assert.equal(schoolHeading('Manlia'), 'Autoescuela Manlia');
  assert.equal(schoolHeading('Auto Escuela Sol'), 'Auto Escuela Sol');
  assert.equal(schoolHeading('Escuela Sol'), 'Escuela Sol');
  assert.equal(schoolHeading('Escola Vial'), 'Escola Vial');
  assert.equal(schoolHeading('Driving Academy'), 'Driving Academy');
  assert.equal(schoolHeading('Academia Sol'), 'Academia Sol');
  assert.equal(schoolHeading('Centro de Formacion Vial'), 'Centro de Formacion Vial');
  assert.equal(schoolHeading('Centre Vial'), 'Centre Vial');
  assert.equal(schoolHeading('Agrupacion Pacense de Formacion Vial'), 'Agrupacion Pacense de Formacion Vial');
  assert.equal(schoolHeading('Grup Vial'), 'Grup Vial');
  assert.equal(schoolHeading('Formacion Vial Sur'), 'Formacion Vial Sur');
  assert.equal(schoolHeading('Grupo Sol'), 'Autoescuela Grupo Sol');
  assert.equal(schoolHeading('Centrales Vial'), 'Autoescuela Centrales Vial');
});

test('summarizeTally: sin porcentaje por debajo de 20 exámenes', () => {
  const few = summarizeTally({ passed: 5, failed: 14, passedFirst: 3 });
  assert.equal(few.exams, 19);
  assert.equal(few.rate, null);
  assert.equal(few.firstShare, null);
  const enough = summarizeTally({ passed: 10, failed: 10, passedFirst: 5 });
  assert.equal(enough.rate, 0.5);
  assert.equal(enough.firstShare, 0.5);
});
