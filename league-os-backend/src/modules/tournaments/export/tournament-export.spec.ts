import { validate } from 'class-validator';
import { Workbook } from 'exceljs';
import { ExportSectionsDto } from './tournament-export.controller';
import { buildReport, type Snapshot } from './tournament-report';
import { writeWorkbook } from './tournament-workbook';

describe('Tournament export', () => {
  const match = {
    id: 20,
    status: 'finished',
    homeTeamId: 1,
    awayTeamId: 2,
    homeScore: 2,
    awayScore: 1,
    roundType: 'final',
    winnerTeamId: 1,
    loserTeamId: 2,
    officials: [{ role: 'main_referee', fullName: 'Судья' }],
  };
  const data = {
    tournament: {
      id: 6,
      name: 'Лига 2026',
      status: 'finished',
      startDate: '2026-07-01',
      season: {
        year: 2026,
        name: 'Лето',
        competition: { name: 'Кубок', community: { name: 'Лига' } },
      },
    },
    teams: [
      { teamId: 1, team: { name: '=1+2' } },
      { teamId: 2, team: { name: 'Север' } },
    ],
    matches: [match, { ...match, id: 21, homeScore: 99, awayScore: 99 }],
    official: [match],
    entries: [],
    appearances: [
      {
        matchRoster: { matchId: 20, teamId: 1 },
        playerId: 42,
        shirtNumber: 9,
        player: { lastName: 'Текущая', phone: 'secret' },
        identitySnapshot: {
          lastName: 'Историческая',
          firstName: 'Анна',
          birthDate: '2000-01-02',
        },
      },
    ],
    events: ['goal', 'own_goal', 'yellow_card'].map((eventType) => ({
      eventType,
      teamId: 1,
      matchId: 20,
      playerId: 42,
      goalValue: 2,
    })),
    suspensions: [],
    ranking: [],
    view: null,
  } as unknown as Snapshot;
  it.each([[[]], [['matches', 'matches']], [['unknown']]])(
    'rejects invalid section list %#',
    async (sections) => {
      const dto = Object.assign(new ExportSectionsDto(), { sections });
      expect((await validate(dto)).length).toBeGreaterThan(0);
    },
  );
  it('counts official results and keeps the unsigned fixture without scores', () => {
    const report = buildReport(data, ['matches', 'summary']);
    expect(report.summary).toMatchObject({
      matches: 2,
      official: 1,
      goals: 3,
      players: 1,
      filename: 'Лига_2026_6.xlsx',
    });
    expect(report.sheets[0].rows).toContainEqual(['Чемпион', '=1+2']);
    expect(report.sheets[0].rows).toContainEqual(['2-е место', 'Север']);
    expect(report.sheets[1].rows[1].slice(9, 11)).toEqual([null, null]);
    expect(report.sheets[1].rows[1][15]).toBe('Ожидает подписи');
  });
  it('keeps historical names, weighted goals, own goals and referee counts separate', () => {
    const { sheets } = buildReport(data, ['players', 'officials', 'events']);
    expect(sheets[0].rows[0]).toEqual([
      'Историческая Анна',
      '=1+2',
      '',
      1,
      2,
      0,
      2,
      1,
      42,
    ]);
    expect(sheets[1].rows[0][8]).toBe('Историческая Анна');
    expect(sheets[2].rows[0].slice(2, 6)).toEqual([1, 1, 0, 0]);
    expect(JSON.stringify(sheets)).not.toMatch(/secret|2000-01-02|Текущая/);
  });
  it('round-trips only chosen worksheets and preserves literal text and date cells', async () => {
    const buffer = await writeWorkbook(buildReport(data, ['summary', 'teams']));
    const book = new Workbook();
    await book.xlsx.load(
      buffer as unknown as Parameters<typeof book.xlsx.load>[0],
    );
    expect(book.worksheets.map((s) => s.name)).toEqual(['Обзор', 'Команды']);
    expect(book.worksheets[0].getCell('B10').value).toBeInstanceOf(Date);
    const teams = book.worksheets[1];
    expect(teams.autoFilter).toBe('A4:E6');
    expect(teams.views[0]).toMatchObject({ state: 'frozen', ySplit: 4 });
    expect(teams.getCell('A5').value).toBe('=1+2');
    expect(teams.getCell('A5').formula).toBeUndefined();
  });
});
