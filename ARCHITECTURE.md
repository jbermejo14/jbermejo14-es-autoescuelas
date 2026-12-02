# Arquitectura — `/es/autoescuelas`

## 1. Objetivo y alcance

Web de Ododex con el **porcentaje de aprobados de cada autoescuela** en los exámenes de la DGT, a partir de los microdatos oficiales. Es un dato que casi nadie ofrece de forma accesible (la CNMC lo señaló en su estudio de 2025) y que se busca mucho («autoescuela con más aprobados en Zaragoza», «porcentaje aprobados autoescuela X»).

Qué hace:

- Una página por provincia y por centro de examen con el porcentaje de aprobados medio y la clasificación de sus autoescuelas.
- Una página por autoescuela (solo si tiene volumen suficiente, §3.1) con sus resultados por permiso y tipo de prueba de los últimos 12 meses.
- Portada con buscador de autoescuela (por nombre o código, en el cliente, sobre un índice ligero) y resumen nacional.

Qué no hace:

- No valora la calidad de una autoescuela: muestra datos oficiales y explica sus límites (el porcentaje depende también del centro de examen, del número de alumnos y de cuándo presenta a cada uno).
- No da precios, opiniones ni datos de contacto (no están en la fuente).
- Sin afiliación ni datos personales; la búsqueda no sale del navegador.

Idioma: interfaz y documentación en español; identificadores en inglés; comentarios en español.

## 2. Fuente

Microdatos de exámenes por sección de autoescuela (mensual), DGT: listado en `https://www.dgt.es/menusecundario/dgt-en-cifras/matraba-listados/conductores-autoescuelas.html`, ficheros `https://www.dgt.es/microdatos/salida/<año>/<mes>/conductores/autoescuela/export_auto_<AAAAMMDD>_<AAAAMMDD>.zip`, ficha en datos.gob.es (`e00130502-microdatos-de-examenes-por-seccion-autoescuela-mensual`). Reutilización con cita de la fuente (DGT).

Formato del `.txt` dentro del zip (comprobado con septiembre de 2026):

- Codificación **ISO-8859-1**, separador `;`, primera línea de cabecera, fin de línea `\n`.
- Columnas: `DESC_PROVINCIA;CENTRO_EXAMEN;CODIGO_AUTOESCUELA;NOMBRE_AUTOESCUELA;CODIGO_SECCION;MES;ANYO;TIPO_EXAMEN;NOMBRE_PERMISO;NUM_APTOS;NUM_APTOS_1conv;NUM_APTOS_2conv;NUM_APTOS_3o4conv;NUM_APTOS_5_o_mas_conv;NUM_NO_APTOS`.
- Valores con espacios de relleno (`9 `, `B  `): se recortan.
- `DESC_PROVINCIA` puede ser `N.D.` (no disponible): esas filas cuentan en el total nacional y en la autoescuela, no en ninguna provincia.
- `TIPO_EXAMEN`: `PRUEBA TEÓRICA`, `PRUEBA CONDUCCIÓN Y CIRCULACIÓN`, `PRUEBA DESTREZA`, `PRUEBA ESPECÍFICO` (y las que aparezcan; no se descarta ninguna).
- Un código de autoescuela tiene un solo nombre en un mes; con 12 meses puede cambiar: se usa el del mes más reciente.

Ventana: **los 12 últimos meses publicados** (hoy, noviembre de 2025 a octubre de 2026). Fixture de pruebas: `tests/fixtures/export_auto_muestra_202609.txt` (17 líneas reales en ISO-8859-1).

## 3. Módulos

Orden: A1 → A2 → A3. A4 (integración en ododex-sitio) la hace la sesión principal.

### A1 — `lib/exams.ts` (lectura y agregación; sin dependencias)

```ts
export interface ExamRow {
  province: string | null;   // null si 'N.D.'
  examCentre: string; schoolCode: string; schoolName: string; section: string;
  month: number; year: number;
  examType: string;          // tal cual, recortado
  licence: string;           // 'B', 'A2'…, recortado
  passed: number; passedFirst: number; passedSecond: number; passedThirdFourth: number; passedFifthPlus: number;
  failed: number;
}
export function decodeLatin1(bytes: Uint8Array): string;
export function parseExamFile(text: string): ExamRow[];            // columnas por nombre; Error con nº de línea si faltan o no son números
export interface Tally { passed: number; failed: number; passedFirst: number }
export interface ResultKey { examType: string; licence: string }
export function passRate(t: Tally): number | null;                  // passed / (passed + failed); null si 0 exámenes
export function firstAttemptShare(t: Tally): number | null;         // passedFirst / passed; null si 0 aprobados
```

