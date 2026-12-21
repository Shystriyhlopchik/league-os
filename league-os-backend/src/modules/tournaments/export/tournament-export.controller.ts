import {
  Body,
  Controller,
  Get,
  Header,
  Param,
  ParseIntPipe,
  Post,
  Req,
  StreamableFile,
  UseGuards,
  HttpCode,
} from '@nestjs/common';
import { ArrayNotEmpty, ArrayUnique, IsArray, IsIn } from 'class-validator';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { TournamentAccessGuard } from '../access/tournament-access.guard';
import { RequireTournamentAccess } from '../access/tournament-access.decorator';
import { TournamentAccessAction } from '../access/tournament-access-action.enum';
import type { AuthenticatedTournamentRequest } from '../types/authenticated-tournament-request.type';
import { TournamentExportService } from './tournament-export.service';
import { sectionNames, type Section } from './tournament-report';

export class ExportSectionsDto {
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(Object.keys(sectionNames), { each: true })
  sections: Section[];
}

@Controller('tournaments')
@UseGuards(JwtAuthGuard, TournamentAccessGuard)
export class TournamentExportController {
  constructor(private readonly reports: TournamentExportService) {}

  @Get('export/available')
  @Header('Cache-Control', 'private, no-store')
  available(@Req() req: AuthenticatedTournamentRequest) {
    return this.reports.available(req.user);
  }

  @Get(':tournamentId/export/preview')
  @RequireTournamentAccess(TournamentAccessAction.EXPORT)
  @Header('Cache-Control', 'private, no-store')
  preview(@Param('tournamentId', ParseIntPipe) id: number) {
    return this.reports.preview(id);
  }

  @Post(':tournamentId/export')
  @HttpCode(200)
  @RequireTournamentAccess(TournamentAccessAction.EXPORT)
  @Header('Cache-Control', 'private, no-store')
  async download(
    @Param('tournamentId', ParseIntPipe) id: number,
    @Body() dto: ExportSectionsDto,
  ) {
    const { buffer, filename } = await this.reports.download(id, dto.sections);
    return new StreamableFile(buffer, {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      disposition: `attachment; filename="tournament-${id}.xlsx"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    });
  }
}
