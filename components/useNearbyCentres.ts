'use client';

import { useCallback, useState } from 'react';
import type { NearbyCentre } from '@/components/CentreCard';
import type { MapCentre } from '@/lib/mapData';
import { NEARBY_COUNT, NEARBY_FAR_KM, nearestCentres } from '@/lib/mapView';

const GEOLOCATION_TIMEOUT_MS = 10_000;
const GEOLOCATION_DENIED = 1;
const SEARCHING_NOTICE = 'Buscando tu ubicación…';
const FAR_NOTICE = 'Tu ubicación está lejos de los centros de examen.';
const UNSUPPORTED_NOTICE = 'Tu navegador no permite obtener la ubicación.';
const DENIED_NOTICE = 'No has dado permiso para usar tu ubicación. Elige un centro en el mapa o en la lista.';
const FAILED_NOTICE = 'No se ha podido obtener tu ubicación. Elige un centro en el mapa o en la lista.';

/** Posición del visitante y sus centros más cercanos, ya calculados. */
export interface NearbyFound {
  lat: number;
  lon: number;
  closest: NearbyCentre[];
  /** `true` si el más cercano está a más de `NEARBY_FAR_KM`: se avisa y no se acerca el mapa. */
  far: boolean;
}

export interface NearbyCentresState {
  nearby: NearbyCentre[];
  /** Aviso breve en línea (buscando, permiso denegado, lejos…); `null` si no hay. */
  notice: string | null;
  /** `true` mientras el navegador busca la posición: el botón va deshabilitado. */
  locating: boolean;
  locate: () => void;
}

function failureNotice(error: GeolocationPositionError): string {
  return error.code === GEOLOCATION_DENIED ? DENIED_NOTICE : FAILED_NOTICE;
}

/**
 * Geolocalización de « Cerca de mí »: pide la posición al navegador (no sale del dispositivo), calcula
 * los centros más cercanos entre `candidates` y llama a `onFound` para que la pantalla actúe (punto del
 * usuario, selección y zoom).
 */
export function useNearbyCentres(candidates: readonly MapCentre[], onFound: (found: NearbyFound) => void): NearbyCentresState {
  const [nearby, setNearby] = useState<NearbyCentre[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const handlePosition = useCallback(
    (position: GeolocationPosition) => {
      const { latitude: lat, longitude: lon } = position.coords;
      const closest = nearestCentres(candidates, lat, lon, NEARBY_COUNT);
      if (closest.length === 0) {
        setLocating(false);
        setNotice(FAILED_NOTICE);
        return;
      }
      const far = closest[0].km > NEARBY_FAR_KM;
      setNearby(closest);
      setNotice(far ? FAR_NOTICE : null);
      setLocating(false);
      onFound({ lat, lon, closest, far });
    },
    [candidates, onFound],
  );

  const locate = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setNotice(UNSUPPORTED_NOTICE);
      return;
    }
    setLocating(true);
    setNotice(SEARCHING_NOTICE);
    navigator.geolocation.getCurrentPosition(
      handlePosition,
      (error) => {
        setLocating(false);
        setNotice(failureNotice(error));
      },
      { timeout: GEOLOCATION_TIMEOUT_MS },
    );
  }, [handlePosition]);

  return { nearby, notice, locating, locate };
}
