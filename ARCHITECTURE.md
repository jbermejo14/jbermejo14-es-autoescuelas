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

## 6. Mapa de aprobados por centro de examen (15/12/2026)

### 6.1 Objetivo y alcance

Página `/mapa` con un mapa interactivo (Leaflet + teselas de OpenStreetMap) de los **centros de examen** de la DGT coloreados por su porcentaje de aprobados en la prueba elegida. Responde a « ¿dónde se aprueba más? » y « ¿qué centro y autoescuelas tengo cerca? ». La mayor parte del tráfico es móvil: el diseño se piensa primero para 375 px de ancho.

Qué no hace: no sitúa autoescuelas (la fuente no da su dirección; situarlas en su centro de examen sería engañoso). No dibuja provincias como polígonos. El punto de un centro es el **municipio** del centro, no su dirección exacta, y se dice así en la página.

Se excluyen del mapa los centros « (municipio sin especificar) »: no tienen lugar. Siguen en sus páginas de provincia.

### 6.2 Módulo M1 — ubicaciones de los centros

`data/exam-centre-locations.json` (versionado, lo genera la sesión principal con el script):

```json
{ "source": "OpenStreetMap Nominatim", "license": "ODbL 1.0, © colaboradores de OpenStreetMap",
  "generatedAt": "2026-12-15T…Z",
  "locations": { "<slug del centro>": { "lat": 38.99, "lon": -1.86, "osmName": "Albacete, Castilla-La Mancha, España" } } }
```

`lib/centreLocations.ts` (puro salvo `loadCentreLocations`):

```ts
export interface CentreLocation { lat: number; lon: number; osmName: string }
/** true si el centro no tiene municipio (« ( municipio sin especificar) »): no va al mapa. */
export function isUnlocatedCentre(centreName: string): boolean;
/** Lee data/exam-centre-locations.json desde process.cwd(). Error claro si falta o está mal formado. */
export function loadCentreLocations(): ReadonlyMap<string, CentreLocation>;
/** Caja de España con Canarias, Ceuta y Melilla: lat 27–44, lon −18,5–4,6. */
export function isInsideSpain(lat: number, lon: number): boolean;
```

`scripts/geocode-centres.ts` (red solo aquí; `npm run geocode-centres`):

- Para cada centro de `examCentres()` que no sea « sin especificar », busca en Nominatim (`https://nominatim.openstreetmap.org/search`) con `format=jsonv2`, `countrycodes=es`, `limit=1`, `addressdetails=1` y consulta estructurada `city=<municipio>`, `county=<provincia legible>`; si no hay resultado, reintenta con `q=<municipio>, <provincia>, España`. Para nombres bilingües « Alcoy/Alcoi » prueba las dos formas.
- Cumple la política de uso de Nominatim: **una petición por segundo como máximo** (espera entre peticiones), cabecera `User-Agent: ododex-autoescuelas/1.0 (+https://ododex.com/es/autoescuelas)`, sin paralelismo.
- `config/centre-location-overrides.json` (versionado, puede estar vacío `{}`): `{ "<slug>": { "lat", "lon", "osmName" } }` manda sobre Nominatim y el script no consulta esos centros.
- Comprueba cada resultado: dentro de España (`isInsideSpain`) y la provincia de `address` (campos `province` o `state` o `county`) coincide con la del centro tras normalizar (sin acentos, minúsculas, cualquiera de las formas « A/B »). Los que no cuadran o no se encuentran **no se escriben**: se listan al final con su slug para añadirlos a overrides. Sale con código 1 si falta alguno.
- Conserva las ubicaciones ya presentes en el fichero (no las vuelve a pedir) salvo con `--todo`. Escribe con `lib/atomic-write.ts`.
- Las funciones puras del script (`buildStructuredQuery`, `buildFreeQuery`, `provinceMatches(address, province)`, `nameVariants("Alcoy/Alcoi")`) se exportan desde `lib/geocodeCentres.ts` y se prueban.

