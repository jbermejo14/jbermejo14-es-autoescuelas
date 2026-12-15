'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode, RefObject } from 'react';
import type { CircleMarker, Map as LeafletMap, LayerGroup, LatLngBoundsExpression } from 'leaflet';
import { CENTRE_CARD_ID, CentreCard } from '@/components/CentreCard';
import type { NearbyCentre } from '@/components/CentreCard';
import { CentreRanking } from '@/components/CentreRanking';
import { MapControls } from '@/components/MapControls';
import { MapLegend } from '@/components/MapLegend';
import type { MapCentre, MapData, MapOption } from '@/lib/mapData';
import {
  MAP_CANARIAS_BOUNDS,
  MAP_CANVAS_TOLERANCE,
  MAP_CENTRE_ZOOM,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  MAP_PENINSULA_BOUNDS,
  NEARBY_COUNT,
  USER_POSITION_COLOR,
  buildMapSearch,
  markerRadius,
  markerStyle,
  nearestCentres,
  parseMapSearch,
  rankingRows,
  rateClass,
  tooltipText,
} from '@/lib/mapView';
import type { MapUrlState } from '@/lib/mapView';
import { MAP_DATA_PATH } from '@/lib/routes';
import { assetPath } from '@/lib/site';

type LeafletModule = typeof import('leaflet');

/** Dirección de los datos del mapa: es un fichero de esta misma web. */
export const MAP_DATA_URL = assetPath(MAP_DATA_PATH);
const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const MAP_REGION_LABEL =
  'Mapa de los centros de examen de la DGT coloreados por su porcentaje de aprobados. La lista de centros que hay debajo ofrece los mismos datos en texto.';
const FIT_PADDING: [number, number] = [20, 20];
const NEARBY_MAX_ZOOM = 11;
const GEOLOCATION_TIMEOUT_MS = 10_000;
const LAZY_ROOT_MARGIN = '200px';
const DESKTOP_QUERY = '(min-width: 768px)';
const HOVER_QUERY = '(hover: hover)';
const GEOLOCATION_DENIED = 1;

type LoadStatus = 'idle' | 'loading' | 'ready' | 'error';

/** Descarga los datos del mapa. Lanza Error si la respuesta no es correcta. */
export async function examMapFetchData(): Promise<MapData> {
  const response = await fetch(MAP_DATA_URL);
  if (!response.ok) throw new Error(`No se pudieron cargar los datos del mapa (HTTP ${response.status}).`);
  return (await response.json()) as MapData;
}

