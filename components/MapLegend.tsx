import React from 'react';
import { LEGEND_CLASSES, RATE_CLASS_COLORS, RATE_CLASS_LABELS, nationalRateText, unlocatedNoticeText } from '@/lib/mapView';

const LESS_TEXT = 'Menos aprobados que la media';
const MORE_TEXT = 'Más';
const KEY_TEXT = 'Gris: cerca de la media (±3 puntos) · Hueco: pocos exámenes · Tamaño: nº de exámenes · Punto: municipio del centro';

export interface MapLegendProps {
  /** Media nacional (0–1) de la prueba elegida. */
  nationalRate: number;
  /** Proporción (0–1) de los exámenes de la prueba que son de centros sin ubicación en el mapa. */
  unlocatedShare: number;
}

/** Leyenda compacta bajo la ficha (no superpuesta, para no tapar el mapa en móvil). */
export function MapLegend({ nationalRate, unlocatedShare }: MapLegendProps) {
  return (
    <section aria-label="Leyenda del mapa" className="card map-legend">
      <div className="map-legend-scale">
        <span>{LESS_TEXT}</span>
        <ul className="map-legend-swatches">
          {LEGEND_CLASSES.map((className) => (
            <li key={className}>
              <span className="map-legend-swatch" style={{ backgroundColor: RATE_CLASS_COLORS[className] }} aria-hidden="true" />
              <span className="sr-only">{RATE_CLASS_LABELS[className]}</span>
            </li>
          ))}
        </ul>
        <span>{MORE_TEXT}</span>
      </div>
      <p className="text-sm">
        <strong>{nationalRateText(nationalRate)}</strong>. <span className="text-muted">{KEY_TEXT}</span>
      </p>
      {unlocatedShare > 0 && <p className="text-sm text-muted">{unlocatedNoticeText(unlocatedShare)}</p>}
    </section>
  );
}
