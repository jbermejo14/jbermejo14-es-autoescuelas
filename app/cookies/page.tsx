import type { Metadata } from 'next';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { FECHA_TEXTOS_LEGALES } from '@/lib/legal';
import { legalMetadata, LEGAL_PATHS } from '@/lib/legalPages';

const RUTA = LEGAL_PATHS['cookies'];
const URL_COOKIES_GOOGLE = 'https://policies.google.com/technologies/cookies?hl=es';

export const metadata: Metadata = legalMetadata('cookies');

export default function CookiesPage() {
  return (
    <main className="main-wrapper">
      <Breadcrumbs
        items={[
          { name: 'Inicio', url: '/' },
          { name: 'Cookies', url: RUTA }
        ]}
      />
      <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight mb-4">Política de cookies</h1>
      <div className="card legal-text">
        <h2>Qué son las cookies</h2>
        <p>
          Las cookies y tecnologías similares (como el almacenamiento local del navegador) guardan pequeños datos en tu dispositivo. Se regulan en el artículo 22.2 de la LSSI y en la Guía sobre el uso de las cookies de la AEPD.
        </p>

        <h2>Qué usa esta web</h2>
        <div className="table-responsive mb-4">
          <table className="guide-table">
            <caption className="text-left text-sm text-muted p-3">Cookies y almacenamiento local que usa esta web</caption>
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Finalidad</th>
                <th scope="col">Tipo</th>
                <th scope="col">Caducidad</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row"><code>ododex-theme</code> (localStorage)</th>
                <td>Recordar el tema claro u oscuro que eliges.</td>
                <td>Técnica, exenta de consentimiento</td>
                <td>Sin caducidad</td>
              </tr>
              <tr>
                <th scope="row">Cookies de Google AdSense</th>
                <td>Publicidad y medición. Solo se instalan si aceptas en el mensaje de consentimiento.</td>
                <td>Publicitaria y de medición, de tercero</td>
                <td>Según Google</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>
          Esta web no usa cookies de análisis ni carga recursos de terceros salvo la publicidad, si está activada.
        </p>
        <p>
          Más información sobre las cookies de Google en <a href={URL_COOKIES_GOOGLE} target="_blank" rel="noopener noreferrer">policies.google.com</a>.
        </p>

        <h2>Cambiar o retirar el consentimiento</h2>
        <p>
          El consentimiento se pide con la plataforma de gestión del consentimiento (CMP) de Google. Puedes cambiar tu elección en cualquier momento con el botón «Configurar cookies» del pie de página. El botón solo aparece cuando la publicidad está activa.
        </p>

        <h2>Borrar cookies desde el navegador</h2>
        <p>
          Puedes bloquear o eliminar las cookies y el almacenamiento local desde los ajustes de privacidad de tu navegador. Si borras <code>ododex-theme</code>, la web volverá al tema de tu sistema.
        </p>

        <p className="text-xs text-muted">Última revisión: {FECHA_TEXTOS_LEGALES}</p>
      </div>
    </main>
  );
}
