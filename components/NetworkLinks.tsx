import React from 'react';
import { getNetworkLinks, getNetworkSections } from '@/lib/network';
import { BASE_PATH } from '@/lib/site';

const NETWORK_LINKS_HEADING = 'En Ododex también';
const NETWORK_FOOTER_LABEL = 'Otras webs de Ododex';
const NETWORK_LINK_ARROW = '→';

/** Clave de red de las páginas de una provincia: `/es/autoescuelas/provincia/{provincia}`. */
export function provinceNetworkKey(provinceSlug: string): string {
  return `${BASE_PATH}/provincia/${provinceSlug}`;
}

/** Bloque « En Ododex también » con los enlaces a otras webs de la red para la página `pageKey`. No pinta nada si no hay red o no hay enlaces. */
export function NetworkLinks({ pageKey }: { pageKey: string }) {
  const links = getNetworkLinks(pageKey);
  if (!links || links.length === 0) return null;
  return (
    <section aria-labelledby="network-links">
      <h2 id="network-links" className="text-xl font-bold mb-3">
        {NETWORK_LINKS_HEADING}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {links.map((link) => (
          // Enlace normal: las demás secciones están fuera del basePath de esta web.
          <a key={link.href} href={link.href} className="link-card">
            <span className="link-card-name">{link.texto}</span>
            <span className="link-card-arrow" aria-hidden="true">
              {NETWORK_LINK_ARROW}
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}

/** Fila del pie « Otras webs de Ododex » con las demás secciones de la red. No pinta nada si no hay red. */
export function NetworkFooterLinks() {
  const sections = getNetworkSections(BASE_PATH);
  if (!sections || sections.length === 0) return null;
  return (
    <nav aria-label={NETWORK_FOOTER_LABEL} className="footer-legal">
      <span>{NETWORK_FOOTER_LABEL}:</span>
      {sections.map((section) => (
        <a key={section.ruta} href={section.ruta}>
          {section.nombre}
        </a>
      ))}
    </nav>
  );
}
