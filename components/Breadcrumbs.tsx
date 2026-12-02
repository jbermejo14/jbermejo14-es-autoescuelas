import React from 'react';
import { InternalLink } from '@/components/InternalLink';
import { JsonLd } from '@/components/JsonLd';
import { breadcrumbJsonLd, type BreadcrumbEntry } from '@/lib/structuredData';

export type BreadcrumbItem = BreadcrumbEntry;

export interface BreadcrumbsProps {
  items: BreadcrumbItem[];
}

export function Breadcrumbs({ items }: BreadcrumbsProps) {
  return (
    <>
      <JsonLd data={breadcrumbJsonLd(items)} />
      <nav aria-label="Migas de pan" className="breadcrumbs">
        <ol className="breadcrumbs-list">
          {items.map((item, index) => {
            const isLast = index === items.length - 1;
            return (
              <li key={item.url}>
                {index > 0 && (
                  <span className="sep" aria-hidden="true">
                    /
                  </span>
                )}
                {isLast ? (
                  <span className="current" aria-current="page">
                    {item.name}
                  </span>
                ) : (
                  <InternalLink href={item.url}>{item.name}</InternalLink>
                )}
              </li>
            );
          })}
        </ol>
      </nav>
    </>
  );
}
