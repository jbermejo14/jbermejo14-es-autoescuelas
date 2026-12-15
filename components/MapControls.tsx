import React from 'react';
import type { MapOption } from '@/lib/mapData';

const TEST_SELECT_ID = 'map-test-select';
const LOCATE_TITLE = 'Usa la ubicación de tu dispositivo para buscar el centro más cercano. La posición no sale de tu dispositivo.';

export interface MapControlsProps {
  options: MapOption[];
  optionId: string;
  onOptionChange: (optionId: string) => void;
  onLocate: () => void;
  onPeninsula: () => void;
  onCanarias: () => void;
  /** Aviso breve en línea (permiso denegado, sin ubicación…); `null` si no hay. */
  notice: string | null;
}

/** Controles sobre el mapa: prueba, « Cerca de mí » y zonas. */
export function MapControls({ options, optionId, onOptionChange, onLocate, onPeninsula, onCanarias, notice }: MapControlsProps) {
  return (
    <div className="map-controls">
      <div className="map-controls-test">
        <label htmlFor={TEST_SELECT_ID} className="form-label">
          Prueba
        </label>
        <select id={TEST_SELECT_ID} className="form-control" value={optionId} onChange={(event) => onOptionChange(event.target.value)}>
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
      <div className="map-controls-buttons">
        <button type="button" className="btn btn-secondary" title={LOCATE_TITLE} onClick={onLocate}>
          Cerca de mí
        </button>
        <button type="button" className="btn btn-secondary" onClick={onPeninsula}>
          Península
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCanarias}>
          Canarias
        </button>
      </div>
      {notice !== null && (
        <p className="map-controls-notice text-sm text-muted" role="status">
          {notice}
        </p>
      )}
    </div>
  );
}
