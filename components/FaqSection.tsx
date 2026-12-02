import React from 'react';
import type { FaqItem } from '@/lib/pageMetadata';

export interface FaqSectionProps {
  heading: string;
  items: readonly FaqItem[];
}

const FAQ_SECTION_HEADING_ID = 'faq-title';

/** Preguntas frecuentes visibles. Cada página añade su `FAQPage` con las mismas preguntas. */
export function FaqSection({ heading, items }: FaqSectionProps) {
  return (
    <section aria-labelledby={FAQ_SECTION_HEADING_ID}>
      <h2 id={FAQ_SECTION_HEADING_ID} className="text-xl font-bold mb-3">
        {heading}
      </h2>
      <div className="flex flex-col gap-3">
        {items.map((item) => (
          <div key={item.question} className="card">
            <h3 className="faq-question">{item.question}</h3>
            <p className="text-sm text-muted">{item.answer}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
