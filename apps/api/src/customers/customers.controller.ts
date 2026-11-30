import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createCustomerSchema,
  customerEmailParamSchema,
  customerListQuerySchema,
  updateCustomerSchema,
  type CreateCustomerDto,
  type CustomerListQuery,
  type UpdateCustomerDto,
} from '@admin/shared';
import { CustomersService } from './customers.service.js';

@ApiTags('Clientes')
@ApiBearerAuth()
@Controller()
export class CustomersController {
  constructor(private readonly customers: CustomersService) {}

  @Get('customers')
  @ApiOperation({ summary: 'Clientes armados a partir de sus ventas, con gasto, nivel de membresía y puntos' })
  findAll(@Query({ schema: customerListQuerySchema }) query: CustomerListQuery) {
    return this.customers.findAll(query);
  }

  @Get('customers/:email')
  findOne(@Param('email', { schema: customerEmailParamSchema }) email: string) {
    return this.customers.findOne(email);
  }

  @Post('customers')
  @ApiOperation({ summary: 'Carga un cliente a mano (con puntos iniciales si se quiere)' })
  create(@Body({ schema: createCustomerSchema }) body: CreateCustomerDto) {
    return this.customers.create(body);
  }

  @Patch('customers/:email')
  @ApiOperation({ summary: 'Edita los datos y los puntos extra de un cliente (se identifica por su correo)' })
  update(
    @Param('email', { schema: customerEmailParamSchema }) email: string,
    @Body({ schema: updateCustomerSchema }) body: UpdateCustomerDto,
  ) {
    return this.customers.update(email, body);
  }

  @Get('loyalty')
  @ApiOperation({ summary: 'Resumen del programa de puntos' })
  loyalty() {
    return this.customers.loyaltySummary();
  }
}
