import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ExamsDataset, ResultEntry, SchoolData } from '../lib/aggregate';
import {
  HEADLINE,
  MIN_EXAMS_FOR_PAGE,
  MIN_EXAMS_FOR_RATE,
  buildSchoolsModel,
  displayName,
  findResult,
  examCentreSlug,
  loadDataset,
  provinceSlug,
  rankSchools,
  schoolSlug,
  schoolsWithPage,
  provinces,
  examCentres,
  isFreeTurn,
} from '../lib/schools';
import { restoreEnye } from '../lib/slug';
import type { School } from '../lib/schools';

function result(passed: number, failed: number, overrides: Partial<ResultEntry> = {}): ResultEntry {
  return { ...HEADLINE, passed, failed, passedFirst: passed, ...overrides };
}

function schoolData(code: string, name: string, byProvince: Record<string, ResultEntry[]>): SchoolData {
  const all = Object.values(byProvince).flat();
  return {
    code,
    name,
    sections: ['01'],
    results: all,
    byProvince: Object.entries(byProvince).map(([province, results]) => ({ province, results })),
    byExamCentre: Object.entries(byProvince).map(([province, results]) => ({ province, name: province, results })),
  };
}

function dataset(schools: SchoolData[]): ExamsDataset {
  return {
    period: { from: '2025-11', to: '2026-10' },
    generatedAt: '2026-12-02T00:00:00.000Z',
    source: 'prueba',
    national: [],
    provinces: [
      { name: 'Zaragoza', results: [result(10, 10)] },
      { name: 'Huesca', results: [result(10, 10)] },
    ],
    examCentres: [
      { province: 'Zaragoza', name: 'Zaragoza', results: [] },
      { province: 'Huesca', name: 'Huesca', results: [] },
    ],
    schools,
  };
}

function schoolsOf(data: SchoolData[]): School[] {
  return buildSchoolsModel(dataset(data)).schools;
}

test('umbrales con los valores del contrato', () => {
  assert.equal(MIN_EXAMS_FOR_RATE, 20);
  assert.equal(MIN_EXAMS_FOR_PAGE, 50);
  assert.deepEqual(HEADLINE, { examType: 'PRUEBA CONDUCCIÓN Y CIRCULACIÓN', licence: 'B' });
});

test('slugs de provincias con nombres compuestos', () => {
  assert.equal(provinceSlug('Alicante/Alacant'), 'alicante-alacant');
  assert.equal(provinceSlug('Coruña (A)'), 'coruna-a');
  assert.equal(provinceSlug('Palmas (Las)'), 'palmas-las');
  assert.equal(provinceSlug('Balears (Illes)'), 'balears-illes');
  assert.equal(provinceSlug('Rioja (La)'), 'rioja-la');
  assert.equal(provinceSlug('Valencia/València'), 'valencia-valencia');
  assert.equal(provinceSlug('Araba/Álava'), 'araba-alava');
  assert.equal(provinceSlug('Santa Cruz de Tenerife'), 'santa-cruz-de-tenerife');
});

test('slugs de autoescuela y de centro de examen', () => {
  assert.equal(schoolSlug('AB0198', 'ALARCON'), 'ab0198-alarcon');
  assert.equal(schoolSlug('A 0001', 'SALAMANCA'), 'a-0001-salamanca');
  assert.equal(
    examCentreSlug('Albacete', 'Albacete ( municipio sin especificar)'),
    'albacete-albacete-municipio-sin-especificar',
  );
});

test('displayName capitaliza por palabra sin inventar acentos', () => {
  assert.equal(displayName('ALARCON'), 'Alarcon');
  assert.equal(displayName('AUTO ESCUELA DE LA VEGA'), 'Auto Escuela de la Vega');
  assert.equal(displayName('DE LA CRUZ-SOL'), 'De la Cruz-Sol');
  assert.equal(displayName('AUTOESCUELA 2000 S.L.'), 'Autoescuela 2000 S.L.');
});

test('solo tienen página las autoescuelas con al menos 50 exámenes', () => {
  const schools = schoolsOf([
    schoolData('Z1', 'JUSTA', { Zaragoza: [result(25, 25)] }),
    schoolData('Z2', 'CORTA', { Zaragoza: [result(24, 25)] }),
  ]);
  assert.deepEqual(schools.map((school) => school.hasPage), [true, false]);
});

