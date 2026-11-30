import { z } from 'zod';
import { createListQuerySchema, optionalText } from './common.js';
import type { MembershipTierRef } from './memberships.js';

export const customerListQuerySchema = createListQuerySchema([
  'lastOrderAt',
  'ordersCount',
  'totalSpent',
  'name',
  'points',
] as const).extend({
  tierId: z.coerce.number().int().positive().optional(),
});

export type CustomerListQuery = z.output<typeof customerListQuerySchema>;

const customerFields = {
  name: z.string().trim().min(2, 'Mínimo 2 caracteres').max(120, 'Máximo 120 caracteres'),
  phone: optionalText(30),
  notes: optionalText(500),
  /** Puntos cargados a mano; negativos para descontar. Se suman a los que dan las compras. */
  bonusPoints: z
    .number({ error: 'Ingresá un número' })
    .int('Tiene que ser un número entero')
    .min(-1_000_000, 'Número demasiado bajo')
    .max(1_000_000, 'Número demasiado alto'),
};

/** Alta manual. El correo lo une con sus ventas (pasadas y futuras), por eso no se cambia después. */
export const createCustomerSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email('Ingresá un correo válido')),
  name: customerFields.name,
  phone: customerFields.phone.default(null),
  notes: customerFields.notes.default(null),
  bonusPoints: customerFields.bonusPoints.default(0),
});

export const updateCustomerSchema = z.object(customerFields).partial();

/** El correo en la URL (`/customers/ana@mail.com`). */
export const customerEmailParamSchema = z.string().trim().toLowerCase().pipe(z.email('Correo inválido'));

export type CreateCustomerInput = z.input<typeof createCustomerSchema>;
export type CreateCustomerDto = z.output<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.input<typeof updateCustomerSchema>;
export type UpdateCustomerDto = z.output<typeof updateCustomerSchema>;

/**
 * Un cliente sale de sus ventas (se identifica por el correo) o de una ficha cargada a mano.
 * Si tiene ficha, sus datos tienen prioridad. Gasto y pedidos cuentan solo ventas no canceladas.
 */
export interface CustomerResponse {
  email: string;
  name: string;
  phone: string | null;
  notes: string | null;
  ordersCount: number;
  totalSpent: number;
  /** Primera compra o, si todavía no compró, cuándo se cargó. */
  customerSince: string;
  /** null si todavía no compró. */
  lastOrderAt: string | null;
  tier: MembershipTierRef | null;
  /** Total: los de las compras más los cargados a mano. */
  /** Puntos que definen el nivel: los de las compras sin multiplicar, más los extra. */
  levelPoints: number;
  points: number;
  bonusPoints: number;
  /** true si tiene ficha cargada a mano (alta manual o datos editados). */
  hasProfile: boolean;
}
