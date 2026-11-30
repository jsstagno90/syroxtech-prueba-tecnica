import { z } from 'zod';
import type { PaymentMethod, SaleStatus } from './sales.js';

export const STATS_RANGES = ['30d', '90d', '12m'] as const;
export type StatsRange = (typeof STATS_RANGES)[number];

export const STATS_RANGE_LABELS: Record<StatsRange, string> = {
  '30d': 'Últimos 30 días',
  '90d': 'Últimos 90 días',
  '12m': 'Últimos 12 meses',
};

/** Máximo de días de un rango personalizado (3 años). */
export const MAX_STATS_DAYS = 3 * 366;

/**
 * Un rango fijo (30 días, 90 días, 12 meses) o uno personalizado con `from` y `to` (YYYY-MM-DD, inclusive).
 * Si vienen las fechas, mandan sobre `range`.
 */
export const statsQuerySchema = z
  .object({
    range: z.enum(STATS_RANGES).default('12m'),
    from: z.iso.date('Fecha inválida').optional(),
    to: z.iso.date('Fecha inválida').optional(),
  })
  .superRefine((query, ctx) => {
    if (!query.from !== !query.to) {
      ctx.addIssue({ code: 'custom', path: ['to'], message: 'Elegí las dos fechas' });
      return;
    }
    if (query.from && query.to) {
      if (query.to < query.from) ctx.addIssue({ code: 'custom', path: ['to'], message: 'Tiene que ser posterior a "desde"' });
      else if (daysBetween(query.from, query.to) > MAX_STATS_DAYS) {
        ctx.addIssue({ code: 'custom', path: ['to'], message: 'El rango puede ser de hasta 3 años' });
      }
    }
  });

/** Días entre dos fechas YYYY-MM-DD (sin contar horas ni zona horaria). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

/** Cómo agrupar según el largo del período: por día hasta ~6 semanas, por semana hasta ~6 meses, si no por mes. */
export function statsGranularity(from: string, to: string): 'day' | 'week' | 'month' {
  const days = daysBetween(from, to) + 1;
  return days <= 45 ? 'day' : days <= 190 ? 'week' : 'month';
}
export type StatsQuery = z.output<typeof statsQuerySchema>;

export interface StatsPeriod {
  /** Inicio del período (YYYY-MM-DD): día, semana o mes según el rango. */
  period: string;
  revenue: number;
  sales: number;
}

export interface StatsResponse {
  /** 'custom' cuando se pidieron fechas. */
  range: StatsRange | 'custom';
  /** Período efectivo, YYYY-MM-DD inclusive (en la zona de la tienda). */
  from: string;
  to: string;
  /** Cómo se agrupa la serie temporal. */
  granularity: 'day' | 'week' | 'month';
  kpis: {
    /** Ventas pagadas y no canceladas. */
    revenue: number;
    sales: number;
    averageTicket: number;
    customers: number;
    /** Porcentaje de ventas canceladas (0 a 100). */
    cancelledRate: number;
    discounts: number;
  };
  revenueByPeriod: StatsPeriod[];
  byStatus: { status: SaleStatus; count: number }[];
  byPaymentMethod: { method: PaymentMethod; count: number; revenue: number }[];
  byCategory: { categoryId: number | null; name: string; revenue: number; units: number }[];
  topCustomers: { email: string; name: string; revenue: number; orders: number }[];
}
