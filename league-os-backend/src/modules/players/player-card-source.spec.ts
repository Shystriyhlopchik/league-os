import { PlayersService } from './players.service';

describe('Protocol player cards', () => {
  const tournament = { findOne: jest.fn() };
  const matches = { find: jest.fn() };
  const previous = jest.fn();
  const service = Object.assign(Object.create(PlayersService.prototype), {
    tournamentRepository: tournament,
    matchRepository: matches,
    previousRatingTournament: previous,
  }) as PlayersService;

  beforeEach(() => {
    jest.clearAllMocks();
    tournament.findOne.mockImplementation(({ where }) => ({ id: where.id, name: 'Лига ' + where.id }));
    matches.find.mockResolvedValue([]);
  });

  it('keeps the normal player catalogue scoped to its exact tournament', async () => {
    expect((await service.getTournamentCards(10)).tournamentId).toBe(10);
    expect(previous).not.toHaveBeenCalled();
  });

  it('identifies the previous edition once when the protocol requests it', async () => {
    previous.mockResolvedValue({ id: 6 });
    expect(await service.getTournamentCards(10, true)).toMatchObject({
      tournamentId: 6, tournamentName: 'Лига 6',
    });
    expect(previous).toHaveBeenCalledTimes(1);
    expect(previous).toHaveBeenCalledWith(10);
  });

  it('keeps empty ratings when no previous edition exists', async () => {
    previous.mockResolvedValue(undefined);
    expect(await service.getTournamentCards(10, true)).toMatchObject({
      tournamentId: 10, players: [],
    });
  });
});
