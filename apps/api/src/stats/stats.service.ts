import { Injectable } from '@nestjs/common';
import {
  PAYMENT_METHODS,
  SALE_STATUSES,
  type PaymentMethod,
  type SaleStatus,
  statsGranularity,
  todayInStore,
  type StatsQuery,
  type StatsRange,
  type StatsResponse,
} from '@admin/shared';
import type { Prisma } from '../generated/prisma/client.js';
import { toNumber } from '../common/http/decimal.js';
import { PrismaService } from '../prisma/prisma.service.js';

const STORE_TIME_ZONE = 'America/Argentina/Buenos_Aires';

/** "2026-11-30" menos n días, sin pasar por la zona horaria. */
const minusDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);

/** Los rangos fijos: desde qué día arrancan y cómo se agrupan. */
const RANGES: Record<StatsRange, { granularity: StatsResponse['granularity']; from: (today: string) => string }> = {
  '30d': { granularity: 'day', from: (today) => minusDays(today, 29) },
  '90d': { granularity: 'week', from: (today) => minusDays(today, 89) },
  // Del primer día del mes, 11 meses atrás: 12 meses completos contando el actual.
  '12m': {
    granularity: 'month',
    from: (today) => {
      const [year, month] = today.split('-').map(Number) as [number, number];
      const start = new Date(Date.UTC(year, month - 12, 1));
      return start.toISOString().slice(0, 10);
    },
  },
};

/** Inicio de un día de la tienda (Argentina, UTC-3 todo el año) como instante. */
const startOfStoreDay = (day: string) => new Date(`${day}T00:00:00-03:00`);

const NOT_CANCELLED = { status: { not: 'CANCELLED' } } satisfies Prisma.SaleWhereInput;
const REVENUE = { paymentStatus: 'PAID', status: { not: 'CANCELLED' } } satisfies Prisma.SaleWhereInput;

@Injectable()
export class StatsService {
  constructor(private readonly prisma: PrismaService) {}

  async get(query: StatsQuery): Promise<StatsResponse> {
    // Un rango personalizado manda sobre el fijo; la granularidad sale del largo del período.
    const custom = !!(query.from && query.to);
    const toDay = custom ? query.to! : todayInStore();
    const fromDay = custom ? query.from! : RANGES[query.range].from(toDay);
    const granularity = custom ? statsGranularity(fromDay, toDay) : RANGES[query.range].granularity;
    const from = startOfStoreDay(fromDay);
    const until = startOfStoreDay(minusDays(toDay, -1)); // exclusivo: el día siguiente a "hasta"

    // Los períodos se arman en la zona de la tienda y se completan los que no tuvieron ventas.
    const periods = await this.prisma.$queryRaw<{ period: string; sales: number; revenue: number }[]>`
      WITH periods AS (
        SELECT generate_series(
          date_trunc(${granularity}, ${fromDay}::date::timestamp),
          date_trunc(${granularity}, ${toDay}::date::timestamp),
          ('1 ' || ${granularity})::interval
        ) AS period
      )
      SELECT
        to_char(p.period, 'YYYY-MM-DD') AS period,
        count(s.id)::int AS sales,
        coalesce(sum(s.total) FILTER (WHERE s.payment_status::text = 'PAID' AND s.status::text <> 'CANCELLED'), 0)::float AS revenue
      FROM periods p
      LEFT JOIN sales s
        ON date_trunc(${granularity}, (s.created_at AT TIME ZONE 'UTC') AT TIME ZONE ${STORE_TIME_ZONE}) = p.period
        AND s.created_at >= ${from} AND s.created_at < ${until}
      GROUP BY p.period
      ORDER BY p.period`;

    const inRange = { createdAt: { gte: from, lt: until } } satisfies Prisma.SaleWhereInput;

    const [count, revenue, customers, discounts, byStatus, byMethod, byCategory, topCustomers] = await Promise.all([
      this.prisma.sale.count({ where: inRange }),
      this.prisma.sale.aggregate({ where: { ...inRange, ...REVENUE }, _sum: { total: true }, _count: true }),
      this.prisma.sale.findMany({ where: { ...inRange, ...NOT_CANCELLED }, distinct: ['customerEmail'], select: { id: true } }),
      this.prisma.sale.aggregate({ where: { ...inRange, ...NOT_CANCELLED }, _sum: { discountAmount: true } }),
      this.prisma.sale.groupBy({ by: ['status'], where: inRange, _count: true }),
      this.prisma.sale.groupBy({ by: ['paymentMethod'], where: { ...inRange, ...NOT_CANCELLED }, _count: true, _sum: { total: true } }),
      this.prisma.$queryRaw<{ category_id: number | null; name: string; revenue: number; units: number }[]>`
        SELECT c.id AS category_id,
          coalesce(concat_ws(' › ', parent.name, c.name), 'Productos eliminados') AS name,
          sum(i.subtotal)::float AS revenue, sum(i.quantity)::int AS units
        FROM sale_items i
        JOIN sales s ON s.id = i.sale_id
        LEFT JOIN products p ON p.id = i.product_id
        LEFT JOIN categories c ON c.id = p.category_id
        LEFT JOIN categories parent ON parent.id = c.parent_id
        WHERE s.status::text <> 'CANCELLED' AND s.created_at >= ${from} AND s.created_at < ${until}
        GROUP BY c.id, c.name, parent.name
        ORDER BY revenue DESC
        LIMIT 8`,
      this.prisma.$queryRaw<{ email: string; name: string; revenue: number; orders: number }[]>`
        SELECT lower(customer_email) AS email, (array_agg(customer_name ORDER BY created_at DESC))[1] AS name,
          sum(total)::float AS revenue, count(*)::int AS orders
        FROM sales
        WHERE status::text <> 'CANCELLED' AND created_at >= ${from} AND created_at < ${until}
        GROUP BY lower(customer_email)
        ORDER BY revenue DESC
        LIMIT 5`,
    ]);

    const revenueTotal = toNumber(revenue._sum.total ?? 0);
    const statusCount = new Map(byStatus.map((row) => [row.status, row._count]));
    const methodRows = new Map(byMethod.map((row) => [row.paymentMethod, row]));

    return {
      range: custom ? 'custom' : query.range,
      from: fromDay,
      to: toDay,
      granularity,
      kpis: {
        revenue: revenueTotal,
        sales: count,
        averageTicket: revenue._count ? Math.round((revenueTotal / revenue._count) * 100) / 100 : 0,
        customers: customers.length,
        cancelledRate: count ? Math.round(((statusCount.get('CANCELLED') ?? 0) / count) * 1000) / 10 : 0,
        discounts: toNumber(discounts._sum.discountAmount ?? 0),
      },
      revenueByPeriod: periods.map(({ period, sales, revenue: amount }) => ({ period, sales, revenue: amount })),
      byStatus: SALE_STATUSES.map((status: SaleStatus) => ({ status, count: statusCount.get(status) ?? 0 })),
      byPaymentMethod: PAYMENT_METHODS.map((method: PaymentMethod) => ({
        method,
        count: methodRows.get(method)?._count ?? 0,
        revenue: toNumber(methodRows.get(method)?._sum.total ?? 0),
      })),
      byCategory: byCategory.map((row) => ({ categoryId: row.category_id, name: row.name, revenue: row.revenue, units: row.units })),
      topCustomers,
    };
  }
}
