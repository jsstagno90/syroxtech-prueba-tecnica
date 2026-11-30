import type { CreateCustomerDto, CustomerResponse, UpdateCustomerDto } from '@admin/shared';
import { createResourceApi } from '@/lib/api/resource';
import { createResourceHooks } from '@/lib/api/resource-hooks';
import type { ListParams } from '@/lib/api/types';

export type CustomerSortKey = 'lastOrderAt' | 'ordersCount' | 'totalSpent' | 'name' | 'points';

export interface CustomerFilters {
  tierId?: number;
}

/** Los clientes se identifican por su correo: es lo que los une con sus ventas. */
export const customersApi = createResourceApi<
  CustomerResponse,
  CreateCustomerDto,
  UpdateCustomerDto,
  ListParams<CustomerSortKey> & CustomerFilters
>('customers');

export const customerHooks = createResourceHooks(customersApi, {
  key: 'customers',
  // Los puntos y los niveles dependen de los clientes.
  invalidates: ['loyalty', 'memberships'],
  messages: { created: 'Cliente creado', updated: 'Cliente actualizado', deleted: 'Cliente eliminado' },
});
