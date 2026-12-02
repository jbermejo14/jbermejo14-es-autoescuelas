import type { ReactNode } from 'react';
import Link from 'next/link';
import { assetPath, isHtmlOnlyRoute } from '@/lib/site';

interface InternalLinkProps {
  href: string;
  className?: string;
  children: ReactNode;
}

/**
 * Enlace interno. Las páginas publicadas solo como HTML (autoescuela/*) no tienen datos RSC, así que
 * se enlazan con <a href={assetPath(href)}>; el resto usa next/link sin precarga, porque las listas
 * largas (provincias, centros) saturarían la red con peticiones de precarga.
 */
export function InternalLink({ href, className, children }: InternalLinkProps) {
  if (isHtmlOnlyRoute(href)) {
    return (
      <a href={assetPath(href)} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={href} className={className} prefetch={false}>
      {children}
    </Link>
  );
}
