import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RolesGuard } from '../auth/guards/roles.guard';
import { SiteAppearanceController } from './site-appearance.controller';
import { SiteAppearance } from './site-appearance.entity';

@Module({
  imports: [TypeOrmModule.forFeature([SiteAppearance])],
  controllers: [SiteAppearanceController],
  providers: [RolesGuard],
})
export class SiteAppearanceModule {}
