import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  calculatePoints,
  type CreateCustomerDto,
  type UpdateCustomerDto,
  resolveTier,
  type CustomerListQuery,
  type CustomerResponse,
  type LoyaltySummary,
  type MembershipTierRef,
  type PaginatedResponse,
  type TierColor,
} from '@admin/shared';
import { Prisma } from '../generated/prisma/client.js';
import { toNumber } from '../common/http/decimal.js';
import { paginate, toPrismaPage } from '../common/http/pagination.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SettingsService } from '../settings/settings.service.js';

interface CustomerRow {
  email: string;
  name: string;
  phone: string | null;
  notes: string | null;
  orders_count: number;
  total_spent: number;
  customer_since: Date;
  last_order_at: Date | null;
  bonus_points: number;
  has_profile: boolean;
}

type Tier = MembershipTierRef & { minPoints: number };

/** Columnas por las que se puede ordenar (lista cerrada: nunca se interpola lo que manda el cliente). */
const SORT_COLUMNS = {
  lastOrderAt: 'last_order_at',
  ordersCount: 'orders_count',
  totalSpent: 'total_spent',
  name: 'name',
} as const;

/**
 * Los clientes salen de las ventas agrupadas por correo (en minúscula) y de las fichas cargadas a mano.
 * Un FULL JOIN los une: un cliente puede tener ventas, ficha o las dos.
 * Si hay ficha, nombre y teléfono salen de ahí; si no, de su última compra.
 * Gasto y pedidos no cuentan las ventas canceladas.
 */
const CUSTOMERS_CTE = Prisma.sql`
  WITH from_sales AS (
    SELECT
      lower(customer_email) AS email,
      (array_agg(customer_name ORDER BY created_at DESC))[1] AS name,
      (array_agg(customer_phone ORDER BY created_at DESC))[1] AS phone,
      (count(*) FILTER (WHERE status::text <> 'CANCELLED'))::int AS orders_count,
      coalesce(sum(total) FILTER (WHERE status::text <> 'CANCELLED'), 0)::float AS total_spent,
      min(created_at) AS first_order_at,
      max(created_at) AS last_order_at
    FROM sales
    GROUP BY lower(customer_email)
  ),
  customers AS (
    SELECT
      coalesce(p.email, s.email) AS email,
      coalesce(p.name, s.name) AS name,
      coalesce(p.phone, s.phone) AS phone,
      p.notes,
      coalesce(s.orders_count, 0) AS orders_count,
      coalesce(s.total_spent, 0)::float AS total_spent,
      coalesce(s.first_order_at, p.created_at) AS customer_since,
      s.last_order_at,
      coalesce(p.bonus_points, 0) AS bonus_points,
      p.id IS NOT NULL AS has_profile
    FROM from_sales s
    FULL OUTER JOIN customer_profiles p ON p.email = s.email
  )`;

