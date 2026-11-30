'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, RotateCcw } from 'lucide-react';
import { toast } from 'sonner';
import { UPLOAD_IMAGE_TYPES, type StoreSettingsResponse, type UploadImageResponse } from '@admin/shared';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { siteConfig } from '@/config/site';
import { toCompressedDataUrl } from '@/features/products/image-gallery-field';
import { apiClient } from '@/lib/api/client';
import { cn } from '@/lib/utils';
import { useUpdateBranding } from './api';

type LogoField = 'logoUrl' | 'logoIconUrl';

const SLOTS: { field: LogoField; title: string; hint: string; fallback: string; square?: boolean }[] = [
  {
    field: 'logoUrl',
    title: 'Logo',
    hint: 'Se ve en el login y arriba del menú. Mejor horizontal y con fondo transparente (PNG).',
    fallback: siteConfig.logo,
  },
  {
    field: 'logoIconUrl',
    title: 'Ícono (opcional)',
    hint: 'Para el menú cerrado. Mejor cuadrado. Si no subís uno, se usa el logo achicado.',
    fallback: siteConfig.logoIcon,
    square: true,
  },
];

/** Logo de la tienda: se guarda apenas se sube y se ve al instante en el menú y en el login. */
export function LogoCard({ settings }: { settings: StoreSettingsResponse }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ImagePlus className="size-4" /> Logo
        </CardTitle>
        <CardDescription>Subí el logo de la tienda (JPG, PNG o WebP). Se aplica al instante.</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 sm:grid-cols-2">
        {SLOTS.map((slot) => (
          <LogoSlot
            key={slot.field}
            {...slot}
            current={settings[slot.field]}
            // Sin ícono propio, el menú cerrado muestra el logo subido achicado.
            fallback={slot.field === 'logoIconUrl' ? (settings.logoUrl ?? slot.fallback) : slot.fallback}
          />
        ))}
      </CardContent>
    </Card>
  );
}

function LogoSlot({
  field,
  title,
  hint,
  fallback,
  square,
  current,
}: (typeof SLOTS)[number] & { current: string | null }) {
  const input = useRef<HTMLInputElement>(null);
  const update = useUpdateBranding();
  const [uploading, setUploading] = useState(false);
  const busy = uploading || update.isPending;
  const preview = current ?? fallback;

  const upload = async (file: File | undefined) => {
    if (!file) return;
    if (!(UPLOAD_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      toast.error('Usá una imagen JPG, PNG o WebP');
      return;
    }
    setUploading(true);
    try {
      const { url } = await apiClient.post<UploadImageResponse>('uploads/images', {
        dataUrl: await toCompressedDataUrl(file, 800),
      });
      await update.mutateAsync({ [field]: url });
      toast.success(`${title.replace(' (opcional)', '')} actualizado`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo subir la imagen');
    } finally {
      setUploading(false);
      if (input.current) input.current.value = '';
    }
  };

  const reset = async () => {
    try {
      await update.mutateAsync({ [field]: null });
      toast.success('Volvió al de fábrica');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo quitar');
    }
  };

  return (
    <div className="grid content-start gap-2">
      <p className="text-sm font-medium">{title}</p>
      <div className="bg-muted/40 flex h-28 items-center justify-center overflow-hidden rounded-lg border border-dashed p-3">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- vista previa de una imagen subida
          <img src={preview} alt={title} className={cn('object-contain', square ? 'size-16' : 'max-h-full max-w-full')} />
        ) : (
          <span className="text-muted-foreground text-xs">Sin imagen</span>
        )}
      </div>
      <p className="text-muted-foreground text-xs">{hint}</p>
      <div className="flex flex-wrap gap-2">
        <input
          ref={input}
          type="file"
          accept={UPLOAD_IMAGE_TYPES.join(',')}
          className="hidden"
          aria-label={`Subir ${title}`}
          onChange={(event) => upload(event.target.files?.[0])}
        />
        <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
          {current ? 'Cambiar' : 'Subir imagen'}
        </Button>
        {current && (
          <Button type="button" size="sm" variant="ghost" disabled={busy} onClick={reset}>
            <RotateCcw /> Quitar
          </Button>
        )}
      </div>
    </div>
  );
}
