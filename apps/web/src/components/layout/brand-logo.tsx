import { ShoppingBag } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  collapsed?: boolean;
  className?: string;
  name?: string;
  /** Alto del logo: el login lo muestra más grande. */
  size?: 'md' | 'lg';
}

/**
 * Logo de la tienda (se configura con NEXT_PUBLIC_STORE_LOGO). Sin logo cargado,
 * muestra un ícono genérico con el nombre guardado en Configuración.
 */
export function BrandLogo({ collapsed = false, className, name, size = 'md' }: BrandLogoProps) {
  const label = name ?? siteConfig.name;
  const src = collapsed ? siteConfig.logoIcon : siteConfig.logo;

  if (src) {
    return (
      <div className={cn('flex items-center', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático, no necesita optimización */}
        <img src={src} alt={label} className={cn('w-auto shrink-0', size === 'lg' ? 'h-16' : 'h-10')} />
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="bg-primary text-primary-foreground grid size-8 shrink-0 place-items-center rounded-lg">
        <ShoppingBag className="size-4" />
      </span>
      {!collapsed && <span className="truncate font-semibold tracking-tight">{label}</span>}
    </div>
  );
}
