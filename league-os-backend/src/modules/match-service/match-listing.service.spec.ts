import { MatchStatus } from '../matches/enums/match-status.enum';
import { MatchResolutionType } from '../matches/enums/match-resolution-type.enum';
import { MatchEventType } from '../match-events/enums/match-event-type.enum';
import { MatchServiceService } from './match-service.service';

describe('MatchServiceService match listings', () => {
  const buildService = () => {
    const matchRepository = {
      find: jest.fn(),
      findOne: jest.fn(),
    };
    const matchRosterRepository = {
      find: jest.fn().mockResolvedValue([]),
    };
    const matchEventRepository = { find: jest.fn().mockResolvedValue([]) };
    const dataSource = {
      manager: {},
    };

    const service = new MatchServiceService(
      matchRepository as never,
      {} as never,
      {} as never,
      matchRosterRepository as never,
      {} as never,
      {} as never,
      matchEventRepository as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      dataSource as never,
      { matchRoster: jest.fn().mockResolvedValue(null) } as never,
      { myTeams: jest.fn().mockResolvedValue([]) } as never,
      {} as never,
    );

    return { service, matchRepository, matchRosterRepository, matchEventRepository };
  };

  const resolvedMatch = {
    id: 10,
    tournamentId: 1,
    tournament: { name: 'Лига' },
    round: 'Полуфинал 1',
    matchDatetime: new Date('2026-09-10T18:00:00'),
    status: MatchStatus.SCHEDULED,
    homeScore: 0,
    awayScore: 0,
    homeTeamId: 4,
    awayTeamId: 9,
    homeTeam: { id: 4, name: 'Команда 4' },
    awayTeam: { id: 9, name: 'Команда 9' },
  };

  const expectResolvedParticipantsFilter = (options: unknown) => {
    expect(options).toEqual(
      expect.objectContaining({
        where: expect.objectContaining({
          homeTeamId: expect.objectContaining({ _type: 'not' }),
          awayTeamId: expect.objectContaining({ _type: 'not' }),
        }),
      }),
    );
  };

  it('returns overdue playoff matches only after both participants are resolved', async () => {
    const { service, matchRepository } = buildService();
    matchRepository.find.mockResolvedValue([resolvedMatch]);

    await expect(service.findOverdueMatches()).resolves.toEqual([
      expect.objectContaining({
        id: 10,
        homeTeam: expect.objectContaining({ id: 4 }),
        awayTeam: expect.objectContaining({ id: 9 }),
      }),
    ]);

    expectResolvedParticipantsFilter(matchRepository.find.mock.calls[0][0]);
  });

  it('excludes unresolved bracket matches from the referee match list', async () => {
    const { service, matchRepository } = buildService();
    matchRepository.find
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([resolvedMatch]);
    matchRepository.findOne.mockResolvedValue(resolvedMatch);

    await expect(service.findAvailableMatches()).resolves.toHaveLength(1);

    const listingOptions = [
      matchRepository.find.mock.calls[0][0],
      matchRepository.findOne.mock.calls[0][0],
      matchRepository.find.mock.calls[1][0],
    ];
    listingOptions.forEach(expectResolvedParticipantsFilter);
  });

  it('summarizes drafts without mixing events or approvals across matches', async () => {
    const { service, matchRepository, matchRosterRepository, matchEventRepository } = buildService();
    matchRepository.find.mockResolvedValue([resolvedMatch, { ...resolvedMatch, id: 11 }]);
    matchRosterRepository.find.mockResolvedValue([
      { matchId: 10, teamId: 4 }, { matchId: 10, teamId: 9 }, { matchId: 11, teamId: 9 },
    ]);
    matchEventRepository.find.mockResolvedValue([
      { matchId: 10, teamId: 4, eventType: MatchEventType.OWN_GOAL },
      { matchId: 10, teamId: 4, eventType: MatchEventType.GOAL, goalValue: 2 },
      { matchId: 10, teamId: 9, eventType: MatchEventType.YELLOW_CARD },
    ]);
    const [draft, pending] = await service.findOverdueMatches();
    expect(draft.tournamentName).toBe('Лига');
    expect(draft.protocol).toEqual({ approvedRosters: 2, eventCount: 3, homeScore: 2, awayScore: 1 });
    expect(pending.protocol).toEqual({ approvedRosters: 1, eventCount: 0, homeScore: 0, awayScore: 0 });
    expect(matchEventRepository.find).toHaveBeenCalledTimes(1);
    expect(matchEventRepository.find.mock.calls[0][0].where.isCancelled).toBe(false);
    expect(matchRosterRepository.find.mock.calls[0][0].where.isApproved).toBe(true);
  });

  it('lists finished protocols with official scores and separate penalty scores', async () => {
    const { service, matchRepository, matchEventRepository } = buildService();
    matchRepository.find.mockResolvedValue([
      {
        ...resolvedMatch,
        status: MatchStatus.FINISHED,
        homeTeam: { ...resolvedMatch.homeTeam, primaryColor: '#ff1122' },
        resolutionType: MatchResolutionType.PENALTIES,
        penaltyHomeScore: 0,
        penaltyAwayScore: 3,
      },
    ]);

    const [match] = await service.findFinishedMatches();
    expect(matchRepository.find).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { status: MatchStatus.FINISHED },
        order: { matchDatetime: 'DESC', id: 'DESC' },
      }),
    );
    expect(match).toMatchObject({
      tournamentName: 'Лига',
      homeTeam: { primaryColor: '#ff1122' },
      homeScore: 0,
      awayScore: 0,
      penalties: { home: 0, away: 3 },
    });
    expect(matchEventRepository.find).not.toHaveBeenCalled();
  });

  it('skips protocol queries for an empty list', async () => {
    const { service, matchRepository, matchRosterRepository, matchEventRepository } = buildService();
    matchRepository.find.mockResolvedValue([]);
    await expect(service.findOverdueMatches()).resolves.toEqual([]);
    expect(matchRosterRepository.find).not.toHaveBeenCalled();
    expect(matchEventRepository.find).not.toHaveBeenCalled();
  });

  it('exposes penalty shootout rules and the saved shootout separately from the match score', async () => {
    const { service, matchRepository, matchRosterRepository } = buildService();
    matchRepository.findOne.mockResolvedValue({
      ...resolvedMatch,
      status: MatchStatus.FINISHED,
      homeScore: 1,
      awayScore: 1,
      penaltyHomeScore: 5,
      penaltyAwayScore: 4,
      penaltyHomeKicksTaken: 5,
      penaltyAwayKicksTaken: 5,
    });
    matchRosterRepository.find.mockResolvedValue([]);
    jest
      .spyOn(service as never, 'findTeamRoster' as never)
      .mockResolvedValue([] as never);
    jest
      .spyOn(service as never, 'getEffectiveMatchRules' as never)
      .mockResolvedValue({
        periods: 2,
        periodDurationMinutes: 20,
        allowDraw: false,
        extraTime: { enabled: false },
        penalties: {
          enabled: true,
          initialKicksPerTeam: 5,
          suddenDeath: true,
        },
      } as never);

    const check = await service.getRosterCheck(10);
    expect(check.match.matchDatetime).toBe('2026-09-10T18:00:00');
    expect(check).toEqual(
      expect.objectContaining({
        match: expect.objectContaining({
          homeScore: 1,
          awayScore: 1,
          extraTimeEnabled: false,
          penaltyShootout: {
            initialKicksPerTeam: 5,
            suddenDeath: true,
          },
          penalties: {
            home: 5,
            away: 4,
            homeKicksTaken: 5,
            awayKicksTaken: 5,
          },
        }),
      }),
    );
  });
});
