'use client';

import type { DefaultValues } from 'react-hook-form';
import {
  createCustomerSchema,
  updateCustomerSchema,
  type CreateCustomerDto,
  type CreateCustomerInput,
  type CustomerResponse,
  type UpdateCustomerDto,
  type UpdateCustomerInput,
} from '@admin/shared';
import { FormDialog } from '@/components/crud/form-dialog';
import { NumberField, TextField, TextareaField } from '@/components/form/fields';
import { formatNumber } from '@/lib/format';
import { customerHooks } from './api';

interface CustomerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sin cliente = alta manual; con cliente = edición de sus datos y sus puntos extra. */
  customer: CustomerResponse | null;
}

const EMPTY: DefaultValues<CreateCustomerInput> = { email: '', name: '', phone: '', notes: '', bonusPoints: 0 };

export function CustomerFormDialog({ open, onOpenChange, customer }: CustomerFormDialogProps) {
  const create = customerHooks.useCreate();
  const update = customerHooks.useUpdate();

  if (customer) {
    const purchasePoints = customer.points - customer.bonusPoints;
    return (
      <FormDialog<UpdateCustomerInput, UpdateCustomerDto>
        open={open}
        onOpenChange={onOpenChange}
        title={`Editar a ${customer.name}`}
        description={`${customer.email} · el correo no se cambia porque es lo que lo une con sus compras.`}
        schema={updateCustomerSchema}
        defaultValues={{
          name: customer.name,
          phone: customer.phone ?? '',
          notes: customer.notes ?? '',
          bonusPoints: customer.bonusPoints,
        }}
        submitLabel="Guardar cambios"
        onSubmit={(values) => update.mutateAsync({ id: customer.email, data: values })}
      >
        {(form) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField control={form.control} name="name" label="Nombre" required autoFocus className="sm:col-span-2" />
            <TextField control={form.control} name="phone" label="Teléfono" placeholder="Opcional" />
            <NumberField
              control={form.control}
              name="bonusPoints"
              label="Puntos extra"
              step="1"
              description={`Por compras ya tiene ${formatNumber(purchasePoints)}. Negativo para descontar.`}
            />
            <TextareaField control={form.control} name="notes" label="Notas" placeholder="Opcional" rows={2} className="sm:col-span-2" />
          </div>
        )}
      </FormDialog>
    );
  }

  return (
    <FormDialog<CreateCustomerInput, CreateCustomerDto>
      open={open}
      onOpenChange={onOpenChange}
      title="Nuevo cliente"
      description="Cuando compre con este correo, sus ventas se suman solas a su ficha."
      schema={createCustomerSchema}
      defaultValues={EMPTY}
      submitLabel="Crear cliente"
      onSubmit={(values) => create.mutateAsync(values)}
    >
      {(form) => (
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField control={form.control} name="name" label="Nombre" required autoFocus />
          <TextField control={form.control} name="email" label="Correo" type="email" required />
          <TextField control={form.control} name="phone" label="Teléfono" placeholder="Opcional" />
          <NumberField
            control={form.control}
            name="bonusPoints"
            label="Puntos iniciales"
            step="1"
            description="Opcional: por ejemplo, de una promo de bienvenida."
          />
          <TextareaField control={form.control} name="notes" label="Notas" placeholder="Opcional" rows={2} className="sm:col-span-2" />
        </div>
      )}
    </FormDialog>
  );
}
