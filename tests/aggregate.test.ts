import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aggregateExams, assertRowsInMonth, selectLatestExports } from '../lib/aggregate';
import type { ExamRow } from '../lib/exams';

const METADATA = { generatedAt: '2026-12-02T00:00:00.000Z', source: 'https://example.test/listado' };
const PRACTICAL = 'PRUEBA CONDUCCIÓN Y CIRCULACIÓN';

function row(overrides: Partial<ExamRow>): ExamRow {
  return {
    province: 'Albacete',
    examCentre: 'Albacete',
    schoolCode: 'AB0001',
    schoolName: 'UNO',
    section: '01',
    month: 9,
    year: 2026,
    examType: PRACTICAL,
    licence: 'B',
    passed: 1,
    passedFirst: 1,
    passedSecond: 0,
    passedThirdFourth: 0,
    passedFifthPlus: 0,
    failed: 1,
    ...overrides,
  };
}

const TWO_MONTHS: ExamRow[] = [
  row({ month: 8, passed: 4, passedFirst: 3, failed: 2, schoolName: 'UNO ANTIGUO' }),
  row({ month: 9, passed: 6, passedFirst: 5, failed: 1, section: '02' }),
  row({ month: 9, examCentre: 'Hellín', passed: 2, passedFirst: 2, failed: 0 }),
  row({ month: 9, province: null, examCentre: 'N.D.', passed: 1, passedFirst: 0, failed: 3 }),
  row({ month: 9, province: 'Murcia', examCentre: 'Murcia', schoolCode: 'MU0002', schoolName: 'DOS', licence: 'A2' }),
];

test('el periodo va del mes más antiguo al más reciente', () => {
  assert.deepEqual(aggregateExams(TWO_MONTHS, METADATA).period, { from: '2026-08', to: '2026-09' });
});

test('conserva la fecha de generación y la fuente', () => {
  const dataset = aggregateExams(TWO_MONTHS, METADATA);
  assert.equal(dataset.generatedAt, METADATA.generatedAt);
  assert.equal(dataset.source, METADATA.source);
});

test('el total nacional suma todas las filas, también las de provincia N.D.', () => {
  const { national } = aggregateExams(TWO_MONTHS, METADATA);
  const practicalB = national.find((entry) => entry.examType === PRACTICAL && entry.licence === 'B');
  assert.deepEqual(practicalB, { examType: PRACTICAL, licence: 'B', passed: 13, failed: 6, passedFirst: 10 });
  assert.equal(national.length, 2);
});

test('las filas N.D. no cuentan en ninguna provincia ni centro', () => {
  const { provinces, examCentres } = aggregateExams(TWO_MONTHS, METADATA);
  assert.deepEqual(provinces.map((province) => province.name), ['Albacete', 'Murcia']);
  const albacete = provinces[0].results[0];
  assert.deepEqual(albacete, { examType: PRACTICAL, licence: 'B', passed: 12, failed: 3, passedFirst: 10 });
  assert.deepEqual(examCentres.map((centre) => `${centre.province}/${centre.name}`), [
    'Albacete/Albacete',
    'Albacete/Hellín',
    'Murcia/Murcia',
  ]);
});

test('la autoescuela usa el nombre del mes más reciente, y suma secciones, provincias y centros', () => {
  const school = aggregateExams(TWO_MONTHS, METADATA).schools.find((item) => item.code === 'AB0001');
  assert.ok(school);
  assert.equal(school.name, 'UNO');
  assert.deepEqual(school.sections, ['01', '02']);
  assert.equal(school.results[0].passed, 13);
  assert.deepEqual(school.byProvince.map((item) => item.province), ['Albacete']);
  assert.deepEqual(school.byExamCentre.map((item) => item.name), ['Albacete', 'Hellín']);
});

test('el nombre más reciente no depende del orden de las filas', () => {
  const school = aggregateExams([...TWO_MONTHS].reverse(), METADATA).schools[0];
  assert.equal(school.name, 'UNO');
});

test('sin filas es un error explícito', () => {
  assert.throws(() => aggregateExams([], METADATA), /No hay filas/);
});

test('una autoescuela con fila N.D. propia la cuenta en results pero no en provincias ni centros', () => {
  const rows = [
    row({ schoolCode: 'ZZ0009', passed: 5, failed: 5 }),
    row({ schoolCode: 'ZZ0009', province: null, examCentre: 'N.D.', passed: 2, failed: 0, passedFirst: 0 }),
  ];
  const school = aggregateExams(rows, METADATA).schools[0];
  assert.equal(school.results[0].passed, 7);
  assert.equal(school.byProvince[0].results[0].passed, 5);
  assert.equal(school.byExamCentre.length, 1);
  assert.equal(school.byExamCentre[0].results[0].passed, 5);
});

test('assertRowsInMonth acepta el mes esperado y rechaza otro', () => {
  assertRowsInMonth([row({ month: 9 })], '2026-09');
  assert.throws(() => assertRowsInMonth([row({ month: 8 })], '2026-09'), /2026-09.*2026-08/);
});

test('aggregate sigue exportando selectLatestExports', () => {
  assert.equal(typeof selectLatestExports, 'function');
});