### 6.3 Módulo M2 — datos del mapa

`lib/mapData.ts` (puro):

```ts
/** Pruebas que ofrece el selector: las de más de MAP_MIN_NATIONAL_EXAMS exámenes nacionales en 12 meses. */
export const MAP_MIN_NATIONAL_EXAMS = 25_000;
/** Autoescuelas por centro y prueba que viajan al cliente. */
export const MAP_TOP_SCHOOLS = 5;
export const DEFAULT_MAP_KEY: ResultKey = HEADLINE; // práctico del B

export interface MapOption { id: string; label: string; key: ResultKey; nationalRate: number; nationalExams: number }
// id estable y legible para la URL: « b-practico », « b-teorico », « a2-destreza »… (slugify de licencia + tipo corto)
export interface MapSchool { name: string; href: string | null; rate: number; exams: number } // href solo si hasPage
export interface MapCentreStat { rate: number | null; exams: number; top: MapSchool[] } // rate null si exams < MIN_EXAMS_FOR_RATE
export interface MapCentre {
  slug: string; name: string; province: string; provinceSlug: string; href: string; // href = página del centro
  lat: number; lon: number;
  stats: Record<string /* MapOption.id */, MapCentreStat>; // solo las opciones con algún examen en el centro
}
export interface MapProvince { slug: string; name: string; rates: Record<string, number | null> }
export interface MapData { period: ExamsPeriod; generatedAt: string; options: MapOption[]; centres: MapCentre[]; provinces: MapProvince[] }

export function mapOptions(national: ResultEntry[]): MapOption[];   // ordenadas: B práctico primero, luego por exámenes desc.
export function buildMapData(model: SchoolsModel, dataset: ExamsDataset, locations: ReadonlyMap<string, CentreLocation>): MapData;
// Lanza Error con la lista de slugs si algún centro localizable (no « sin especificar ») no tiene ubicación.

/** Clase de color frente a la media nacional, en puntos porcentuales: ≤ −10, (−10,−3], (−3,3), [3,10), ≥ 10. */
export type RateClass = 'much-lower' | 'lower' | 'similar' | 'higher' | 'much-higher' | 'few-exams';
export function rateClass(rate: number | null, nationalRate: number): RateClass;
/** Radio del círculo en px: raíz cuadrada de los exámenes, entre 7 y 22. */
export function markerRadius(exams: number, maxExams: number): number;
/** Distancia en km (haversine) y los n centros más cercanos a un punto, del más cercano al más lejano. */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number;
export function nearestCentres(centres: readonly MapCentre[], lat: number, lon: number, n: number): { centre: MapCentre; km: number }[];
```

Los centros « sin especificar » con ubicación en overrides entran en `centres`; los demás van en `MapData.unlocated` (`MapCentreInfo[]`: un `MapCentre` sin `lat` ni `lon`), que solo alimenta la lista. Las nombres de autoescuela, centro y provincia ya van legibles (`displayName`, `centreLabel`, `provinceLabel`). Porcentajes como proporción 0–1 (se formatean en el cliente con `formatPercent`).

Entrega al cliente: route handler `app/mapa/datos.json/route.ts` con `export const dynamic = 'force-static'` y `GET` que devuelve `Response.json(buildMapData(...))`. La exportación estática lo escribe como `out/mapa/datos.json`: siempre coincide con los datos de las páginas, sin paso manual. (Si la exportación no lo genera, se escribe desde `scripts/build-search-index.ts` a `public/mapa-datos.json`; lo decide la sesión principal al compilar.)

### 6.4 Módulo M3 — página y componentes

Ruta `/mapa` (`app/mapa/page.tsx`, servidor) con, en este orden:

