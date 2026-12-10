import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  Query,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { TeamsService } from './teams.service';
import { TeamPlayersService } from '../team-players/team-players.service';
import { CreateTeamPlayerDto } from '../team-players/dto/create-team-player.dto';
import { UpdateTeamPlayerDto } from '../team-players/dto/update-team-player.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { FileInterceptor } from '@nestjs/platform-express';
import { BadRequestException } from '@nestjs/common';
import { memoryStorage } from 'multer';
import { TeamPublicService } from './team-public.service';
import { TeamMapService } from './team-map.service';
import {
  TeamPublicQuery,
  TeamStatisticsQuery,
} from './dto/team-public-query.dto';

const PLAYER_PHOTO_MAX_SIZE = 5 * 1024 * 1024;

@Controller('teams')
export class TeamsController {
  constructor(
    private readonly teamsService: TeamsService,
    private readonly teamPlayersService: TeamPlayersService,
    private readonly publicTeams: TeamPublicService,
    private readonly mapTeams: TeamMapService,
  ) {}

  @Get()
  findMany() {
    return this.teamsService.findMany();
  }

  @Get('map')
  map(@Query() query: TeamPublicQuery) {
    return this.mapTeams.publicMap(query.communityId);
  }

  @Get(':teamId')
  findOne(@Param('teamId', ParseIntPipe) teamId: number) {
    return this.teamsService.findPublicById(teamId);
  }

  @Get(':teamId/overview')
  overview(
    @Param('teamId', ParseIntPipe) teamId: number,
    @Query() query: TeamPublicQuery,
  ) {
    return this.publicTeams.overview(teamId, query);
  }

  @Get(':teamId/statistics')
  statistics(
    @Param('teamId', ParseIntPipe) teamId: number,
    @Query() query: TeamStatisticsQuery,
  ) {
    return this.publicTeams.statistics(teamId, query);
  }

  @Get(':teamId/players/:playerId/profile')
  playerProfile(
    @Param('teamId', ParseIntPipe) teamId: number,
    @Param('playerId', ParseIntPipe) playerId: number,
    @Query() query: TeamPublicQuery,
  ) {
    return this.publicTeams.player(teamId, playerId, query);
  }

  @Get(':teamId/players')
  findPlayersByTeam(@Param('teamId', ParseIntPipe) teamId: number) {
    return this.teamPlayersService.findByTeam(teamId);
  }

  @Post(':teamId/players')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: memoryStorage(),
      limits: { fileSize: PLAYER_PHOTO_MAX_SIZE },
      fileFilter: (_request, file, callback) => {
        if (
          !['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(
            file.mimetype,
          )
        ) {
          return callback(
            new BadRequestException(
              'Фото игрока должно быть в формате PNG, JPEG или WebP',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  createPlayerForTeam(
    @Param('teamId', ParseIntPipe) teamId: number,
    @Body() dto: CreateTeamPlayerDto,
    @Req() req: any,
    @UploadedFile() photo?: { buffer: Buffer },
  ) {
    return this.teamPlayersService.createForTeam(
      teamId,
      dto,
      req.user.id,
      photo,
    );
  }

  @Patch(':teamId/players/:teamPlayerId')
  @UseGuards(JwtAuthGuard)
  @UseInterceptors(
    FileInterceptor('photo', {
      storage: memoryStorage(),
      limits: { fileSize: PLAYER_PHOTO_MAX_SIZE },
      fileFilter: (_request, file, callback) => {
        if (
          !['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(
            file.mimetype,
          )
        ) {
          return callback(
            new BadRequestException(
              'Фото игрока должно быть в формате PNG, JPEG или WebP',
            ),
            false,
          );
        }

        callback(null, true);
      },
    }),
  )
  updatePlayerForTeam(
    @Param('teamId', ParseIntPipe) teamId: number,
    @Param('teamPlayerId', ParseIntPipe) teamPlayerId: number,
    @Body() dto: UpdateTeamPlayerDto,
    @Req() req: any,
    @UploadedFile() photo?: { buffer: Buffer },
  ) {
    return this.teamPlayersService.updateForTeam(
      teamId,
      teamPlayerId,
      dto,
      req.user.id,
      photo,
    );
  }

  @Delete(':teamId/players/:teamPlayerId')
  @UseGuards(JwtAuthGuard)
  removePlayerFromTeam(
    @Param('teamId', ParseIntPipe) teamId: number,
    @Param('teamPlayerId', ParseIntPipe) teamPlayerId: number,
    @Req() req: any,
  ) {
    return this.teamPlayersService.removeFromTeam(
      teamId,
      teamPlayerId,
      req.user.id,
    );
  }
}
