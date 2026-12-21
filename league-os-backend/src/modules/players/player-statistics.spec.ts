import { PlayersService } from './players.service';
import { MatchEventType } from '../match-events/enums/match-event-type.enum';

describe('Individual player statistics', () => {
  const league = { id: 6, name: 'Лига', status: 'finished' };
  const team = { id: 9, name: 'Маяк', logoUrl: '/team.png' };
  const player = {
    id: 7,
    firstName: 'Иван',
    lastName: 'Орлов',
    photoUrl: '/photo.png',
  };
  const matches = [
    { id: 1, status: 'finished', group: { id: 5, name: 'Группа A', order: 1 } },
    { id: 2, status: 'finished' },
    { id: 3, status: 'finished', group: { id: 6, name: 'Группа B', order: 2 } },
  ];
  const sessions = jest.fn();
  const events = jest.fn();
  const edition = jest.fn();
  const service = Object.assign(Object.create(PlayersService.prototype), {
    tournamentRepository: { findOne: edition },
    matchRepository: {
      find: async () => matches,
      manager: { getRepository: () => ({ find: sessions }) },
    },
    matchRosterPlayerRepository: {
      find: async () => [
        { player, matchRoster: { matchId: 1, team } },
        { player, matchRoster: { matchId: 2, team } },
        {
          player: { id: 10, firstName: 'Пётр' },
          matchRoster: { matchId: 1, team },
        },
      ],
    },
    matchEventRepository: { find: events },
    playerTournamentStatRepository: { find: async () => [] },
  }) as PlayersService;
  beforeEach(() => {
    jest.clearAllMocks();
    edition.mockResolvedValue(league);
    sessions.mockResolvedValue([
      { matchId: 2, status: 'protocol_signed' },
      { matchId: 3, status: 'finished' },
    ]);
    events.mockResolvedValue([
      {
        matchId: 1,
        player,
        playerId: 7,
        team,
        eventType: MatchEventType.GOAL,
        goalValue: 2,
        assistPlayerId: 8,
        assistPlayer: { id: 8, firstName: 'Игорь' },
      },
      {
        matchId: 1,
        player,
        playerId: 7,
        team,
        eventType: MatchEventType.YELLOW_CARD,
      },
      {
        matchId: 1,
        player,
        playerId: 7,
        team,
        eventType: MatchEventType.SECOND_YELLOW_CARD,
      },
      {
        matchId: 2,
        player,
        playerId: 7,
        team,
        eventType: MatchEventType.PENALTY_GOAL,
      },
      {
        matchId: 2,
        player,
        playerId: 7,
        team,
        eventType: MatchEventType.RED_CARD,
      },
    ]);
  });
  it('uses only official matches and excludes playoffs from the group totals', async () => {
    const data = await service.getStatistics(6);
    expect(events.mock.calls[0][0].where.matchId.value).toEqual([1, 2]);
    expect(events.mock.calls[0][0].where.isCancelled).toBe(false);
    expect(data.players.find((p) => p.playerId === 7)).toMatchObject({
      team,
      matches: 2,
      goals: 3,
      yellowCards: 2,
      redCards: 1,
      photoUrl: '/photo.png',
      ovr: expect.any(Number),
    });
    expect(data.groups).toHaveLength(1);
    expect(data.groups[0].rows.find((r) => r.playerId === 7)).toMatchObject({
      matches: 1,
      goals: 2,
      yellowCards: 2,
      redCards: 0,
      team,
    });
  });
  it('includes players without goals and assistants from legacy events', async () => {
    const { players } = await service.getStatistics(6);
    expect(players.find((p) => p.playerId === 10)).toMatchObject({
      matches: 1,
      goalContributions: 0,
    });
    expect(players.find((p) => p.playerId === 8)).toMatchObject({
      matches: 1,
      assists: 1,
      team,
    });
  });
  it('does not expose draft tournaments', async () => {
    edition.mockResolvedValue({ ...league, lifecycleStatus: 'draft' });
    await expect(service.getStatistics(6)).rejects.toThrow('Турнир не найден');
    expect(events).not.toHaveBeenCalled();
  });
});
