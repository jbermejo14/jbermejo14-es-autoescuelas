// Textos de la portada: preguntas frecuentes (visibles y en JSON-LD) y explicación de los datos.
import type { FaqItem } from './pageMetadata';
import {
  DEFINITION_FIRST_ATTEMPT,
  DEFINITION_PASS_RATE,
  FEW_EXAMS_NOTICE,
  LIMITS_NOTICE,
  PAGE_THRESHOLD_NOTICE,
} from './texts';

/** Preguntas de la portada. Las mismas se muestran en pantalla y en el `FAQPage`. */
export const HOME_FAQ: readonly FaqItem[] = [
  {
    question: '¿De dónde salen los porcentajes de aprobados?',
    answer:
      'De los microdatos oficiales de exámenes por autoescuela que publica la DGT cada mes. Se suman los 12 últimos meses publicados y no se corrige ni se estima ningún dato.',
  },
  {
    question: '¿Cómo se calcula el porcentaje de aprobados?',
    answer: `${DEFINITION_PASS_RATE} ${DEFINITION_FIRST_ATTEMPT} ${FEW_EXAMS_NOTICE}`,
  },
  {
    question: '¿Una autoescuela con más aprobados es mejor?',
    answer: LIMITS_NOTICE,
  },
  {
    question: '¿Por qué mi autoescuela no tiene página?',
    answer: `${PAGE_THRESHOLD_NOTICE} Con menos exámenes los porcentajes variarían demasiado de un mes a otro.`,
  },
  {
    question: '¿Por qué el total de una autoescuela no coincide con su resultado en la provincia?',
    answer:
      'La DGT no indica la provincia de algunos exámenes. Esos exámenes cuentan en el total de la autoescuela, pero no en ninguna provincia: por eso, en las clasificaciones por provincia o por centro, se usan los resultados de la autoescuela en ese lugar.',
  },
  {
    question: '¿Cada cuánto se actualizan los datos?',
    answer:
      'La DGT publica un mes nuevo cada mes. Esta web se actualiza con cada publicación y muestra siempre los 12 últimos meses disponibles.',
  },
];
