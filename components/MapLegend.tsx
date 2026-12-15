import React from 'react';
import { LEGEND_CLASSES, RATE_CLASS_COLORS, RATE_CLASS_LABELS, FEW_EXAMS_STROKE_COLOR, nationalRateText } from '@/lib/mapView';

export interface MapLegendProps {
  /** Media nacional (0–1) de la prueba elegida. */
  nationalRate: number;
}

/** Leyenda bajo el mapa (no superpuesta, para no tapar el mapa en móvil). */
export function MapLegend({ nationalRate }: MapLegendProps) {
  return (
    <section aria-label="Leyenda del mapa" className="card map-legend">
      <p className="font-bold">{nationalRateText(nationalRate)}</p>
      <ul className="map-legend-list">
        {LEGEND_CLASSES.map((className) => (
          <li key={className}>
            <span className="map-legend-swatch" style={{ backgroundColor: RATE_CLASS_COLORS[className] }} aria-hidden="true" />
            {RATE_CLASS_LABELS[className]}
          </li>
        ))}
        <li>
          <span className="map-legend-swatch map-legend-swatch-empty" style={{ borderColor: FEW_EXAMS_STROKE_COLOR }} aria-hidden="true" />
          {RATE_CLASS_LABELS['few-exams']}
        </li>
      </ul>
      <p className="text-sm text-muted">
        Tamaño del círculo: número de exámenes. Ubicación aproximada: el punto es el municipio del centro, no su dirección exacta.
      </p>
    </section>
  );
}