test('la provincia principal es la de más exámenes', () => {
  const [school] = schoolsOf([
    schoolData('Z1', 'DOS', { Huesca: [result(5, 5)], Zaragoza: [result(30, 30)] }),
  ]);
  assert.equal(school.province, 'Zaragoza');
});

test('provincias y centros listan a cada autoescuela con sus resultados en ese lugar', () => {
  const model = buildSchoolsModel(
    dataset([schoolData('Z1', 'DOS', { Huesca: [result(5, 5)], Zaragoza: [result(30, 30)] })]),
  );
  const zaragoza = model.provinces.find((province) => province.name === 'Zaragoza');
  const huescaCentre = model.examCentres.find((centre) => centre.province === 'Huesca');
  assert.equal(zaragoza?.schools[0].results[0].passed, 30);
  assert.equal(zaragoza?.schools[0].exams, 70);
  assert.equal(huescaCentre?.schools[0].results[0].passed, 5);
});

test('rankSchools excluye las que no llegan al mínimo en esa prueba', () => {
  const schools = schoolsOf([
    schoolData('Z1', 'EXACTA', { Zaragoza: [result(10, 10)] }),
    schoolData('Z2', 'POCAS', { Zaragoza: [result(10, 9)] }),
    schoolData('Z3', 'OTRA', { Zaragoza: [result(30, 0, { licence: 'A2' })] }),
  ]);
  assert.deepEqual(rankSchools(schools, HEADLINE).map((entry) => entry.school.code), ['Z1']);
});

test('rankSchools ordena por porcentaje, luego exámenes y luego nombre', () => {
  const schools = schoolsOf([
    schoolData('Z1', 'BETA', { Zaragoza: [result(20, 20)] }),
    schoolData('Z2', 'ALFA', { Zaragoza: [result(20, 20)] }),
    schoolData('Z3', 'GRANDE', { Zaragoza: [result(40, 40)] }),
    schoolData('Z4', 'MEJOR', { Zaragoza: [result(30, 10)] }),
  ]);
  const order = rankSchools(schools, HEADLINE).map((entry) => entry.school.code);
  assert.deepEqual(order, ['Z4', 'Z3', 'Z2', 'Z1']);
});

test('datos reales: slugs únicos y sin colisiones', () => {
  const model = { schools: schoolsWithPage(), provinces: provinces(), examCentres: examCentres() };
  for (const [label, slugs] of [
    ['autoescuelas', model.schools.map((school) => school.slug)],
    ['provincias', model.provinces.map((province) => province.slug)],
    ['centros', model.examCentres.map((centre) => centre.slug)],
  ] as const) {
    assert.equal(new Set(slugs).size, slugs.length, `slugs repetidos en ${label}`);
    assert.ok(slugs.every((slug) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)), `slug inválido en ${label}`);
  }
  assert.equal(model.provinces.length, 52);
});

test('datos reales: los slugs de todas las autoescuelas (con y sin página) también son únicos', () => {
  const slugs = loadDataset().schools.map((school) => schoolSlug(school.code, school.name));
  assert.equal(new Set(slugs).size, slugs.length);
});

test('restoreEnye restaura la Ñ solo entre letras pegadas', () => {
  assert.equal(restoreEnye('MU/OZ'), 'MUÑOZ');
  assert.equal(restoreEnye('CORU/A'), 'CORUÑA');
  assert.equal(restoreEnye('A / B'), 'A / B');
});

test('displayName y schoolSlug restauran la Ñ', () => {
  assert.equal(displayName('MU/OZ'), 'Muñoz');
  assert.equal(displayName('CORU/A'), 'Coruña');
  assert.equal(displayName('VIRGEN DEL NI/O PERDIDO'), 'Virgen del Niño Perdido');
  assert.equal(displayName('A / B'), 'A / B');
  assert.equal(schoolSlug('Z0001', 'MU/OZ'), 'z0001-munoz');
  assert.equal(schoolSlug('Z0002', 'ESTOPI/AN'), 'z0002-estopinan');
});

test('displayName deja en mayúsculas las siglas societarias', () => {
  assert.equal(displayName('HERMANOS PEREZ SL'), 'Hermanos Perez SL');
  assert.equal(displayName('ORTIZ SC'), 'Ortiz SC');
  assert.equal(displayName('SA ROCA CB'), 'SA Roca CB');
  assert.equal(displayName('RUTA SLU'), 'Ruta SLU');
});

test('displayName con cadena vacía y separadores al principio o al final', () => {
  assert.equal(displayName(''), '');
  assert.equal(displayName(' DE LA VEGA '), ' De la Vega ');
  assert.equal(displayName('-SOL-'), '-Sol-');
});