1. Breadcrumbs (Inicio › Mapa), h1 « Mapa de aprobados por centro de examen de la DGT », una frase: qué muestra, periodo, fuente.
2. `<ExamMap>` (cliente).
3. Lista « Centros de examen ordenados por aprobados » para la prueba elegida (`<CentreRanking>`): renderizada en el servidor para la prueba por defecto (sin JS se ve y se indexa) y actualizada en el cliente al cambiar de prueba. Cada fila: posición, centro (enlace a su página), provincia, porcentaje, nº de exámenes; los de pocos exámenes al final con « pocos exámenes ». Por defecto 20 filas y botón « Ver los N centros ».
4. `DataNotice` y un `AdSlot` **después** de la lista (nunca entre el mapa y sus controles).

`components/ExamMap.tsx` (`'use client'`):

- Carga `datos.json` (ruta con `BASE_PATH`) y `leaflet` con `import()` **cuando el mapa entra en pantalla** (IntersectionObserver), para no penalizar la carga en móvil. Mientras: caja con la altura final y « Cargando mapa… » (sin salto de diseño). Si falla: mensaje y enlace a la lista.
- Mapa: alto `min(65svh, 560px)` en móvil, 600 px en escritorio, ancho completo, bordes redondeados como las tarjetas. Centro inicial España peninsular (40,2, −3,7), zoom ajustado a la península; `minZoom 5`, `maxZoom 13`. Teselas `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, atribución « © OpenStreetMap » con enlace a https://www.openstreetmap.org/copyright. En tema oscuro, filtro CSS sobre el panel de teselas (como en zbe-map: invertir y rotar tono), no sobre los marcadores. `scrollWheelZoom` desactivado hasta hacer clic en el mapa (no atrapar el scroll de la página); en móvil, arrastre con dos dedos no es necesario: Leaflet con `tap` estándar.
- Marcadores: `L.circleMarker` sobre renderer `L.canvas({ tolerance: 10 })` (diana táctil amplia, rápido con 157 puntos). Radio `markerRadius`, relleno por `rateClass` con borde blanco 1,5 px; los « pocos exámenes » huecos en gris. Colores (divergente apto para daltonismo, igual en los dos temas): much-lower `#b2182b`, lower `#ef8a62`, similar `#bdbdbd`, higher `#67a9cf`, much-higher `#2166ac`, few-exams borde `#737373` sin relleno. Los centros grandes se dibujan debajo de los pequeños (orden por radio desc.).
- Controles encima del mapa, en una fila que en móvil ocupa todo el ancho y se parte en dos líneas:
  - `<select>` « Prueba » con `options` (etiqueta « Práctico · B », « Teórico · B », « Destreza · A2 »…), alto táctil ≥ 44 px.
  - Botón « Cerca de mí » (geolocalización del navegador; la posición no sale del dispositivo, decirlo en `title`): centra en el usuario, pone un punto azul y selecciona el centro más cercano; muestra los 3 más cercanos con distancia en la ficha. Si se deniega o falla: aviso breve en línea, sin `alert`.
  - Botones « Península » y « Canarias » (encajan el mapa en cada zona; Baleares, Ceuta y Melilla caben en la vista de Península).
- Leyenda bajo el mapa (no superpuesta, para no tapar en móvil): los cinco colores con su texto (« 10 puntos o más por debajo de la media » … « por encima »), « Media nacional: 47,3 % » de la prueba elegida, « Tamaño: nº de exámenes », « Ubicación aproximada: municipio del centro ».
- Al tocar un centro: se resalta (borde negro 3 px) y se rellena la **ficha** `<CentreCard>` debajo de la leyenda (no un popup de Leaflet: en móvil tapa el mapa). En móvil la página se desplaza suavemente hasta la ficha solo si no está visible. Ficha: nombre y provincia, porcentaje grande coloreado, « N exámenes », comparación « X puntos sobre/bajo la media nacional » y « media de la provincia: Y % », lista de hasta 5 autoescuelas con más aprobados en ese centro (nombre enlazado si tiene página, porcentaje y exámenes), enlace « Ver todas las autoescuelas de este centro » a la página del centro. Sin selección: texto « Toca un centro del mapa para ver sus datos ».
- Estado en la URL con `history.replaceState`: `?prueba=<id>&centro=<slug>`; al cargar se leen y se aplican (centro seleccionado y centrado con zoom 10). También `?provincia=<slug>`: encaja el mapa en los centros de esa provincia.
- Accesibilidad: el mapa lleva `role="region"` y `aria-label`; todo lo que se puede hacer en el mapa se puede hacer con la lista (enlaces) y el selector; los marcadores llevan tooltip en escritorio con nombre y porcentaje (en móvil no: se usa la ficha).
- Cero dependencias nuevas salvo `leaflet` `1.9.4` y `@types/leaflet` `1.9.22` (exactas, como zbe-map). `leaflet/dist/leaflet.css` importado en el componente; las reglas propias en `app/globals.css` dentro de `@layer base` (ver comentario de zbe-map en su globals.css sobre la altura de 2 px).

