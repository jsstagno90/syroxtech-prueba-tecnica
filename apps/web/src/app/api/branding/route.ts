import type { StoreBranding } from '@admin/shared';
import { API_URL } from '@/lib/server/backend';

/**
 * Nombre y logo de la tienda, sin sesión: los necesita la pantalla de login.
 * Si la API no responde, el panel usa el logo de las variables de entorno.
 */
export async function GET() {
  try {
    const response = await fetch(new URL('/api/settings/branding', API_URL), { cache: 'no-store' });
    if (!response.ok) throw new Error(String(response.status));
    return Response.json((await response.json()) as StoreBranding);
  } catch {
    return Response.json({ storeName: null, logoUrl: null, logoIconUrl: null }, { status: 502 });
  }
}
