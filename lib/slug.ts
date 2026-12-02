// Conversión de nombres de la DGT en segmentos de URL legibles y estables.

const COMBINING_MARKS = /[̀-ͯ]/g;
const NON_ALPHANUMERIC_RUN = /[^a-z0-9]+/g;
const EDGE_SEPARATORS = /^-+|-+$/g;
const SEPARATOR = '-';

/**
 * Convierte un texto en un slug: minúsculas, sin acentos, y cualquier tramo de caracteres que no sean
 * letras o cifras pasa a un único guion. Regla estable para toda la web:
 * « Coruña (A) » -> « coruna-a », « Alicante/Alacant » -> « alicante-alacant ».
 * La «ñ» pierde la tilde (« coruna ») porque la descomposición Unicode la separa como «n» + marca.
 */
export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .toLowerCase()
    .replace(NON_ALPHANUMERIC_RUN, SEPARATOR)
    .replace(EDGE_SEPARATORS, '');
}

const MISSING_ENYE = /(\p{L})\/(\p{L})/gu;

/**
 * La fuente trae algunos nombres con « / » en lugar de « Ñ » (« MU/OZ », « CORU/A »). Se restaura solo
 * cuando la barra va entre dos letras pegadas; « A / B » con espacios no se toca.
 */
export function restoreEnye(name: string): string {
  return name.replace(MISSING_ENYE, '$1Ñ$2');
}