`scripts/build-data.ts` (no se prueba con red; sus funciones puras sí):

- Recibe por argumento la carpeta con los `.zip` ya descargados **o** descarga los 12 últimos meses del listado (red solo aquí).
- Agrega y escribe `data/exams-12m.json` (versionado), con: periodo (`from`, `to` en `AAAA-MM`), fecha de generación, fuente, y para **nacional**, **cada provincia**, **cada centro de examen** y **cada autoescuela**: totales por (tipo de prueba, permiso) como `Tally`, nombre, provincia(s), centro(s), secciones.
- Escribe también `public/search-index.json` ligero: `[{ code, name, province, slug }]` solo de autoescuelas con página.
- Si un mes falla al descargar o al leer: **error**, no se escribe nada (no hay datos parciales).

### A2 — `lib/schools.ts` (modelo para las páginas; depende de A1 y de `data/exams-12m.json`)

```ts
export const MIN_EXAMS_FOR_RATE = 20;      // mínimo de exámenes de una prueba para mostrar su porcentaje
export const MIN_EXAMS_FOR_PAGE = 50;      // mínimo de exámenes (todas las pruebas) en 12 meses para tener página propia
export const HEADLINE = { examType: 'PRUEBA CONDUCCIÓN Y CIRCULACIÓN', licence: 'B' } as const; // dato principal: práctico del B
export function schoolSlug(code: string, name: string): string;     // « ab0198-alarcon »
export function provinceSlug(name: string): string;                  // « alicante-alacant », « coruna-a », « palmas-las »
export function examCentreSlug(province: string, centre: string): string;
export function schoolsWithPage(): School[];
export function provinces(): Province[]; export function examCentres(): ExamCentre[];
export function rankSchools(schools: School[], key: ResultKey): RankedSchool[]; // solo las que superan MIN_EXAMS_FOR_RATE en esa prueba; orden por porcentaje desc., desempate por nº de exámenes desc. y nombre
```

Los slugs no deben chocar (prueba sobre los datos reales). Las cifras que se muestran se redondean a un decimal (`48,1 %`).

Decisiones del 2/12/2026 (revisión de A2):

- **Total frente a provincia.** Las filas con provincia `N.D.` cuentan en el total de una autoescuela pero no en ninguna provincia, así que su total y su resultado en la provincia suelen diferir. Regla: la página de la autoescuela muestra su **total** como dato principal; las clasificaciones de provincia y de centro y la comparación con la media provincial usan los resultados de la autoescuela **en esa provincia o centro**, con la etiqueta « en la provincia » / « en este centro ».
- **Ñ en la fuente.** Algunos nombres traen « / » en lugar de « Ñ » (« MU/OZ », « CORU/A »; 10 casos, todos Ñ). Se restaura con `(p{L})/(p{L})` → `$1Ñ$2` en una función compartida que usan el nombre mostrado y el slug.
- **Siglas societarias** (SL, SLL, SLU, SA, CB, SCP) en mayúsculas en el nombre mostrado; el resto de siglas no se toca (sin regla fiable).
- **Turno libre.** Los códigos `<provincia>0000` con nombre « TURNO LIBRE » (52, uno por provincia) agrupan a quienes se presentan sin autoescuela. No son una autoescuela: sin página propia, fuera de clasificaciones y del buscador; la página de su provincia los muestra aparte como « Turno libre (sin autoescuela) ».
- **Páginas solo HTML.** La exportación supera los 20 000 ficheros por Worker. Las páginas `autoescuela/*` se publican solo como HTML (`paginasSoloHtml` en `ododex-sitio/config/secciones.json`, sin ficheros RSC) y se enlazan siempre con `<a href>` normal (componente `InternalLink` como en gasolineras), nunca con `next/link`.
- `next build` se ejecuta siempre desde la raíz del proyecto (lo hace `construir.mjs`), por eso `loadDataset()` resuelve la ruta desde `process.cwd()`.

### A3 — web Next.js

