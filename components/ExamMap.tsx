'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import { CentreCard } from '@/components/CentreCard';
import { CentreRanking } from '@/components/CentreRanking';
import { MapControls } from '@/components/MapControls';
import { MapLegend } from '@/components/MapLegend';
import { useNearbyCentres } from '@/components/useNearbyCentres';
import type { NearbyFound } from '@/components/useNearbyCentres';
import type { MapData, MapOption } from '@/lib/mapData';
import { applyInitialView, createMap, createScene, drawMarkers, fitUserAndCentre, placeUserMarker, setSelection } from '@/lib/mapScene';
import type { LeafletModule, MapScene } from '@/lib/mapScene';
import { MAP_CANARIAS_BOUNDS, MAP_PENINSULA_BOUNDS, buildMapSearch, parseMapSearch, rankingRows, unlocatedExamsShare } from '@/lib/mapView';
import { MAP_DATA_PATH } from '@/lib/routes';
import { assetPath } from '@/lib/site';

const MAP_DATA_URL = assetPath(MAP_DATA_PATH);
const MAP_REGION_LABEL =
  'Mapa de los centros de examen de la DGT coloreados por su porcentaje de aprobados. La lista de centros que hay debajo ofrece los mismos datos en texto.';
const LAZY_ROOT_MARGIN = '200px';
// Con « reducir movimiento » activado en el sistema, el desplazamiento al mapa es instantáneo.
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Descarga los datos del mapa. Lanza Error si la respuesta no es correcta. */
async function fetchMapData(): Promise<MapData> {
  const response = await fetch(MAP_DATA_URL);
  if (!response.ok) throw new Error(`No se pudieron cargar los datos del mapa (HTTP ${response.status}).`);
  return (await response.json()) as MapData;
}

/** true cuando el elemento entra (casi) en pantalla por primera vez; sin IntersectionObserver, de inmediato. */
function useVisibleOnce(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (element === null || visible) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true);
      },
      { rootMargin: LAZY_ROOT_MARGIN },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, visible]);
  return visible;
}

interface MapAssets {
  data: MapData | null;
  leaflet: LeafletModule | null;
  status: LoadStatus;
}

