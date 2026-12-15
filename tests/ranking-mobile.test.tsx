import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ProvinceRankingTableClient } from '../components/ProvinceRankingTableClient';
import { RankingTableClient } from '../components/RankingTableClient';

const SCHOOL_ROW = {
  code: 'Z-0001',
  slug: 'z-0001-auto-uno',
  displayName: 'Auto Uno',
  hasPage: true,
  rateFormatted: '61,0 %',
  examsFormatted: '1.234',
  exams: 1234,
  firstText: '52,0 %',
  firstRate: 0.52,
};

const PROVINCE_ROW = {
  slug: 'madrid',
  label: 'Madrid',
  practicalRate: 0.6,
  practicalRateFormatted: '60,0 %',
  practicalExams: 5000,
  practicalExamsFormatted: '5.000',
  practicalFirstShare: 0.5,
  practicalFirstFormatted: '50,0 %',
  theoryRate: 0.7,
  theoryRateFormatted: '70,0 %',
  schoolsCount: 10,
};

test('clasificación de autoescuelas: segunda línea de móvil y columnas secundarias marcadas', () => {
  const html = renderToStaticMarkup(
    <RankingTableClient rows={[SCHOOL_ROW]} scope="en la provincia" caption="Caption" noticeText="Aviso" dataNoticeId="datos" />,
  );
  assert.ok(html.includes('<span class="row-extra text-muted">1.234 exámenes · 52,0 % a la primera</span>'));
  assert.equal(html.match(/col-secondary/g)?.length, 4, 'Exámenes y A la primera, en cabecera y fila');
  assert.ok(html.includes('class="col-rate">61,0 %</td>'));
  assert.ok(html.includes('<abbr class="hdr-short" title="Posición">#</abbr>'));
});

test('clasificación de provincias: la segunda línea incluye el teórico y el porcentaje queda visible', () => {
  const html = renderToStaticMarkup(<ProvinceRankingTableClient rows={[PROVINCE_ROW]} />);
  assert.ok(html.includes('5.000 exámenes · 50,0 % a la primera · teórico 70,0 %'));
  assert.equal(html.match(/col-secondary/g)?.length, 6, 'tres columnas secundarias, en cabecera y fila');
  assert.ok(html.includes('col-rate font-mono font-bold">60,0 %</td>'));
});
