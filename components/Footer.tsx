import React from 'react';
import Link from 'next/link';
import { SITE_NAME } from '@/lib/site';
import { ConsentSettingsButton } from '@/components/ConsentSettingsButton';
import { NetworkFooterLinks } from '@/components/NetworkLinks';
import { DGT_LISTING_URL } from '@/lib/texts';

export interface FooterProps {
  /** Muestra el botón para cambiar el consentimiento; solo si AdSense está configurado. */
  mostrarConsentimiento?: boolean;
}

export function Footer({ mostrarConsentimiento = false }: FooterProps) {
  return (
    <footer className="site-footer">
      <div className="footer-container">
        <p className="footer-text">
          <strong>{SITE_NAME}</strong> &bull; Porcentaje de aprobados de las autoescuelas en los exámenes de la DGT.
        </p>
        <p className="footer-subtext">
          Datos: microdatos de exámenes por autoescuela de la{' '}
          <a href={DGT_LISTING_URL} target="_blank" rel="noopener noreferrer">
            DGT
          </a>
          . El porcentaje de aprobados no mide la calidad de una autoescuela. Sitio independiente: no es una web de ninguna administración pública.
        </p>
        <nav aria-label="Información legal" className="footer-legal">
          <Link href="/aviso-legal">Aviso legal</Link>
          <Link href="/privacidad">Privacidad</Link>
          <Link href="/cookies">Cookies</Link>
          {mostrarConsentimiento && <ConsentSettingsButton />}
        </nav>
        <NetworkFooterLinks />
      </div>
    </footer>
  );
}
