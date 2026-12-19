import { Controller, Get, Param, ParseIntPipe, Query } from '@nestjs/common';
import { PlayersService } from './players.service';

@Controller('players')
export class PlayersController {
  constructor(private readonly playersService: PlayersService) {}

  @Get('ticker')
  getTicker() {
    return this.playersService.getTicker();
  }

  @Get('cards/tournament/:tournamentId')
  getTournamentCards(
    @Param('tournamentId', ParseIntPipe) tournamentId: number,
    @Query('previousIfEmpty') previousIfEmpty?: string,
  ) {
    return this.playersService.getTournamentCards(tournamentId, previousIfEmpty === 'true');
  }
}
