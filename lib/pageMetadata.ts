/**
 * Piezas comunes del SEO de las páginas: metadatos de Next y datos estructurados de preguntas frecuentes.
 */

import type { Metadata } from 'next';
import { SITE_NAME, absoluteUrl } from './site';

const PAGE_META_BRAND_SUFFIX = ` | ${SITE_NAME}`;
/** Límite del título completo (con " | Ododex"); el objetivo editorial es 60. */
export const PAGE_META_MAX_FULL_TITLE_LENGTH = 65;
/** Título de página sin marca: el máximo completo menos " | Ododex". */
export const PAGE_META_MAX_TITLE_LENGTH = PAGE_META_MAX_FULL_TITLE_LENGTH - PAGE_META_BRAND_SUFFIX.length;
export const PAGE_META_MIN_DESCRIPTION_LENGTH = 120;
export const PAGE_META_MAX_DESCRIPTION_LENGTH = 160;

const PAGE_META_OG_IMAGE_PATH = '/brand/ododex-og.png';
const PAGE_META_OG_IMAGE_WIDTH = 1200;
const PAGE_META_OG_IMAGE_HEIGHT = 630;
const PAGE_META_OG_IMAGE_ALT = `${SITE_NAME}: aprobados por autoescuela`;

export interface PageMeta {
  title: string;
  description: string;
  /** Ruta de la web sin BASE_PATH, para el canonical. */
  path: string;
}

export interface ToMetadataOptions {
  /** true: la página se sirve pero no se indexa (se siguen sus enlaces). */
  noindex?: boolean;
}

export interface SocialMetadataInput {
  title: string;
  description: string;
  /** URL absoluta de la página; sin ella no se declara `og:url`. */
  url?: string;
}

/** Open Graph y Twitter Card con la imagen de la marca (URL absoluta, con el basePath). */
export function socialMetadata(input: SocialMetadataInput): Required<Pick<Metadata, 'openGraph' | 'twitter'>> {
  const image = {
    url: absoluteUrl(PAGE_META_OG_IMAGE_PATH),
    width: PAGE_META_OG_IMAGE_WIDTH,
    height: PAGE_META_OG_IMAGE_HEIGHT,
    alt: PAGE_META_OG_IMAGE_ALT,
  };
  return {
    openGraph: {
      title: input.title,
      description: input.description,
      ...(input.url ? { url: input.url } : {}),
      type: 'website',
      locale: 'es_ES',
      siteName: SITE_NAME,
      images: [image],
    },
    twitter: { card: 'summary_large_image', title: input.title, description: input.description, images: [image.url] },
  };
}

/** Metadatos de Next: title, description, canonical y Open Graph con URL absoluta. */
export function toMetadata(meta: PageMeta, options: ToMetadataOptions = {}): Metadata {
  const canonical = absoluteUrl(meta.path);
  return {
    title: meta.title,
    description: meta.description,
    alternates: { canonical },
    ...(options.noindex ? { robots: { index: false, follow: true } } : {}),
    ...socialMetadata({ title: meta.title, description: meta.description, url: canonical }),
  };
}

/** `FAQPage` de schema.org con las preguntas que la página muestra. */
export function faqJsonLd(items: readonly FaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

/** Pregunta frecuente con su respuesta en texto plano. */
export interface FaqItem {
  question: string;
  answer: string;
}
