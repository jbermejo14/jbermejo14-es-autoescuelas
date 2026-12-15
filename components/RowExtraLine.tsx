import React from 'react';

/** Segunda línea pequeña bajo el nombre de una fila: solo se ve en móvil, donde las columnas secundarias se ocultan. */
export function RowExtraLine({ text }: { text: string }) {
  return <span className="row-extra text-muted">{text}</span>;
}