/** Marcadores y capas de un mapa ya creado. */
interface MapScene {
  map: LeafletMap;
  group: LayerGroup;
  markers: Map<string, CircleMarker>;
  userMarker: CircleMarker | null;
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
    Promise.all([examMapFetchData(), import('leaflet'), import('leaflet/dist/leaflet.css')])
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

function boundsOfCentres(centres: MapCentre[]): LatLngBoundsExpression {
  return centres.map((centre): [number, number] => [centre.lat, centre.lon]);
}

function markerRadiusOf(centre: MapCentre, option: MapOption, maxExams: number): number {
  return markerRadius(centre.stats[option.id]?.exams ?? 0, maxExams);
}

function maxExamsOf(centres: MapCentre[], option: MapOption): number {
  return Math.max(0, ...centres.map((centre) => centre.stats[option.id]?.exams ?? 0));
}

/** Crea el mapa de Leaflet con sus teselas y atribución. */
function createMap(L: LeafletModule, container: HTMLElement, onActivate: () => void, onDeactivate: () => void): LeafletMap {
  const map = L.map(container, {
    minZoom: MAP_MIN_ZOOM,
    maxZoom: MAP_MAX_ZOOM,
    scrollWheelZoom: false,
    renderer: L.canvas({ tolerance: MAP_CANVAS_TOLERANCE }),
  });
  L.tileLayer(TILE_URL, { attribution: TILE_ATTRIBUTION, maxZoom: MAP_MAX_ZOOM }).addTo(map);
  map.attributionControl.setPrefix(false);
  // La rueda solo mueve el mapa tras hacer clic en él: así no atrapa el scroll de la página.
  map.on('click', onActivate);
  map.on('mouseout', onDeactivate);
  return map;
}

/** Crea un marcador por centro; el clic llama a `onSelect` con el slug. */
function createMarkers(L: LeafletModule, map: LeafletMap, centres: MapCentre[], onSelect: (slug: string) => void): MapScene {
  const group = L.layerGroup().addTo(map);
  const hasHover = window.matchMedia(HOVER_QUERY).matches;
  const markers = new Map<string, CircleMarker>();
  for (const centre of centres) {
    const marker = L.circleMarker([centre.lat, centre.lon]);
    if (hasHover) marker.bindTooltip('', { direction: 'top', sticky: true });
    marker.on('click', () => onSelect(centre.slug));
    markers.set(centre.slug, marker);
  }
  return { map, group, markers, userMarker: null };
}

/** Pone a cada marcador el estilo y el tooltip de la prueba elegida y dibuja los grandes debajo de los pequeños. */
function restyleMarkers(scene: MapScene, centres: MapCentre[], option: MapOption, selectedSlug: string | null): void {
  const maxExams = maxExamsOf(centres, option);
  const drawn = centres
    .filter((centre) => centre.stats[option.id] !== undefined)
    .map((centre) => ({ centre, radius: markerRadiusOf(centre, option, maxExams) }))
    .sort((a, b) => b.radius - a.radius);
  scene.group.clearLayers();
  for (const { centre, radius } of drawn) {
    const marker = scene.markers.get(centre.slug);
    if (marker === undefined) continue;
    const rate = centre.stats[option.id].rate;
    marker.setStyle(markerStyle(rateClass(rate, option.nationalRate), radius, centre.slug === selectedSlug));
    marker.setRadius(radius);
    marker.setTooltipContent(tooltipText(centre.name, rate));
    scene.group.addLayer(marker);
  }
  const selected = selectedSlug === null ? undefined : scene.markers.get(selectedSlug);
  if (selected !== undefined && scene.group.hasLayer(selected)) selected.bringToFront();
}

function placeUserMarker(L: LeafletModule, scene: MapScene, lat: number, lon: number): void {
  scene.userMarker?.remove();
  scene.userMarker = L.circleMarker([lat, lon], {
    radius: 8,
    color: '#ffffff',
    weight: 2,
    fillColor: USER_POSITION_COLOR,
    fillOpacity: 1,
  }).addTo(scene.map);
}

/** Vista inicial: centro de la URL, provincia de la URL o la península. */
function applyInitialView(scene: MapScene, data: MapData, url: MapUrlState): void {
  const centre = data.centres.find((candidate) => candidate.slug === url.centro);
  if (centre !== undefined) {
    scene.map.setView([centre.lat, centre.lon], MAP_CENTRE_ZOOM);
    return;
  }
  const inProvince = data.centres.filter((candidate) => candidate.provinceSlug === url.provincia);
  if (inProvince.length > 0) scene.map.fitBounds(boundsOfCentres(inProvince), { padding: FIT_PADDING, maxZoom: MAP_CENTRE_ZOOM });
  else scene.map.fitBounds(MAP_PENINSULA_BOUNDS);
}

function writeUrl(optionId: string | null, centreSlug: string | null): void {
  window.history.replaceState(null, '', `${window.location.pathname}${buildMapSearch({ prueba: optionId, centro: centreSlug })}`);
}

function geolocationMessage(error: GeolocationPositionError): string {
  return error.code === GEOLOCATION_DENIED
    ? 'No has dado permiso para usar tu ubicación. Elige un centro en el mapa o en la lista.'
    : 'No se ha podido obtener tu ubicación. Elige un centro en el mapa o en la lista.';
}

/** Desplaza la página hasta la ficha solo en móvil y si no se ve entera. */
function scrollCardIntoView(): void {
  if (window.matchMedia(DESKTOP_QUERY).matches) return;
  const card = document.getElementById(CENTRE_CARD_ID);
  if (card === null) return;
  const { top, bottom } = card.getBoundingClientRect();
  if (top < 0 || bottom > window.innerHeight) card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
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
  const sceneRef = useRef<MapScene | null>(null);
  const scrollPendingRef = useRef(false);
  const userActionRef = useRef(false);
  const visible = useVisibleOnce(wrapperRef);
  const { data, leaflet, status } = useMapAssets(visible);
  const [optionId, setOptionId] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [nearby, setNearby] = useState<NearbyCentre[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const option = data === null ? null : optionById(data.options, optionId);

  // Elegir un centro (clic, ficha o « Cerca de mí ») es una acción del visitante: se refleja en la URL y se muestra la ficha.
  const selectFromUser = useCallback((slug: string) => {
    userActionRef.current = true;
    scrollPendingRef.current = true;
    setSelectedSlug(slug);
  }, []);

  // Crea el mapa y los marcadores una sola vez, cuando hay datos y Leaflet.
  useEffect(() => {
    if (data === null || leaflet === null || containerRef.current === null) return;
    const url = parseMapSearch(window.location.search);
    const map = createMap(leaflet, containerRef.current, () => map.scrollWheelZoom.enable(), () => map.scrollWheelZoom.disable());
    const scene = createMarkers(leaflet, map, data.centres, selectFromUser);
    sceneRef.current = scene;
    applyInitialView(scene, data, url);
    setOptionId(optionById(data.options, url.prueba).id);
    setSelectedSlug(data.centres.some((centre) => centre.slug === url.centro) ? url.centro : null);
    return () => {
      map.remove();
      sceneRef.current = null;
    };
  }, [data, leaflet, selectFromUser]);

  // Repinta los marcadores al cambiar la prueba o el centro elegido.
  useEffect(() => {
    if (data === null || option === null || sceneRef.current === null || optionId === null) return;
    restyleMarkers(sceneRef.current, data.centres, option, selectedSlug);
  }, [data, option, optionId, selectedSlug]);

  useEffect(() => {
    if (selectedSlug === null || !scrollPendingRef.current) return;
    scrollPendingRef.current = false;
    scrollCardIntoView();
  }, [selectedSlug]);

  // La URL solo cambia tras una acción del visitante: al cargar se respetan los parámetros recibidos (p. ej. ?provincia=).
  useEffect(() => {
    if (userActionRef.current && optionId !== null) writeUrl(optionId, selectedSlug);
  }, [optionId, selectedSlug]);

  const changeOption = (id: string) => {
    userActionRef.current = true;
    setOptionId(id);
  };

  const fitZone = (bounds: [[number, number], [number, number]]) => {
    sceneRef.current?.map.fitBounds(bounds);
  };

  const locate = () => {
    if (data === null || leaflet === null || sceneRef.current === null) return;
    if (!('geolocation' in navigator)) {
      setNotice('Tu navegador no permite obtener la ubicación.');
      return;
    }
    setNotice(null);
    navigator.geolocation.getCurrentPosition(
      (position) => showNearby(position.coords.latitude, position.coords.longitude),
      (error) => setNotice(geolocationMessage(error)),
      { timeout: GEOLOCATION_TIMEOUT_MS },
    );
  };

  const showNearby = (lat: number, lon: number) => {
    const scene = sceneRef.current;
    if (data === null || leaflet === null || scene === null) return;
    const closest = nearestCentres(data.centres, lat, lon, NEARBY_COUNT);
    placeUserMarker(leaflet, scene, lat, lon);
    setNearby(closest);
    selectFromUser(closest[0].centre.slug);
    const bounds: [number, number][] = [[closest[0].centre.lat, closest[0].centre.lon], [lat, lon]];
    scene.map.fitBounds(bounds, { padding: FIT_PADDING, maxZoom: NEARBY_MAX_ZOOM });
  };

  const selectedCentre = data?.centres.find((centre) => centre.slug === selectedSlug) ?? null;
  const provinceRate =
    selectedCentre === null || option === null
      ? null
      : (data?.provinces.find((province) => province.slug === selectedCentre.provinceSlug)?.rates[option.id] ?? null);
  const ranking =
    data !== null && option !== null && optionId !== null ? (
      <CentreRanking rows={rankingRows(data.centres, option.id)} optionLabel={option.label} />
    ) : (
      defaultRanking
    );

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
          notice={notice}
        />
      )}
      <div className="map-frame" role="region" aria-label={MAP_REGION_LABEL}>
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
          <MapLegend nationalRate={option.nationalRate} />
          <CentreCard centre={selectedCentre} option={option} provinceRate={provinceRate} nearby={nearby} onSelect={selectFromUser} />
        </>
      )}
      {ranking}
    </div>
  );
}
