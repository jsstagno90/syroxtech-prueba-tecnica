import { z } from 'zod';
import { optionalText } from './common.js';

export const storeSettingsSchema = z.object({
  storeName: z.string().trim().min(2, 'Mínimo 2 caracteres').max(60, 'Máximo 60 caracteres'),
  contactEmail: z
    .union([z.email('Ingresá un correo válido').trim().toLowerCase(), z.literal('')])
    .transform((value) => value || null)
    .nullable(),
  contactPhone: optionalText(30),
  address: optionalText(200),
});

/** Logo de la tienda: una URL (normalmente la de una imagen subida) o null para volver al de fábrica. */
const logoSchema = z.url('URL de imagen inválida').nullable();

export const brandingSchema = z
  .object({ logoUrl: logoSchema, logoIconUrl: logoSchema })
  .partial()
  .refine((value) => Object.keys(value).length > 0, 'No hay nada para cambiar');

export const loyaltySettingsSchema = z.object({
  loyaltyEnabled: z.boolean(),
  amountPerPoint: z
    .number({ error: 'Ingresá un monto' })
    .positive('Tiene que ser mayor a 0')
    .max(10_000_000, 'Monto demasiado alto'),
});

export type StoreSettingsInput = z.input<typeof storeSettingsSchema>;
export type StoreSettingsDto = z.output<typeof storeSettingsSchema>;
export type BrandingDto = z.output<typeof brandingSchema>;
export type LoyaltySettingsInput = z.input<typeof loyaltySettingsSchema>;
export type LoyaltySettingsDto = z.output<typeof loyaltySettingsSchema>;

export interface StoreSettingsResponse {
  storeName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  logoUrl: string | null;
  logoIconUrl: string | null;
  loyaltyEnabled: boolean;
  amountPerPoint: number;
  updatedAt: string;
}

/** Lo que necesita la pantalla de login (pública) para mostrar la marca. */
export type StoreBranding = Pick<StoreSettingsResponse, 'storeName' | 'logoUrl' | 'logoIconUrl'>;

/** Puntos de un cliente: 1 cada `amountPerPoint` gastados, multiplicado por su nivel de membresía. */
export function calculatePoints(spent: number, amountPerPoint: number, multiplier = 1): number {
  if (amountPerPoint <= 0) return 0;
  return Math.floor((spent / amountPerPoint) * multiplier);
}

export interface LoyaltySummary {
  settings: Pick<StoreSettingsResponse, 'loyaltyEnabled' | 'amountPerPoint'>;
  /** Puntos acumulados por todos los clientes. */
  totalPoints: number;
  customersWithPoints: number;
}