test('findResult encuentra la prueba o devuelve undefined', () => {
  const results = [result(1, 1), result(2, 2, { licence: 'A2' })];
  assert.equal(findResult(results, { examType: HEADLINE.examType, licence: 'A2' })?.passed, 2);
  assert.equal(findResult(results, { examType: HEADLINE.examType, licence: 'C' }), undefined);
  assert.equal(findResult([], HEADLINE), undefined);
});

test('loadDataset devuelve siempre el mismo objeto (caché)', () => {
  assert.equal(loadDataset(), loadDataset());
});

test('una autoescuela sin resultados por provincia tiene province null', () => {
  const [school] = schoolsOf([{ ...schoolData('X1', 'SIN', {}), results: [result(30, 30)] }]);
  assert.equal(school.province, null);
});

test('rankSchools sin resultados no clasifica a nadie', () => {
  assert.deepEqual(rankSchools([], HEADLINE), []);
  const [school] = schoolsOf([schoolData('X1', 'VACIA', { Zaragoza: [] })]);
  assert.deepEqual(rankSchools([school], HEADLINE), []);
});

test('rankSchools usa los resultados de la provincia, no el total', () => {
  const model = buildSchoolsModel(
    dataset([
      schoolData('Z1', 'UNO', { Zaragoza: [result(30, 10)], Huesca: [result(0, 30)] }),
      schoolData('Z2', 'DOS', { Zaragoza: [result(20, 20)] }),
    ]),
  );
  const zaragoza = model.provinces.find((province) => province.name === 'Zaragoza');
  const ranked = rankSchools(zaragoza?.schools ?? [], HEADLINE);
  assert.deepEqual(ranked.map((entry) => [entry.school.code, entry.rate]), [['Z1', 0.75], ['Z2', 0.5]]);
});

test('centros con nombre distinto de la provincia y autoescuela en dos centros de una provincia', () => {
  const data = dataset([
    {
      ...schoolData('Z1', 'DOS CENTROS', {}),
      results: [result(40, 20)],
      byProvince: [{ province: 'Zaragoza', results: [result(40, 20)] }],
      byExamCentre: [
        { province: 'Zaragoza', name: 'Calatayud', results: [result(10, 10)] },
        { province: 'Zaragoza', name: 'Zaragoza', results: [result(30, 10)] },
      ],
    },
  ]);
  data.examCentres = [
    { province: 'Zaragoza', name: 'Calatayud', results: [result(10, 10)] },
    { province: 'Zaragoza', name: 'Zaragoza', results: [result(30, 10)] },
  ];
  const model = buildSchoolsModel(data);
  const calatayud = model.examCentres.find((centre) => centre.name === 'Calatayud');
  const capital = model.examCentres.find((centre) => centre.name === 'Zaragoza');
  assert.equal(calatayud?.slug, 'zaragoza-calatayud');
  assert.deepEqual(calatayud?.schools.map((school) => school.results[0].passed), [10]);
  assert.deepEqual(capital?.schools.map((school) => school.results[0].passed), [30]);
  assert.equal(model.provinces.find((province) => province.name === 'Zaragoza')?.schools.length, 1);
});

test('turno libre: código acabado en 0000 sin espacios y nombre TURNO LIBRE', () => {
  assert.equal(isFreeTurn('Z 0000', 'TURNO LIBRE'), true);
  assert.equal(isFreeTurn('AB0000', 'Turno Libre'), true);
  assert.equal(isFreeTurn('Z 0000', 'OTRA'), false);
  assert.equal(isFreeTurn('Z 0252', 'TURNO LIBRE'), false);
});

test('turno libre: sin página y fuera de la clasificación, pero dentro de la provincia', () => {
  const data = dataset([
    schoolData('Z 0000', 'TURNO LIBRE', { Zaragoza: [result(300, 300)] }),
    schoolData('Z 0001', 'REAL', { Zaragoza: [result(30, 30)] }),
  ]);
  const model = buildSchoolsModel(data);
  const free = model.schools.find((school) => school.code === 'Z 0000');
  assert.equal(free?.freeTurn, true);
  assert.equal(free?.hasPage, false);
  const zaragoza = model.provinces.find((province) => province.name === 'Zaragoza');
  assert.equal(zaragoza?.schools.length, 2);
  assert.deepEqual(rankSchools(zaragoza?.schools ?? [], HEADLINE).map((row) => row.school.code), ['Z 0001']);
});
