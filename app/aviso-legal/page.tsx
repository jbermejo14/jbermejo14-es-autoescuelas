import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { getTitular, valorOPendiente, FECHA_TEXTOS_LEGALES, type Titular } from '@/lib/legal';
import { legalMetadata, LEGAL_PATHS } from '@/lib/legalPages';
import { SITE_NAME } from '@/lib/site';
import { DGT_LISTING_URL } from '@/lib/texts';

const RUTA = LEGAL_PATHS['aviso-legal'];

export const metadata: Metadata = legalMetadata('aviso-legal');

export default function AvisoLegalPage() {
  const titular = getTitular();
  const dato = (campo: keyof Titular) => valorOPendiente(titular, campo);

  return (
    <main className="main-wrapper">
      <Breadcrumbs
        items={[
          { name: 'Inicio', url: '/' },
          { name: 'Aviso legal', url: RUTA }
        ]}
      />
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-4">Aviso legal</h1>
      <div className="card legal-text">
        <h2>Datos del titular</h2>
        <p>
          En cumplimiento del artículo 10 de la Ley 34/2002, de servicios de la sociedad de la información y de comercio electrónico (LSSI), se informa de que el titular de este sitio web es:
        </p>
        <ul>
          <li>Titular: {dato('nombre')}</li>
          <li>NIF: {dato('nif')}</li>
          <li>Domicilio: {dato('domicilio')}</li>
          <li>Correo electrónico de contacto: {dato('email')}</li>
          {titular.tipo === 'empresa' && <li>Datos del Registro Mercantil: {dato('registroMercantil')}</li>}
        </ul>

        <h2>Objeto del sitio</h2>
        <p>
          {SITE_NAME} ofrece el porcentaje de aprobados de las autoescuelas españolas en los exámenes de la DGT, por provincia, centro de examen y autoescuela, calculado a partir de los microdatos oficiales de exámenes por autoescuela de la Dirección General de Tráfico. Los datos cubren los últimos 12 meses publicados.
        </p>

        <h2>Carácter independiente y orientativo</h2>
        <p>
          Este sitio es independiente. No es una web de ninguna administración pública ni de ninguna autoescuela. Los porcentajes describen resultados de exámenes, no la calidad de la enseñanza: dependen también del centro de examen, del número de alumnos presentados y de cuándo presenta cada autoescuela a sus alumnos. No deben usarse como única razón para elegir autoescuela.
        </p>

        <h2>Limitación de responsabilidad</h2>
        <p>
          El titular procura que los datos y cálculos sean correctos y estén actualizados, pero no garantiza su exactitud ni su vigencia. No se responsabiliza de las decisiones tomadas ni de los perjuicios derivados del uso de los datos.
        </p>

        <h2>Propiedad intelectual y datos de terceros</h2>
        <p>
          Los textos, el diseño, el código, el logotipo y demás contenidos del sitio son propiedad del titular o se usan con autorización, y están protegidos por la normativa de propiedad intelectual. No se permite su reproducción, distribución o transformación sin permiso expreso, salvo para uso personal y citando la fuente.
        </p>
        <p>
          Los datos de exámenes proceden de la DGT (<a href={DGT_LISTING_URL} target="_blank" rel="noopener noreferrer">microdatos de exámenes por autoescuela</a>) y se reutilizan citando la fuente. Los nombres se muestran como en la fuente, con capitalización normalizada y la Ñ restaurada; la fuente no incluye tildes.
        </p>

        <h2>Enlaces a terceros</h2>
        <p>
          El sitio puede enlazar a páginas de terceros, como la web de la DGT. El titular no controla esos sitios ni responde de su contenido o de sus políticas.
        </p>

        <h2>Legislación aplicable</h2>
        <p>
          Este aviso se rige por la legislación española. Para cualquier controversia serán competentes los juzgados y tribunales que correspondan conforme a la normativa aplicable.
        </p>

        <p className="text-xs text-muted">Última revisión: {FECHA_TEXTOS_LEGALES}</p>
      </div>
    </main>
  );
}