/** Carga datos y Leaflet (con su CSS) cuando `enabled` pasa a true. */
function useMapAssets(enabled: boolean): MapAssets {
  const [assets, setAssets] = useState<MapAssets>({ data: null, leaflet: null, status: 'idle' });
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setAssets({ data: null, leaflet: null, status: 'loading' });
    Promise.all([fetchMapData(), import('leaflet'), import('leaflet/dist/leaflet.css')])
      .then(([data, leaflet]) => {
        if (!cancelled) setAssets({ data, leaflet, status: 'ready' });
      })
      .catch((error: unknown) => {
        console.error('Error al cargar el mapa', error);
        if (!cancelled) setAssets({ data: null, leaflet: null, status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return assets;
}

function optionById(options: MapOption[], id: string | null): MapOption {
  return options.find((option) => option.id === id) ?? options[0];
}

function writeUrl(optionId: string | null, centreSlug: string | null): void {
  window.history.replaceState(null, '', `${window.location.pathname}${buildMapSearch({ prueba: optionId, centro: centreSlug })}`);
}

/**
 * Lleva el borde superior del mapa al borde superior de la pantalla (donde empieza la barra de navegación fija).
 * Así, en móvil, el mapa y el porcentaje de la ficha, que va justo debajo, se ven a la vez.
 */
function scrollMapToTop(frame: HTMLElement | null): void {
  if (frame === null) return;
  const top = frame.getBoundingClientRect().top + window.scrollY;
  const behavior = window.matchMedia(REDUCED_MOTION_QUERY).matches ? 'auto' : 'smooth';
  window.scrollTo({ top, behavior });
}

export interface ExamMapProps {
  /** Lista de centros ya renderizada en el servidor con la prueba por defecto: se ve sin JavaScript. */
  defaultRanking: ReactNode;
}

/**
 * Mapa de aprobados por centro de examen. Carga los datos y Leaflet cuando entra en pantalla; hasta
 * entonces reserva su altura final. El estado (prueba y centro) se refleja en la URL.
 */
export function ExamMap({ defaultRanking }: ExamMapProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<MapScene | null>(null);
  const scrollPendingRef = useRef(false);
  const userActionRef = useRef(false);
  const visible = useVisibleOnce(wrapperRef);
  const { data, leaflet, status } = useMapAssets(visible);
  const [optionId, setOptionId] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const option = data === null ? null : optionById(data.options, optionId);

  // Elegir un centro (clic, ficha o « Cerca de mí ») es una acción del visitante: se refleja en la URL y se muestra la ficha.
  const selectFromUser = useCallback((slug: string) => {
    userActionRef.current = true;
    scrollPendingRef.current = true;
    setSelectedSlug(slug);
  }, []);

  // « Cerca de mí » solo ofrece centros con exámenes de la prueba elegida.
  const candidates = useMemo(
    () => (data === null || option === null ? [] : data.centres.filter((centre) => centre.stats[option.id] !== undefined)),
    [data, option],
  );
  const showFound = useCallback(
    ({ lat, lon, closest, far }: NearbyFound) => {
      const scene = sceneRef.current;
      if (scene === null || leaflet === null) return;
      placeUserMarker(leaflet, scene, lat, lon);
      selectFromUser(closest[0].centre.slug);
      if (!far) fitUserAndCentre(scene.map, closest[0].centre, lat, lon);
    },
    [leaflet, selectFromUser],
  );
  const { nearby, notice, locating, locate } = useNearbyCentres(candidates, showFound);

  // Crea el mapa y los marcadores una sola vez, cuando hay datos y Leaflet.
  useEffect(() => {
    if (data === null || leaflet === null || containerRef.current === null) return;
    const url = parseMapSearch(window.location.search);
    const map = createMap(leaflet, containerRef.current, () => map.scrollWheelZoom.enable(), () => map.scrollWheelZoom.disable());
    sceneRef.current = createScene(leaflet, map, data.centres, selectFromUser);
    applyInitialView(map, data, url);
    setOptionId(optionById(data.options, url.prueba).id);
    setSelectedSlug(data.centres.some((centre) => centre.slug === url.centro) ? url.centro : null);
    return () => {
      map.remove();
      sceneRef.current = null;
    };
  }, [data, leaflet, selectFromUser]);

  // Dibuja los marcadores al cambiar la prueba; después (el orden importa) resalta el centro elegido.
  useEffect(() => {
    if (data !== null && option !== null && sceneRef.current !== null && optionId !== null) drawMarkers(sceneRef.current, data.centres, option);
  }, [data, option, optionId]);

  useEffect(() => {
    if (sceneRef.current !== null) setSelection(sceneRef.current, selectedSlug);
    if (selectedSlug === null || !scrollPendingRef.current) return;
    scrollPendingRef.current = false;
    scrollMapToTop(frameRef.current);
  }, [data, selectedSlug]);

  // La URL solo cambia tras una acción del visitante: al cargar se respetan los parámetros recibidos (p. ej. ?provincia=).
  useEffect(() => {
    if (userActionRef.current && optionId !== null) writeUrl(optionId, selectedSlug);
  }, [optionId, selectedSlug]);

  const changeOption = (id: string) => {
    userActionRef.current = true;
    setOptionId(id);
  };
  const fitZone = (bounds: [[number, number], [number, number]]) => sceneRef.current?.map.fitBounds(bounds);

  const ready = data !== null && option !== null && optionId !== null;
  const selectedCentre = data?.centres.find((centre) => centre.slug === selectedSlug) ?? null;
  const provinceRate =
    selectedCentre === null || option === null ? null : (data?.provinces.find((p) => p.slug === selectedCentre.provinceSlug)?.rates[option.id] ?? null);

  return (
    <div ref={wrapperRef} className="flex flex-col gap-4">
      {data !== null && option !== null && (
        <MapControls
          options={data.options}
          optionId={option.id}
          onOptionChange={changeOption}
          onLocate={locate}
          onPeninsula={() => fitZone(MAP_PENINSULA_BOUNDS)}
          onCanarias={() => fitZone(MAP_CANARIAS_BOUNDS)}
          locating={locating}
          notice={notice}
        />
      )}
      <div ref={frameRef} className="map-frame" role="region" aria-label={MAP_REGION_LABEL}>
        <div ref={containerRef} className="map-canvas" style={{ visibility: status === 'ready' ? 'visible' : 'hidden' }} />
        {status !== 'ready' && (
          <p className="map-frame-status text-muted" role="status">
            {status === 'error' ? (
              <>
                No se pudo cargar el mapa. Consulta la <a href="#centre-ranking-title">lista de centros</a>.
              </>
            ) : (
              'Cargando mapa…'
            )}
          </p>
        )}
      </div>
      {data !== null && option !== null && (
        <>
          <CentreCard centre={selectedCentre} option={option} provinceRate={provinceRate} nearby={nearby} onSelect={selectFromUser} />
          <MapLegend nationalRate={option.nationalRate} unlocatedShare={unlocatedExamsShare(data.centres, data.unlocated, option.id)} />
        </>
      )}
      {ready ? <CentreRanking rows={rankingRows(data.centres, option.id, data.unlocated)} optionLabel={option.label} /> : defaultRanking}
    </div>
  );
}
