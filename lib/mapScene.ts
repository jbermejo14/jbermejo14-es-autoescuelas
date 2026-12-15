// Escena Leaflet del mapa: crea el mapa, dibuja y reestiliza los marcadores y mueve la vista. Solo se
// importan tipos de Leaflet: el módulo llega por parámetro (`L`) tras cargarlo con `import()`, así que
// este fichero se puede importar en pruebas de servidor sin cargar Leaflet (que necesita `window`).
import type { CircleMarker, LatLngBoundsExpression, LayerGroup, Map as LeafletMap } from 'leaflet';
import type { MapCentre, MapData, MapOption } from './mapData';
import {
  MAP_CANVAS_TOLERANCE,
  MAP_CENTRE_ZOOM,
  MAP_MAX_ZOOM,
  MAP_MIN_ZOOM,
  MAP_PENINSULA_BOUNDS,
  MARKER_OUTLINE_COLOR,
  USER_POSITION_COLOR,
  USER_POSITION_FILL_OPACITY,
  USER_POSITION_RADIUS,
  USER_POSITION_WEIGHT,
  markerRadius,
  markerStyle,
  markerZoomFactor,
  rateClass,
  tooltipText,
} from './mapView';
import type { MapUrlState, RateClass } from './mapView';

export type LeafletModule = typeof import('leaflet');

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const TILE_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
// Con pasos de zoom de 0,25 `fitBounds` llena el ancho de la península en vez de quedarse en un zoom entero.
const ZOOM_SNAP = 0.25;
const FIT_PADDING: [number, number] = [20, 20];
const NEARBY_MAX_ZOOM = 11;
const HOVER_QUERY = '(hover: hover)';

/** Lo que hace falta para repintar un marcador sin recalcularlo todo. */
interface MarkerState {
  className: RateClass;
  /** Radio según los exámenes, sin el factor del zoom. */
  baseRadius: number;
}

/** Marcadores y capas de un mapa ya creado. */
export interface MapScene {
  map: LeafletMap;
  group: LayerGroup;
  markers: Map<string, CircleMarker>;
  /** Solo los centros dibujados con la prueba actual. */
  states: Map<string, MarkerState>;
  userMarker: CircleMarker | null;
  selectedSlug: string | null;
}