Enlaces de entrada:

- Portada: tarjeta destacada antes del listado de provincias: « Mapa: ¿dónde se aprueba más? » con enlace a `/mapa`.
- Página de provincia: enlace « Ver los centros de <provincia> en el mapa » a `/mapa?provincia=<slug>`.
- Página de centro (solo si tiene ubicación): enlace « Ver en el mapa » a `/mapa?centro=<slug>`.
- Todos con `InternalLink` (`<a href>`), nunca `next/link`.

SEO: título « Mapa de aprobados por centro de examen DGT | Ododex » (≤ 65), descripción única de 120–160 caracteres con el periodo; `listSitePages` incluye la página (nuevo `PageKind` `'map'`) y entra en `sitemap.ts`; `BreadcrumbList` JSON-LD. Las pruebas de títulos y descripciones únicos siguen pasando.

### 6.5 Orden y criterios de aceptación

Orden: M1 + M2 (un implementador) → la sesión principal ejecuta `npm run geocode-centres` y versiona el JSON → M3 (otro implementador) → la sesión principal compila desde ododex-sitio y lo ve en pantalla en 375 px y escritorio, claro y oscuro.

- M1: `isUnlocatedCentre` con los nombres reales; `isInsideSpain` (Madrid, Tenerife, Melilla dentro; París y Roma fuera (es una caja: Portugal y el norte de Marruecos caen dentro, por eso además se comprueba la provincia)); `provinceMatches` con « Alicante/Alacant » frente a `province: "Alacant / Alicante"`, « Coruña, A » frente a « A Coruña », « Balears (Illes) » frente a « Illes Balears », « Araba/Álava » frente a « Álava »; `nameVariants`; consultas construidas. Sin red.
- M2: `mapOptions` sobre el `national` real (B práctico primero, ninguna por debajo del umbral); `rateClass` en los bordes exactos (−10, −3, 3, 10) y `null`; `markerRadius` en los extremos; `distanceKm` Madrid–Barcelona ≈ 505 km ±5; `nearestCentres` orden; `buildMapData` con un modelo sintético (centro sin ubicación → Error con su slug; centro « sin especificar » excluido; `href` null para autoescuela sin página; turno libre fuera de `top`; `top` ordenado y limitado a `MAP_TOP_SCHOOLS` y solo con ≥ `MIN_EXAMS_FOR_RATE`).
- M3: `renderToStaticMarkup` de la página `/mapa` contiene h1, la lista con la prueba por defecto y enlaces a centros; el título y la descripción cumplen los límites; la portada, una provincia y un centro contienen sus enlaces al mapa. `npm test` y `npx tsc --noEmit -p .` verdes.

### 6.6 Cambios tras verlo en pantalla (15/12/2026)

**Centros « sin municipio ».** La DGT anota el 12,5 % de los prácticos del B en centros « ( municipio sin especificar) » (Valencia 38 000, Barcelona 20 500, Granada 16 000, Valladolid 10 000…). En Tenerife son **todos**: « Santa Cruz de Tenerife TENERIFE ( municipio sin especificar) », 18 000; el centro « Santa Cruz de Tenerife » tiene 0. Reglas:

- Un centro « sin especificar » va al mapa **si tiene ubicación en `config/centre-location-overrides.json`**. Hoy solo el de la isla de Tenerife, situado en Santa Cruz de Tenerife con `osmName` « Isla de Tenerife (ubicación aproximada: Santa Cruz de Tenerife) ». `scripts/geocode-centres.ts` copia al fichero de ubicaciones las entradas de overrides también para centros « sin especificar». `buildMapData` sigue exigiendo ubicación solo a los centros con municipio.
- Los demás « sin especificar » no van al mapa pero **sí a la lista** (`MapData.unlocated: MapCentre sin lat/lon`, o un campo `located: boolean`; decide el implementador y documéntalo en §6.3), con la etiqueta « sin ubicación en el mapa ».
- Bajo el mapa, una línea: « El X % de los exámenes de esta prueba es de centros que la DGT publica sin municipio: no salen en el mapa, pero sí en la lista. » (X calculado para la prueba elegida, en `lib/mapView.ts`).
- Un centro sin ningún examen de la prueba elegida no se dibuja, y si está seleccionado la ficha dice « Este centro no tiene exámenes de esta prueba » (sin cifras).

**Móvil.**

- Radio según el zoom: factor 0,55 a zoom ≤ 5, 0,75 a zoom 6, 1 desde zoom 7 (constantes con nombre en `lib/mapView.ts`, prueba incluida); se recalcula en `zoomend`. `zoomSnap: 0.25` para que `fitBounds` llene el ancho de la península.
- Orden bajo los controles: mapa → **ficha** → leyenda → lista. La ficha va pegada al mapa; el desplazamiento automático a la ficha solo si su parte superior queda fuera de la pantalla, y nunca de forma que el mapa salga entero de la vista (`scrollIntoView({ block: 'nearest' })`).
- Leyenda compacta: una fila de 5 muestras de color con « Menos aprobados que la media » a la izquierda y « Más » a la derecha, y debajo en una línea « Media nacional », « Gris: cerca de la media (±3 puntos) · Hueco: pocos exámenes · Tamaño: nº de exámenes · Punto: municipio del centro ».
- Controles: fila 1 el selector; fila 2 « Cerca de mí » (botón principal, color de acento) y un grupo segmentado « Península | Canarias ».
- Los enlaces de la ficha con el estilo de enlace del sitio (color de acento y subrayado), y « Ver todas las autoescuelas de este centro » como botón secundario.
- Si el nombre del centro coincide con el de la provincia, no repetir la provincia debajo.
- El orden al final de la página: lista → `DataNotice` → `AdSlot`.

**Revisión (hallazgos aceptados).** `rateClass`, `markerRadius`, `distanceKm`, `nearestCentres` y sus constantes viven solo en `lib/mapView.ts` (cliente) y `lib/mapData.ts` los reexporta; « Cerca de mí » muestra « Buscando tu ubicación… » y deshabilita el botón; el aviso es un `role="status"` siempre montado; si el centro más cercano está a más de 300 km, aviso « Tu ubicación está lejos de los centros de examen » sin zoom; el punto del usuario siempre encima; cambiar la selección solo reestiliza dos marcadores; constantes para el punto del usuario; `loadCentreLocations` con caché de módulo; `ExamMap` dividido (escena Leaflet en `lib/mapScene.ts`, geolocalización en un hook) para que ningún fichero pase de ~200 líneas.

### 6.7 Revisión en móvil tras publicar (15/12/2026)

