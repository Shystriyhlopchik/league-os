import { BadRequestException, NotFoundException } from '@nestjs/common';
import { TournamentsService } from './tournaments.service';

describe('Homepage tournament statistics', () => {
  const editions = [
    { id: 10, name: 'Зима', status: 'active' },
    { id: 6, name: 'Лето', status: 'finished' },
    { id: 2, name: 'Весна', status: 'finished' },
  ];
  const tournament = { ...editions[0], season: { competitionId: 4 } };
  const query = {
    innerJoin: jest.fn().mockReturnThis(),
    select: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    andWhere: jest.fn().mockReturnThis(),
    orderBy: jest.fn().mockReturnThis(),
    addOrderBy: jest.fn().mockReturnThis(),
    getMany: jest.fn().mockResolvedValue(editions),
  };
  const tournaments = {
    findOne: jest.fn().mockResolvedValue(tournament),
    existsBy: jest.fn().mockResolvedValue(true),
    createQueryBuilder: jest.fn().mockReturnValue(query),
  };
  const finished = {
    tournamentId: 6,
    status: 'finished',
    homeScore: 2,
    awayScore: 2,
    penaltyHomeScore: 4,
    penaltyAwayScore: 3,
  };
  const matches = {
    find: jest.fn().mockResolvedValue([
      { ...finished, id: 1 },
      { ...finished, id: 2 },
      { ...finished, id: 3, tournamentId: 10 },
    ]),
    manager: {
      getRepository: () => ({
        find: async () => [
          { matchId: 1, status: 'protocol_signed' },
          { matchId: 3, status: 'finished' },
        ],
      }),
    },
  };
  const team = { id: 79, name: 'Спутник', logoUrl: '/uploads/teams/79.png' };
  const goals = Array.from({ length: 11 }, (_, i) => ({
    matchId: 1,
    eventType: 'goal',
    goalValue: 11 - i,
    team,
    player: {
      id: i + 1,
      firstName: 'Игрок',
      lastName: String(i + 1),
      photoUrl: '/uploads/players/' + (i + 1) + '.jpg',
    },
  }));
  const events = {
    find: jest
      .fn()
      .mockResolvedValue([
        ...goals,
        { ...goals[1], assistPlayer: goals[0].player, goalValue: 1 },
      ]),
  };
  const roster = {
    find: jest.fn().mockResolvedValue([
      { playerId: 1, matchRoster: { matchId: 1 } },
      { playerId: 1, matchRoster: { matchId: 2 } },
    ]),
  };
  const service = new TournamentsService(
    tournaments as never,
    matches as never,
    events as never,
    {} as never,
    roster as never,
  );
  it('keeps the active tournament and counts signed and legacy scores without penalty shootouts', async () => {
    expect(await service.getStatisticsEditions(10)).toEqual([
      { id: 10, name: 'Зима', finished: false, played: 0, goals: 0 },
      { id: 6, name: 'Лето', finished: true, played: 2, goals: 8 },
    ]);
    expect(query.where).toHaveBeenCalledWith(
      'season.competitionId = :competitionId',
      { competitionId: 4 },
    );
  });
  it('does not expose draft editions', async () => {
    tournaments.findOne.mockResolvedValueOnce({
      ...tournament,
      lifecycleStatus: 'draft',
    });
    await expect(service.getStatisticsEditions(10)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
  it('retains the original top three by default and supports ten with photo, team and appearances', async () => {
    const initial = await service.getPlayerLeaders(6);
    expect(initial.leaderboards.goals).toHaveLength(3);
    const { leaderboards } = await service.getPlayerLeaders(6, undefined, 10);
    expect(leaderboards.goalContributions).toHaveLength(10);
    expect(leaderboards.goalContributions[0]).toMatchObject({
      player: { photoUrl: '/uploads/players/1.jpg' },
      team,
      goals: 11,
      assists: 1,
      matches: 2,
      value: 12,
    });
    expect(events.find.mock.calls.at(-1)[0].where.matchId.value).toEqual([
      1, 2,
    ]);
  });
  it.each([0, 11])('rejects invalid limit %i', async (limit) => {
    await expect(
      service.getPlayerLeaders(6, undefined, limit),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
