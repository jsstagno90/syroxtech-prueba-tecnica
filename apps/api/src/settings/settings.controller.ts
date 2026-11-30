import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  brandingSchema,
  loyaltySettingsSchema,
  storeSettingsSchema,
  type BrandingDto,
  type LoyaltySettingsDto,
  type StoreSettingsDto,
} from '@admin/shared';
import { Public } from '../common/decorators/public.decorator.js';
import { SettingsService } from './settings.service.js';

@ApiTags('Configuración')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  get() {
    return this.settings.get();
  }

  /** Pública: la usa la pantalla de login, antes de iniciar sesión. */
  @Public()
  @Get('branding')
  @ApiOperation({ summary: 'Nombre y logo de la tienda (público, para el login)' })
  branding() {
    return this.settings.branding();
  }

  @Patch('branding')
  @ApiOperation({ summary: 'Logo de la tienda (null vuelve al de fábrica)' })
  updateBranding(@Body({ schema: brandingSchema }) body: BrandingDto) {
    return this.settings.update(body);
  }

  @Patch()
  @ApiOperation({ summary: 'Datos de la tienda (nombre y contacto)' })
  update(@Body({ schema: storeSettingsSchema }) body: StoreSettingsDto) {
    return this.settings.update(body);
  }

  @Patch('loyalty')
  @ApiOperation({ summary: 'Programa de puntos: activarlo y cuántos pesos vale cada punto' })
  updateLoyalty(@Body({ schema: loyaltySettingsSchema }) body: LoyaltySettingsDto) {
    return this.settings.update(body);
  }
}
