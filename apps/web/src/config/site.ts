/**
 * Configuración de la tienda. El panel es genérico: para otro e-commerce
 * alcanza con cambiar estas variables de entorno.
 */
export const siteConfig = {
  name: process.env.NEXT_PUBLIC_STORE_NAME ?? 'Tennis Star',
  /** Logo completo y versión chica (menú cerrado). Vacíos = ícono genérico con el nombre. */
  logo: process.env.NEXT_PUBLIC_STORE_LOGO ?? '/logo.svg',
  logoIcon: process.env.NEXT_PUBLIC_STORE_LOGO_ICON ?? '/logo-icon.svg',
  locale: process.env.NEXT_PUBLIC_LOCALE ?? 'es-AR',
  currency: process.env.NEXT_PUBLIC_CURRENCY ?? 'ARS',
  timeZone: process.env.NEXT_PUBLIC_TIME_ZONE ?? 'America/Argentina/Buenos_Aires',
};

/** Nombre de la cookie httpOnly donde vive el token de sesión. */
export const SESSION_COOKIE = 'admin_session';
