import { Body, Controller, Get, Header, Put, UseGuards } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsBoolean } from 'class-validator';
import { Repository } from 'typeorm';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { RoleCode } from '../users/enums/role-code.enum';
import { SiteAppearance } from './site-appearance.entity';

export class UpdateAppearanceDto {
  @IsBoolean()
  newYear: boolean;
}

@Controller('site-appearance')
export class SiteAppearanceController {
  constructor(
    @InjectRepository(SiteAppearance)
    private readonly settings: Repository<SiteAppearance>,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  async read() {
    const { newYear } = await this.settings.findOneByOrFail({ id: 1 });
    return { newYear };
  }

  @Put()
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(RoleCode.Admin, RoleCode.SuperAdmin)
  async update(@Body() { newYear }: UpdateAppearanceDto) {
    await this.settings.upsert({ id: 1, newYear }, ['id']);
    return { newYear };
  }
}
