import React from 'react';

export interface ResponsiveHeadingProps {
  /** Texto completo, el que se ve a partir de 640 px y el que lleva `title` en móvil. */
  long: string;
  /** Versión corta de móvil (menos de 640 px): « % », « 1.ª », « # ». */
  short: string;
  /** Texto del `title` y del nombre accesible de la versión corta; por defecto, `long`. */
  fullText?: string;
}

/**
 * Contenido de una cabecera de tabla con dos versiones: la completa en escritorio y una corta en móvil
 * (`.hdr-long` y `.hdr-short` en `app/globals.css`). El texto completo viaja siempre en `title` (`fullText`).
 */
export function ResponsiveHeading({ long, short, fullText = long }: ResponsiveHeadingProps) {
  return (
    <>
      <span className="hdr-long">{long}</span>
      <abbr className="hdr-short" title={fullText}>
        {short}
      </abbr>
    </>
  );
}
