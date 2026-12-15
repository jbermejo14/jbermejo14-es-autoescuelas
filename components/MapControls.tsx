import React from 'react';
import type { MapOption } from '@/lib/mapData';

const TEST_SELECT_ID = 'map-test-select';
const LOCATE_TITLE = 'Usa la ubicación de tu dispositivo para buscar el centro más cercano. La posición no sale de tu dispositivo.';
const ZONES_LABEL = 'Zona del mapa';

export interface MapControlsProps {
  options: MapOption[];
  optionId: string;
  onOptionChange: (optionId: string) => void;
  onLocate: () => void;
  onPeninsula: () => void;
  onCanarias: () => void;
  /** `true` mientras se busca la ubicación: el botón « Cerca de mí » va deshabilitado. */
  locating: boolean;
  /** Aviso breve en línea (buscando, permiso denegado, lejos…); `null` si no hay. */
  notice: string | null;
}

/** Controles sobre el mapa: prueba, « Cerca de mí » y zonas (grupo segmentado Península | Canarias). */
export function MapControls({ options, optionId, onOptionChange, onLocate, onPeninsula, onCanarias, locating, notice }: MapControlsProps) {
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
        <button type="button" className="btn map-btn-primary" title={LOCATE_TITLE} disabled={locating} onClick={onLocate}>
          Cerca de mí
        </button>
        <div className="map-segmented" role="group" aria-label={ZONES_LABEL}>
          <button type="button" className="btn btn-secondary" onClick={onPeninsula}>
            Península
          </button>
          <button type="button" className="btn btn-secondary" onClick={onCanarias}>
            Canarias
          </button>
        </div>
      </div>
      {/* Siempre montado: los lectores de pantalla anuncian los cambios de una región ya existente. */}
      <p className="map-controls-notice text-sm text-muted" role="status">
        {notice}
      </p>
    </div>
  );
}