@Injectable()
export class CustomersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: SettingsService,
  ) {}

  async findAll(query: CustomerListQuery): Promise<PaginatedResponse<CustomerResponse>> {
    const [tiers, settings] = await Promise.all([this.getTiers(), this.settings.get()]);
    const where = this.buildWhere(query, tiers, settings.amountPerPoint);

    // Los puntos dependen del nivel, así que ese orden se resuelve en memoria.
    if (query.sortBy === 'points') {
      const rows = await this.prisma.$queryRaw<CustomerRow[]>`${CUSTOMERS_CTE} SELECT * FROM customers ${where}`;
      const all = await this.enrich(rows, tiers);
      all.sort((a, b) => (query.sortOrder === 'asc' ? a.points - b.points : b.points - a.points) || b.totalSpent - a.totalSpent);
      const { skip, take } = toPrismaPage(query);
      return paginate(all.slice(skip, skip + take), all.length, query);
    }

    const column = SORT_COLUMNS[query.sortBy ?? 'lastOrderAt'];
    // Los que todavía no compraron van al final al ordenar por última compra.
    const direction = query.sortBy && query.sortOrder === 'asc' ? 'ASC' : 'DESC';
    const { skip, take } = toPrismaPage(query);
    const [rows, [{ total }]] = await Promise.all([
      this.prisma.$queryRaw<CustomerRow[]>`
        ${CUSTOMERS_CTE}
        SELECT * FROM customers ${where}
        ORDER BY ${Prisma.raw(`${column} ${direction} NULLS LAST`)}, email ASC
        LIMIT ${take} OFFSET ${skip}`,
      this.prisma.$queryRaw<{ total: number }[]>`${CUSTOMERS_CTE} SELECT count(*)::int AS total FROM customers ${where}`,
    ]);
    return paginate(await this.enrich(rows, tiers), total, query);
  }

  /** Puntos de nivel de cada cliente: alcanza para contar miembros por nivel. */
  async levelPointsByCustomer(): Promise<number[]> {
    const [settings, rows] = await Promise.all([
      this.settings.get(),
      this.prisma.$queryRaw<{ total_spent: number; bonus_points: number }[]>`
        ${CUSTOMERS_CTE} SELECT total_spent, bonus_points FROM customers`,
    ]);
    return rows.map((row) => levelPoints(row, settings.amountPerPoint));
  }

  async loyaltySummary(): Promise<LoyaltySummary> {
    const [settings, tiers, rows] = await Promise.all([
      this.settings.get(),
      this.getTiers(),
      this.prisma.$queryRaw<{ total_spent: number; bonus_points: number }[]>`
        ${CUSTOMERS_CTE} SELECT total_spent, bonus_points FROM customers`,
    ]);
    const points = rows.map((row) => totalPoints(row, settings.amountPerPoint, tiers));
    return {
      settings: { loyaltyEnabled: settings.loyaltyEnabled, amountPerPoint: settings.amountPerPoint },
      totalPoints: settings.loyaltyEnabled ? points.reduce((acc, value) => acc + value, 0) : 0,
      customersWithPoints: settings.loyaltyEnabled ? points.filter((value) => value > 0).length : 0,
    };
  }

  /** Alta manual. Si el correo ya tiene ventas, se avisa: ese cliente ya existe y se edita. */
  async create(dto: CreateCustomerDto): Promise<CustomerResponse> {
    await this.assertNotExists(dto.email);
    await this.prisma.customerProfile.create({ data: dto });
    return this.findOne(dto.email);
  }

  /**
   * Edita la ficha. Un cliente que solo salía de sus ventas todavía no tiene ficha:
   * se crea en ese momento, partiendo de los datos de su última compra.
   */
  async update(email: string, dto: UpdateCustomerDto): Promise<CustomerResponse> {
    const current = await this.findOne(email);
    await this.prisma.customerProfile.upsert({
      where: { email },
      update: dto,
      create: {
        email,
        name: dto.name ?? current.name,
        phone: dto.phone !== undefined ? dto.phone : current.phone,
        notes: dto.notes ?? null,
        bonusPoints: dto.bonusPoints ?? 0,
      },
    });
    return this.findOne(email);
  }

  async findOne(email: string): Promise<CustomerResponse> {
    const rows = await this.prisma.$queryRaw<CustomerRow[]>`${CUSTOMERS_CTE} SELECT * FROM customers WHERE email = ${email}`;
    if (!rows.length) throw new NotFoundException(`No hay ningún cliente con el correo ${email}`);
    const [customer] = await this.enrich(rows, await this.getTiers());
    return customer!;
  }

  private async assertNotExists(email: string) {
    const [profile, sale] = await Promise.all([
      this.prisma.customerProfile.findUnique({ where: { email }, select: { id: true } }),
      this.prisma.sale.findFirst({ where: { customerEmail: { equals: email, mode: 'insensitive' } }, select: { id: true } }),
    ]);
    if (profile || sale) throw new ConflictException(`Ya existe un cliente con el correo ${email}: editalo desde el listado`);
  }

  private buildWhere(query: CustomerListQuery, tiers: Tier[], amountPerPoint: number) {
    const conditions: Prisma.Sql[] = [];
    if (query.search) {
      const term = `%${query.search}%`;
      conditions.push(Prisma.sql`(name ILIKE ${term} OR email ILIKE ${term})`);
    }
    if (query.tierId) {
      const sorted = [...tiers].sort((a, b) => a.minPoints - b.minPoints);
      const index = sorted.findIndex((tier) => tier.id === query.tierId);
      if (index === -1) conditions.push(Prisma.sql`false`);
      else {
        // Mismo cálculo que levelPoints(), pero en SQL para poder paginar.
        const points = amountPerPoint > 0 ? Prisma.sql`(floor(total_spent / ${amountPerPoint}) + bonus_points)` : Prisma.sql`bonus_points`;
        conditions.push(Prisma.sql`${points} >= ${sorted[index]!.minPoints}`);
        const next = sorted[index + 1];
        if (next) conditions.push(Prisma.sql`${points} < ${next.minPoints}`);
      }
    }
    return conditions.length ? Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}` : Prisma.empty;
  }

  private async getTiers(): Promise<Tier[]> {
    const tiers = await this.prisma.membershipTier.findMany({ orderBy: { minPoints: 'asc' } });
    return tiers.map((tier) => ({
      id: tier.id,
      name: tier.name,
      color: tier.color as TierColor,
      minPoints: tier.minPoints,
      pointsMultiplier: toNumber(tier.pointsMultiplier),
    }));
  }

  private async enrich(rows: CustomerRow[], tiers: Tier[]): Promise<CustomerResponse[]> {
    const settings = await this.settings.get();
    return rows.map((row) => {
      const level = levelPoints(row, settings.amountPerPoint);
      const tier = resolveTier(level, tiers);
      return {
        email: row.email,
        name: row.name,
        phone: row.phone,
        notes: row.notes,
        ordersCount: row.orders_count,
        totalSpent: row.total_spent,
        customerSince: row.customer_since.toISOString(),
        lastOrderAt: row.last_order_at?.toISOString() ?? null,
        tier: tier && { id: tier.id, name: tier.name, color: tier.color, pointsMultiplier: tier.pointsMultiplier },
        levelPoints: level,
        points: settings.loyaltyEnabled ? totalPoints(row, settings.amountPerPoint, tiers) : row.bonus_points,
        bonusPoints: row.bonus_points,
        hasProfile: row.has_profile,
      };
    });
  }
}

type PointsRow = Pick<CustomerRow, 'total_spent' | 'bonus_points'>;

/**
 * Puntos de nivel: los de las compras sin multiplicar, más los cargados a mano.
 * El nivel sale de acá (no de los puntos multiplicados, que dependen del propio nivel).
 */
function levelPoints(row: PointsRow, amountPerPoint: number): number {
  return calculatePoints(row.total_spent, amountPerPoint) + row.bonus_points;
}

/** Puntos que ve el cliente: los de las compras multiplicados por su nivel, más los extra. */
function totalPoints(row: PointsRow, amountPerPoint: number, tiers: Tier[]): number {
  const tier = resolveTier(levelPoints(row, amountPerPoint), tiers);
  return calculatePoints(row.total_spent, amountPerPoint, tier?.pointsMultiplier ?? 1) + row.bonus_points;
}
