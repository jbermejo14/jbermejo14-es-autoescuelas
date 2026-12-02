import type { Metadata } from 'next';
import { toMetadata, type PageMeta } from './pageMetadata';

export type LegalPageId = 'aviso-legal' | 'privacidad' | 'cookies';

/** Rutas de las páginas legales (sin el basePath). */
export const LEGAL_PATHS: Record<LegalPageId, string> = {
  'aviso-legal': '/aviso-legal',
  privacidad: '/privacidad',
  cookies: '/cookies',
};

/** Metadatos de cada página legal (título sin marca, descripción y ruta). */
export const LEGAL_METAS: Record<LegalPageId, PageMeta> = {
  'aviso-legal': {
    title: 'Aviso legal',
    description:
      'Aviso legal e información del titular de Ododex conforme al artículo 10 de la LSSI: datos identificativos, responsabilidad y propiedad intelectual.',
    path: LEGAL_PATHS['aviso-legal'],
  },
  privacidad: {
    title: 'Política de privacidad',
    description:
      'Cómo trata Ododex los datos personales conforme al RGPD: qué datos se recogen, para qué se usan, cuánto se conservan y cómo ejercer tus derechos.',
    path: LEGAL_PATHS.privacidad,
  },
  cookies: {
    title: 'Política de cookies',
    description:
      'Qué cookies y almacenamiento local usa Ododex, para qué sirven, cuáles son de terceros como la publicidad y cómo gestionarlas o retirar tu consentimiento.',
    path: LEGAL_PATHS.cookies,
  },
};

/** Metadatos de una página legal: no se indexa, pero se siguen sus enlaces. */
export function legalMetadata(id: LegalPageId): Metadata {
  return toMetadata(LEGAL_METAS[id], { noindex: true });
}