Base técnica: la de `../bareme-kilometrique-fr` (Next.js 16 export estático, Tailwind 4 con `postcss-tailwind-windows.cjs`, `tests/support/register.mjs` + `ts-loader.mjs`, mismas versiones fijadas). Piezas españolas copiadas de `../es-itv` y adaptadas: páginas legales `aviso-legal`, `privacidad`, `cookies` con `lib/legal.ts` / `lib/legalPages.ts` y `config/titular.example.json`; `Footer` + red de Ododex (`lib/network.ts`, lee `ODODEX_RED_ENLACES`), `ConsentSettingsButton`, `AdSenseScript`, `AdSlot`, `Breadcrumbs`, `JsonLd`, `Header`, `BrandLogo`, `site.ts` con `BASE_PATH = '/es/autoescuelas'`. Imagen OG de es-itv.

Rutas (estáticas, `dynamicParams = false`):

| Ruta | Contenido |
|---|---|
| `/` | h1 « Aprobados por autoescuela: datos oficiales de la DGT », buscador (cliente, sobre `search-index.json`), media nacional del práctico y teórico del B, enlaces a las 52 provincias, explicación de los datos y sus límites, FAQ |
| `/provincia/<slug>` | media provincial (práctico y teórico del B), clasificación de autoescuelas por práctico del B (con nº de exámenes), enlaces a sus centros de examen |
| `/centro-examen/<slug>` | media del centro y clasificación de las autoescuelas que examinan allí |
| `/autoescuela/<slug>` | resultados por permiso y prueba (tabla), comparación con la media de su provincia y de su centro, parte de los aprobados que aprobó a la primera (el dataset solo conserva la primera convocatoria), secciones, centros donde examina |

Reglas de presentación:

- Siempre « últimos 12 meses publicados (mes año – mes año) » y « Fuente: DGT, microdatos de exámenes por autoescuela », con enlace.
- Porcentaje solo si hay al menos `MIN_EXAMS_FOR_RATE` exámenes de esa prueba; si no, « pocos exámenes » con el número.
- Definiciones visibles: « Aprobados = aptos / exámenes realizados en esa prueba. “A la primera” = parte de los aprobados que aprobó en su primera convocatoria. »
- Aviso visible sobre los límites (§1). Nada de « mejor autoescuela » ni juicios.

SEO: títulos ≤ 65 con « | Ododex », descripciones 120–160 únicas, p. ej. `/autoescuela/ab0198-alarcon`: « Autoescuela Alarcón (Albacete): 52,3 % de aprobados | Ododex ». JSON-LD `BreadcrumbList` en todas y `FAQPage` en la portada (preguntas visibles). `app/sitemap.ts` con todas las páginas salvo legales.

Anuncios: 1–2 `AdSlot` por página.

### A4 — integración en ododex-sitio (sesión principal)

- `config/secciones.json`: `{ "ruta": "/es/autoescuelas", "proyecto": "../es-autoescuelas", "nombre": "Aprobados por autoescuela", "descripcion": "Porcentaje de aprobados de cada autoescuela en los exámenes de la DGT, por provincia y centro de examen.", "worker": "ododex-autoescuelas" }` y `wrangler.autoescuelas.jsonc`.
- `npm run red` para que el pie de la red española la incluya; recompilar las secciones españolas para el pie.

## 4. Criterios de aceptación

- A1: lectura del fixture real (Latin-1, acentos correctos en « PRUEBA TEÓRICA », relleno recortado, `N.D.` → `null`); errores con nº de línea (columna que falta, número inválido); `passRate` y `firstAttemptShare` con casos límite (0 exámenes, 0 aprobados); agregación de dos meses sintéticos (suma, nombre del mes más reciente, provincias y centros); la escritura no deja ficheros parciales.
- A2: slugs únicos sobre los datos reales; umbrales; orden de la clasificación con empates; provincias con nombres compuestos.
- A3: lista de rutas generadas, títulos ≤ 65 y descripciones 120–160 únicos (sobre todas las páginas), rendering de una página de autoescuela y de una provincia con `renderToStaticMarkup`, legales y red como en es-itv.
- `npm test` y `npx tsc --noEmit -p .` verdes; la compilación completa la hace la sesión principal desde ododex-sitio.

## 5. Mantenimiento

Cada mes la DGT publica un mes nuevo: `npm run build-data` (descarga los 12 últimos), revisar el informe de cambios, compilar y desplegar. Si se automatiza la actualización de gasolineras con GitHub Actions, añadir este paso al mismo flujo con frecuencia mensual.
