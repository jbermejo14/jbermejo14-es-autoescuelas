import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { formatExams, formatPercent } from '@/lib/format';
import type { MapCentre, MapOption } from '@/lib/mapData';
import { RATE_CLASS_COLORS, comparisonText, distanceText, rateClass } from '@/lib/mapView';
import { slugify } from '@/lib/slug';

/** Identificador de la ficha, para desplazar la página hasta ella. */
export const CENTRE_CARD_ID = 'map-centre-card';
const EMPTY_TEXT = 'Toca un centro del mapa para ver sus datos.';
const FEW_EXAMS_TEXT = 'Pocos exámenes: sin porcentaje';
const NO_EXAMS_TEXT = 'Este centro no tiene exámenes de esta prueba';

export interface NearbyCentre {
  centre: MapCentre;
  km: number;
}

export interface CentreCardProps {
  centre: MapCentre | null;
  option: MapOption;
  /** Media de la provincia en la prueba elegida (0–1), si hay exámenes suficientes. */
  provinceRate: number | null;
  /** Centros más cercanos tras « Cerca de mí »; vacío si no se ha usado. */
  nearby: NearbyCentre[];
  onSelect: (slug: string) => void;
}

function NearbyList({ nearby, onSelect }: Pick<CentreCardProps, 'nearby' | 'onSelect'>) {
  if (nearby.length === 0) return null;
  return (
    <div>
      <h3 className="font-bold mb-1">Centros más cercanos</h3>
      <ul>
        {nearby.map(({ centre, km }) => (
          <li key={centre.slug}>
            <button type="button" className="map-link-button" onClick={() => onSelect(centre.slug)}>
              {centre.name} ({distanceText(km)})
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SchoolsList({ centre, optionId }: { centre: MapCentre; optionId: string }) {
  const top = centre.stats[optionId]?.top ?? [];
  if (top.length === 0) return <p className="text-sm text-muted">Ninguna autoescuela llega a los exámenes mínimos en este centro.</p>;
  return (
    <div>
      <h3 className="font-bold mb-1">Autoescuelas con más aprobados</h3>
      <ol className="map-card-schools">
        {top.map((school) => (
          <li key={school.name}>
            {school.href === null ? (
              school.name
            ) : (
              <InternalLink href={school.href} className="map-link">
                {school.name}
              </InternalLink>
            )}
            <span className="text-muted">
              {' '}
              · {formatPercent(school.rate)} ({formatExams(school.exams)})
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Nombre y provincia; la provincia no se repite si el centro se llama igual. */
function CentreHeading({ centre }: { centre: MapCentre }) {
  return (
    <>
      <h2 className="text-xl font-bold">{centre.name}</h2>
      {slugify(centre.name) !== slugify(centre.province) && <p className="text-muted">{centre.province}</p>}
    </>
  );
}

function CentreDetails({ centre, option, provinceRate }: Pick<CentreCardProps, 'option' | 'provinceRate'> & { centre: MapCentre }) {
  const stat = centre.stats[option.id];
  const className = rateClass(stat?.rate ?? null, option.nationalRate);
  const swatch = className === 'few-exams' ? 'transparent' : RATE_CLASS_COLORS[className];
  return (
    <>
      <p className={stat?.rate == null ? "map-card-few" : "map-card-rate"}>
        <span className="map-legend-swatch" style={{ backgroundColor: swatch }} aria-hidden="true" />
        {stat?.rate == null ? FEW_EXAMS_TEXT : formatPercent(stat.rate)}
      </p>
      <p>{formatExams(stat?.exams ?? 0)}</p>
      {stat?.rate != null && <p>{comparisonText(stat.rate, option.nationalRate)}</p>}
      {provinceRate !== null && <p className="text-muted">Media de la provincia: {formatPercent(provinceRate)}</p>}
      <SchoolsList centre={centre} optionId={option.id} />
    </>
  );
}

function SelectedCentre({ centre, option, provinceRate }: Pick<CentreCardProps, 'option' | 'provinceRate'> & { centre: MapCentre }) {
  const hasExams = centre.stats[option.id] !== undefined;
  return (
    <>
      <CentreHeading centre={centre} />
      {hasExams ? <CentreDetails centre={centre} option={option} provinceRate={provinceRate} /> : <p>{NO_EXAMS_TEXT}</p>}
      <InternalLink href={centre.href} className="btn btn-secondary self-start">
        Ver todas las autoescuelas de este centro
      </InternalLink>
    </>
  );
}

/** Ficha del centro elegido (debajo de la leyenda: un popup de Leaflet taparía el mapa en móvil). */
export function CentreCard({ centre, option, provinceRate, nearby, onSelect }: CentreCardProps) {
  return (
    <section id={CENTRE_CARD_ID} aria-label="Ficha del centro de examen" aria-live="polite" className="card flex flex-col gap-2">
      {centre === null ? <p>{EMPTY_TEXT}</p> : <SelectedCentre centre={centre} option={option} provinceRate={provinceRate} />}
      <NearbyList nearby={nearby} onSelect={onSelect} />
    </section>
  );
}