/** Crea el mapa de Leaflet con sus teselas y atribución. */
export function createMap(L: LeafletModule, container: HTMLElement, onActivate: () => void, onDeactivate: () => void): LeafletMap {
  const map = L.map(container, {
    minZoom: MAP_MIN_ZOOM,
    maxZoom: MAP_MAX_ZOOM,
    zoomSnap: ZOOM_SNAP,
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

function styleMarker(scene: MapScene, slug: string): void {
  const state = scene.states.get(slug);
  const marker = scene.markers.get(slug);
  if (state === undefined || marker === undefined) return;
  const radius = state.baseRadius * markerZoomFactor(scene.map.getZoom());
  marker.setStyle(markerStyle(state.className, radius, slug === scene.selectedSlug));
}

function bringOverlaysToFront(scene: MapScene): void {
  const selected = scene.selectedSlug === null ? undefined : scene.markers.get(scene.selectedSlug);
  if (selected !== undefined && scene.group.hasLayer(selected)) selected.bringToFront();
  scene.userMarker?.bringToFront();
}

/** Crea un marcador por centro (sin dibujarlo aún); el clic llama a `onSelect` con el slug. */
export function createScene(L: LeafletModule, map: LeafletMap, centres: readonly MapCentre[], onSelect: (slug: string) => void): MapScene {
  const hasHover = window.matchMedia(HOVER_QUERY).matches;
  const markers = new Map<string, CircleMarker>();
  for (const centre of centres) {
    const marker = L.circleMarker([centre.lat, centre.lon]);
    if (hasHover) marker.bindTooltip('', { direction: 'top', sticky: true });
    marker.on('click', () => onSelect(centre.slug));
    markers.set(centre.slug, marker);
  }
  const scene: MapScene = { map, group: L.layerGroup().addTo(map), markers, states: new Map(), userMarker: null, selectedSlug: null };
  map.on('zoomend', () => scene.states.forEach((_state, slug) => styleMarker(scene, slug)));
  return scene;
}

function maxExamsOf(centres: readonly MapCentre[], option: MapOption): number {
  return Math.max(0, ...centres.map((centre) => centre.stats[option.id]?.exams ?? 0));
}

/**
 * Dibuja los centros con exámenes de la prueba elegida (los sin exámenes no se dibujan) con su estilo y
 * tooltip. Los de pocos exámenes van al fondo y, entre los demás, los grandes debajo de los pequeños: así un
 * centro sin porcentaje (Móstoles, 1 examen) no se queda el toque de uno grande que tiene encima (Madrid).
 */
export function drawMarkers(scene: MapScene, centres: readonly MapCentre[], option: MapOption): void {
  const maxExams = maxExamsOf(centres, option);
  const drawn = centres
    .filter((centre) => centre.stats[option.id] !== undefined)
    .map((centre) => ({
      centre,
      baseRadius: markerRadius(centre.stats[option.id].exams, maxExams),
      fewExams: centre.stats[option.id].rate === null,
    }))
    .sort((a, b) => Number(b.fewExams) - Number(a.fewExams) || b.baseRadius - a.baseRadius);
  scene.group.clearLayers();
  scene.states.clear();
  for (const { centre, baseRadius } of drawn) {
    const rate = centre.stats[option.id].rate;
    scene.states.set(centre.slug, { className: rateClass(rate, option.nationalRate), baseRadius });
    styleMarker(scene, centre.slug);
    scene.markers.get(centre.slug)?.setTooltipContent(tooltipText(centre.name, rate));
    scene.group.addLayer(scene.markers.get(centre.slug) as CircleMarker);
  }
  bringOverlaysToFront(scene);
}

/** Cambia el centro resaltado: solo reestiliza el anterior y el nuevo. */
export function setSelection(scene: MapScene, slug: string | null): void {
  const previous = scene.selectedSlug;
  scene.selectedSlug = slug;
  if (previous !== null) styleMarker(scene, previous);
  if (slug !== null) styleMarker(scene, slug);
  bringOverlaysToFront(scene);
}

/** Pone el punto azul del visitante (siempre encima y sin capturar toques). */
export function placeUserMarker(L: LeafletModule, scene: MapScene, lat: number, lon: number): void {
  scene.userMarker?.remove();
  scene.userMarker = L.circleMarker([lat, lon], {
    radius: USER_POSITION_RADIUS,
    color: MARKER_OUTLINE_COLOR,
    weight: USER_POSITION_WEIGHT,
    fillColor: USER_POSITION_COLOR,
    fillOpacity: USER_POSITION_FILL_OPACITY,
    interactive: false,
  }).addTo(scene.map);
  scene.userMarker.bringToFront();
}

function boundsOfPoints(points: readonly { lat: number; lon: number }[]): LatLngBoundsExpression {
  return points.map((point): [number, number] => [point.lat, point.lon]);
}

/** Vista inicial: centro de la URL, provincia de la URL o la península. */
export function applyInitialView(map: LeafletMap, data: MapData, url: MapUrlState): void {
  const centre = data.centres.find((candidate) => candidate.slug === url.centro);
  if (centre !== undefined) {
    map.setView([centre.lat, centre.lon], MAP_CENTRE_ZOOM);
    return;
  }
  const inProvince = data.centres.filter((candidate) => candidate.provinceSlug === url.provincia);
  if (inProvince.length > 0) map.fitBounds(boundsOfPoints(inProvince), { padding: FIT_PADDING, maxZoom: MAP_CENTRE_ZOOM });
  else map.fitBounds(MAP_PENINSULA_BOUNDS);
}

/** Encaja el mapa en el visitante y su centro más cercano. */
export function fitUserAndCentre(map: LeafletMap, centre: MapCentre, lat: number, lon: number): void {
  map.fitBounds(boundsOfPoints([centre, { lat, lon }]), { padding: FIT_PADDING, maxZoom: NEARBY_MAX_ZOOM });
}
