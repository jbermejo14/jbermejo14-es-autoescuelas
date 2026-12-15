import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { CentreCard } from '../components/CentreCard';
import type { MapCentre, MapOption } from '../lib/mapData';

const OPTION: MapOption = {
  id: 'b-practico',
  label: 'Práctico · B',
  key: { examType: 'PRUEBA CONDUCCIÓN', licence: 'B' },
  nationalRate: 0.5,
  nationalExams: 1000,
};

function cardCentre(name: string, province: string, withExams: boolean): MapCentre {
  return {
    slug: 'centro-de-prueba',
    name,
    province,
    provinceSlug: 'provincia-de-prueba',
    href: '/centro-examen/centro-de-prueba',
    lat: 40,
    lon: -3,
    stats: withExams ? { [OPTION.id]: { rate: 0.6, exams: 120, top: [{ name: 'Auto Uno', href: null, rate: 0.7, exams: 50 }] } } : {},
  };
}

function render(centre: MapCentre | null): string {
  return renderToStaticMarkup(<CentreCard centre={centre} option={OPTION} provinceRate={0.55} nearby={[]} onSelect={() => undefined} />);
}

test('la ficha de un centro sin exámenes de la prueba lo dice y no muestra cifras', () => {
  const html = render(cardCentre('Calatayud', 'Zaragoza', false));
  assert.ok(html.includes('Este centro no tiene exámenes de esta prueba'));
  assert.ok(!html.includes('map-card-rate'));
  assert.ok(!html.includes('Media de la provincia'));
  assert.ok(!html.includes('Autoescuelas con más aprobados'));
  assert.ok(html.includes('Ver todas las autoescuelas de este centro'));
});

test('la ficha no repite la provincia cuando el centro se llama igual', () => {
  const same = render(cardCentre('Zaragoza', 'Zaragoza', true));
  assert.equal((same.match(/Zaragoza/g) ?? []).length, 1);
  const different = render(cardCentre('Calatayud', 'Zaragoza', true));
  assert.ok(different.includes('<p class="text-muted">Zaragoza</p>'));
});

test('la ficha con exámenes muestra porcentaje, comparación y autoescuelas; sin selección, la invitación', () => {
  const html = render(cardCentre('Calatayud', 'Zaragoza', true));
  assert.ok(html.includes('10,0 puntos sobre la media nacional'));
  assert.ok(html.includes('Auto Uno'));
  assert.ok(render(null).includes('Toca un centro del mapa para ver sus datos'));
});
