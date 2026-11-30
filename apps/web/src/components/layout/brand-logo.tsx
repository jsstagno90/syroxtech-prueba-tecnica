'use client';

import { ShoppingBag } from 'lucide-react';
import { siteConfig } from '@/config/site';
import { useBranding } from '@/features/settings/api';
import { cn } from '@/lib/utils';

interface BrandLogoProps {
  collapsed?: boolean;
  className?: string;
  /** Alto del logo: el login lo muestra más grande. */
  size?: 'md' | 'lg';
}

/**
 * Logo de la tienda: el que se sube en Configuración o, si no hay, el de las variables de entorno.
 * Sin ninguno de los dos, muestra un ícono genérico con el nombre.
 */
export function BrandLogo({ collapsed = false, className, size = 'md' }: BrandLogoProps) {
  const branding = useBranding();
  const height = size === 'lg' ? 'h-16' : 'h-10';

  // Mientras carga se reserva el lugar, para que no aparezca un logo y después otro.
  if (branding.isPending) return <div className={cn(height, className)} aria-hidden />;

  const name = branding.data?.storeName ?? siteConfig.name;
  const logo = branding.data?.logoUrl ?? siteConfig.logo;
  // Con el menú cerrado: el ícono subido; si no hay, el logo subido achicado; si no, el de fábrica.
  const icon = branding.data?.logoIconUrl ?? branding.data?.logoUrl ?? siteConfig.logoIcon;
  const src = collapsed ? icon : logo;

  if (src) {
    return (
      <div className={cn('flex items-center', className)}>
        {/* eslint-disable-next-line @next/next/no-img-element -- logo subido por la tienda, no necesita optimización */}
        <img
          src={src}
          alt={name}
          className={cn('shrink-0 object-contain', collapsed ? 'size-9' : cn(height, 'w-auto max-w-full'))}
        />
      </div>
    );
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <span className="bg-primary text-primary-foreground grid size-8 shrink-0 place-items-center rounded-lg">
        <ShoppingBag className="size-4" />
      </span>
      {!collapsed && <span className="truncate font-semibold tracking-tight">{name}</span>}
    </div>
  );
}