**Toque en el mapa.** A zoom de país, al tocar el centro del círculo de Madrid (el más grande) se seleccionaba Guadalajara: el renderer canvas da el clic al marcador **dibujado encima** cuyo radio + tolerancia (10 px) contiene el punto, y los pequeños van encima de los grandes. Regla nueva: los marcadores no gestionan el clic; un único manejador `click` del mapa elige, entre los centros dibujados, el de **menor distancia en píxeles** desde el punto tocado a su centro, siempre que esa distancia sea ≤ su radio actual + `MAP_TAP_TOLERANCE_PX` (10). Si el punto cae dentro del radio real de alguno, gana el más cercano de esos. Función pura `pickCentreAt(point, candidates: { slug, x, y, radius }[], tolerance): string | null` en `lib/mapView.ts` con pruebas (Madrid frente a Guadalajara con las cifras reales: tocar el centro de Madrid devuelve Madrid; tocar a 2 px del centro de Guadalajara devuelve Guadalajara; fuera de todo, null). El tooltip de escritorio sigue en los marcadores.

**Alto del mapa en móvil.** A 375 px la península llena el ancho y sobra la mitad del alto (Francia y Marruecos). En pantallas < 640 px el alto pasa a `min(58svh, 440px)`; en escritorio no cambia.

## 7. Tablas en móvil (15/12/2026)

A 375 px todas las tablas se salen de su tarjeta (hueco útil 301 px) y en las clasificaciones **el porcentaje queda oculto** a la derecha: provincia y centro 563 px, rankings 513, lista del mapa 399, tablas de autoescuela 336–417. Regla: **a 360 px de ancho de pantalla ninguna tabla necesita desplazamiento lateral** y el porcentaje de aprobados se ve siempre. Solo CSS y marcado; los datos y el escritorio (≥ 640 px) no cambian.

- Tarjetas: en < 640 px el relleno de `.card` que contiene una tabla baja a 0,75 rem y las celdas a `0.5rem 0.5rem`.
- Clasificaciones (provincia, centro, rankings por provincia y lista del mapa): en < 640 px se ocultan las columnas secundarias (« Exámenes », « A la primera », « Teórico del B » en rankings) y su dato pasa a una **segunda línea pequeña bajo el nombre** (« 1.234 exámenes · 52 % a la primera »), que en escritorio está oculta. La columna del porcentaje va a la derecha, alineada a la derecha y en negrita. « Pos. » se estrecha (« # » en móvil, con `aria-label` « Posición »). Ordenar (el selector que ya existe) sigue funcionando.
- Tablas de la página de autoescuela (5 columnas): en < 640 px se oculta « Aprobados » (el número de aprobados; el porcentaje y los exámenes siguen) y las cabeceras largas usan una versión corta (« % » en vez de « Porcentaje de aprobados », « 1.ª » en vez de « A la primera ») con el texto completo en `abbr title` o `aria-label`. Las de comparación (provincia y centros) igual: cabeceras cortas en móvil.
- Los textos de `<caption>` y de la tarjeta se ajustan al ancho (no deben cortarse).
- Ocultar columnas con una clase utilitaria (`.col-secondary { display: none }` bajo 640 px) aplicada a `th` y `td`; no duplicar tablas.

Criterio de aceptación: la sesión principal comprueba en el navegador a 360 y 375 px, en `/provincia/madrid`, `/centro-examen/madrid-madrid`, `/rankings`, `/autoescuela/z-0252-manlia` y `/mapa`, que `table.scrollWidth <= table.parentElement.clientWidth` y que se ve el porcentaje; y a 1024 px que las tablas son como antes. `npm test` y `tsc` verdes; las pruebas de render existentes siguen pasando (ajustar solo textos de cabecera si cambian).

**Desplazamiento al seleccionar (15/12/2026, a petición del titular).** Al elegir un centro (toque, « Cerca de mí ») la página se desplaza hasta que el borde superior del mapa queda en el borde superior de la pantalla (donde empieza la barra de navegación fija), en todos los anchos; así en móvil se ven a la vez el mapa y el porcentaje de la ficha. Sustituye a la regla de §6.6 de desplazar a la ficha con `block: 'nearest'`. Con `prefers-reduced-motion` el salto es instantáneo.
