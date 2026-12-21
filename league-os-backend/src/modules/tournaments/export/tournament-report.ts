import type { MatchEntity } from '../../matches/entities/match.entity';
import type { MatchEventEntity } from '../../match-events/entities/match-event.entity';
import type { TournamentEntity } from '../entities/tournaments.entity';
import type { MatchRosterPlayerEntity } from '../../match-rosters/entities/match-roster-player.entity';
import type { TournamentRosterPlayerEntity } from '../../registrations/entities/registration.entity';
import type { TournamentTeamEntity } from '../../tournament-teams/entities/tournament-teams.entity';
import type { PlayerSuspensionEntity } from '../../player-suspensions/entities/player-suspension.entity';
import type { PlayerCardDto } from '../../players/dto/player-card.dto';
import type { PublicTournamentView } from '../../standings/types/public-tournament-view.type';
import { formatLocalDateTime } from '../../matches/helper/formatLocalDateTime';

export const sectionNames = {
  summary: 'Обзор',
  standings: 'Турнирная таблица',
  teams: 'Команды',
  rosters: 'Составы',
  matches: 'Матчи',
  players: 'Статистика игроков',
  events: 'События',
  discipline: 'Дисциплина',
  officials: 'Судьи',
  ovr: 'Рейтинг OVR',
};
export type Section = keyof typeof sectionNames;
type Cell = string | number | Date | null | undefined;
export interface ReportSheet {
  key: Section;
  columns: string[];
  rows: Cell[][];
  note?: string;
}
export interface Snapshot {
  tournament: TournamentEntity;
  matches: MatchEntity[];
  official: MatchEntity[];
  teams: TournamentTeamEntity[];
  entries: TournamentRosterPlayerEntity[];
  appearances: MatchRosterPlayerEntity[];
  events: MatchEventEntity[];
  suspensions: PlayerSuspensionEntity[];
  ranking: PlayerCardDto[];
  view: PublicTournamentView | null;
}

const labels: Record<string, string> = {
  goalkeeper: 'Вратарь',
  defender: 'Защитник',
  winger: 'Крайний игрок',
  forward: 'Нападающий',
  scheduled: 'Запланирован',
  live: 'Идёт',
  finished: 'Завершён',
  cancelled: 'Отменён',
  regular_time: 'Основное время',
  extra_time: 'Доп. время',
  penalties: 'Серия пенальти',
  technical: 'Технический результат',
  walkover: 'Неявка',
  round_of_32: '1/16 финала',
  round_of_16: '1/8 финала',
  quarter_final: 'Четвертьфинал',
  semi_final: 'Полуфинал',
  third_place: 'За 3-е место',
  final: 'Финал',
  round_robin: 'Круговой этап',
  group_round: 'Групповой этап',
  goal: 'Гол',
  own_goal: 'Автогол',
  penalty_goal: 'Гол с пенальти',
  penalty_missed: 'Незабитый пенальти',
  yellow_card: 'Жёлтая карточка',
  second_yellow_card: 'Вторая жёлтая',
  red_card: 'Красная карточка',
  substitution: 'Замена',
  red_ball: 'Красный мяч',
  match_started: 'Начало матча',
  match_paused: 'Пауза',
  match_resumed: 'Продолжение игры',
  half_finished: 'Конец тайма',
  second_half_started: 'Второй тайм',
  match_finished: 'Конец матча',
  protocol_signed: 'Подписание протокола',
  main_referee: 'Главный судья',
  assistant_referee: 'Помощник судьи',
  second_assistant_referee: 'Второй помощник',
  timekeeper: 'Хронометрист',
  delegate: 'Делегат',
  champion: 'Чемпион',
  finalist: 'Финалист',
  third: '3-е место',
  fourth: '4-е место',
  playoff: 'Плей-офф',
  participation: 'Участник',
  active: 'Участник',
  withdrawn: 'Снята',
  disqualified: 'Дисквалифицирована',
};
const label = (key?: string | null) => (key ? (labels[key] ?? key) : '');
const fullName = (person?: {
  lastName: string;
  firstName: string;
  middleName?: string | null;
}) =>
  person
    ? [person.lastName, person.firstName, person.middleName]
        .filter(Boolean)
        .join(' ')
    : '';
const dateCell = (value?: string | null) =>
  value ? new Date(value + 'T00:00:00Z') : null;
const teamKey = (team: number, id: number) => team + ':' + id;

export function tournamentInfo(t: TournamentEntity) {
  const { season } = t;
  const finished = t.status === 'finished' || t.lifecycleStatus === 'completed';
  const seasonLabel = String(season.year ?? season.name);
  const title = t.name.includes(seasonLabel)
    ? t.name
    : t.name + '_' + seasonLabel;
  const filename =
    title.replace(/[^а-яёa-z0-9-]+/gi, '_').slice(0, 110) +
    '_' +
    t.id +
    '.xlsx';
  return {
    id: t.id,
    name: t.name,
    seasonId: t.seasonId,
    season: season.name,
    competitionId: season.competitionId,
    competition: season.competition.name,
    community: season.competition.community.name,
    start: t.startDate ?? null,
    end: t.endDate ?? null,
    finished,
    filename,
  };
}

function rosterStats(data: Snapshot) {
  const people = new Map<string, ReturnType<typeof initial>>();
  function initial(teamId: number, id: number, name: string) {
    return {
      teamId,
      id,
      name,
      number: null as number | null,
      position: '',
      games: new Set<number>(),
      goals: 0,
      assists: 0,
      own: 0,
      yellow: 0,
      second: 0,
      red: 0,
      bans: 0,
      required: 0,
      served: 0,
      registered: false,
    };
  }
  function get(teamId: number, id: number, name: string) {
    const key = teamKey(teamId, id);
    if (!people.has(key)) people.set(key, initial(teamId, id, name));
    return people.get(key)!;
  }
  for (const p of data.entries) {
    const row = get(p.teamId, p.playerId, fullName(p.player));
    row.number = p.shirtNumber ?? null;
    row.position = label(p.position);
    row.registered = true;
  }
  const order = new Map(data.official.map((m, i) => [m.id, i]));
  const appearances = [...data.appearances].sort(
    (a, b) =>
      order.get(a.matchRoster.matchId)! - order.get(b.matchRoster.matchId)!,
  );
  for (const p of appearances) {
    const row = get(p.matchRoster.teamId, p.playerId, fullName(p.player));
    row.games.add(p.matchRoster.matchId);
    row.name = fullName(p.identitySnapshot ?? p.player);
    row.number = p.shirtNumber ?? row.number;
    row.position = label(p.position) || row.position;
  }
  for (const e of data.events) {
    const goal = e.eventType === 'goal' || e.eventType === 'penalty_goal';
    if (goal && e.assistPlayerId)
      get(e.teamId, e.assistPlayerId, fullName(e.assistPlayer)).assists++;
    if (!e.playerId) continue;
    const p = get(e.teamId, e.playerId, fullName(e.player));
    if (goal) p.goals += Math.max(1, e.goalValue ?? 1);
    if (e.eventType === 'own_goal') p.own++;
    if (e.eventType === 'yellow_card') p.yellow++;
    if (e.eventType === 'second_yellow_card') p.second++;
    if (e.eventType === 'red_card') p.red++;
  }
  for (const ban of data.suspensions) {
    if (ban.status === 'cancelled') continue;
    const row = get(ban.teamId, ban.playerId, fullName(ban.player));
    row.bans++;
    row.required += ban.matchesRequired;
    row.served += ban.matchesServed;
  }
  return [...people.values()];
}

function officials(data: Snapshot): ReportSheet {
  const list = new Map<
    string,
    {
      name: string;
      role: string;
      games: Set<number>;
      yellow: number;
      second: number;
      red: number;
    }
  >();
  const cards = new Map<
    number,
    { yellow: number; second: number; red: number }
  >();
  for (const e of data.events) {
    const c = cards.get(e.matchId) ?? { yellow: 0, second: 0, red: 0 };
    if (e.eventType === 'yellow_card') c.yellow++;
    if (e.eventType === 'second_yellow_card') c.second++;
    if (e.eventType === 'red_card') c.red++;
    cards.set(e.matchId, c);
  }
  for (const m of data.official) {
    for (const person of m.officials ?? []) {
      const name = person.fullName.trim().replace(/\s+/g, ' ');
      const key = person.role + ':' + name.toLowerCase();
      const row = list.get(key) ?? {
        name,
        role: label(person.role),
        games: new Set<number>(),
        yellow: 0,
        second: 0,
        red: 0,
      };
      if (row.games.has(m.id)) continue;
      row.games.add(m.id);
      const c = cards.get(m.id);
      if (c) {
        row.yellow += c.yellow;
        row.second += c.second;
        row.red += c.red;
      }
      list.set(key, row);
    }
  }
  return {
    key: 'officials',
    columns: ['ФИО', 'Роль', 'Матчи', 'ЖК', 'Вторые ЖК', 'КК', 'Номера матчей'],
    note: 'Группировка по ФИО и роли. Карточки указаны за матчи с участием судьи, без персонального авторства.',
    rows: [...list.values()]
      .sort((a, b) => b.games.size - a.games.size)
      .map((p) => [
        p.name,
        p.role,
        p.games.size,
        p.yellow,
        p.second,
        p.red,
        [...p.games].join(', '),
      ]),
  };
}

export function buildReport(data: Snapshot, sections: Section[]) {
  const { tournament, matches, official, teams, events, view } = data;
  const info = tournamentInfo(tournament);
  const names = new Map(teams.map((t) => [t.teamId, t.team.name]));
  const byId = new Map(matches.map((m) => [m.id, m]));
  for (const m of matches) {
    if (m.homeTeam) names.set(m.homeTeamId, m.homeTeam.name);
    if (m.awayTeam) names.set(m.awayTeamId, m.awayTeam.name);
  }
  const club = (id?: number | null) =>
    id ? (names.get(id) ?? 'Команда №' + id) : '';
  const people = rosterStats(data).sort(
    (a, b) =>
      club(a.teamId).localeCompare(club(b.teamId), 'ru') ||
      a.name.localeCompare(b.name, 'ru'),
  );
  const rosters = people.filter((p) => p.registered || p.games.size);
  const summary = {
    ...info,
    teams: names.size,
    players: new Set(rosters.map((p) => p.id)).size,
    matches: matches.length,
    official: official.length,
    goals: official.reduce((total, m) => total + m.homeScore + m.awayScore, 0),
    events: events.length,
  };
  const sheets: ReportSheet[] = [];
  const add = (sheet: ReportSheet) => {
    if (sections.includes(sheet.key)) sheets.push(sheet);
  };
  const games = new Set(official.map((m) => m.id));
  const standings = (view?.stages ?? []).flatMap((stage) =>
    stage.type === 'knockout'
      ? []
      : [{ name: '', standings: stage.standings }, ...stage.groups].flatMap(
          (group) =>
            group.standings.map((row) => ({
              stage: stage.name,
              group: group.name,
              row,
            })),
        ),
  );
  const teamResults = new Map(
    teams.map((t) => [t.teamId, label(t.ratingResult)]),
  );
  for (const m of official) {
    if (m.roundType === 'final' || m.roundType === 'third_place') {
      const final = m.roundType === 'final';
      if (m.winnerTeamId)
        teamResults.set(m.winnerTeamId, final ? 'Чемпион' : '3-е место');
      if (m.loserTeamId)
        teamResults.set(m.loserTeamId, final ? 'Финалист' : '4-е место');
    }
  }
  const podium = ['Чемпион', 'Финалист', '3-е место'];
  // A group winner is not necessarily the tournament winner.
  if (
    info.finished &&
    official.length &&
    view?.stages.length === 1 &&
    !view.stages[0].groups.length &&
    !view.stages[0].bracket.matches.length &&
    ![...teamResults.values()].some((result) => podium.includes(result))
  ) {
    for (const { row } of standings) {
      if (row.played && podium[row.position - 1]) {
        teamResults.set(row.team.id, podium[row.position - 1]);
      }
    }
  }
  const teamPlaces = new Map<number, string[]>();
  for (const { stage, group, row } of standings) {
    const places = teamPlaces.get(row.team.id) ?? [];
    places.push(
      [stage, group, row.position + '-е место'].filter(Boolean).join(' · '),
    );
    teamPlaces.set(row.team.id, places);
  }
  const counts = new Map<number, number>();
  for (const p of rosters)
    counts.set(p.teamId, (counts.get(p.teamId) ?? 0) + 1);
  add({
    key: 'summary',
    columns: ['Показатель', 'Значение'],
    rows: [
      ['Сообщество', info.community],
      ['Соревнование', info.competition],
      ['Сезон', info.season],
      ['Турнир', info.name],
      ['Статус', info.finished ? 'Завершён' : 'В процессе'],
      ['Начало', dateCell(info.start)],
      ['Окончание', dateCell(info.end)],
      ['Команды', summary.teams],
      ['Уникальные игроки', summary.players],
      ['Матчи в календаре', matches.length],
      ['Подтверждённые результаты', official.length],
      ['Голы по итоговым счетам', summary.goals],
      ['Жёлтые карточки', people.reduce((s, p) => s + p.yellow, 0)],
      ['Вторые жёлтые', people.reduce((s, p) => s + p.second, 0)],
      ['Красные карточки', people.reduce((s, p) => s + p.red, 0)],
      ...podium.flatMap((place, index) =>
        [...teamResults]
          .filter(([, result]) => result === place)
          .map(([id]) => [index === 1 ? '2-е место' : place, club(id)]),
      ),
    ],
  });
  add({
    key: 'standings',
    columns: [
      'Этап',
      'Группа',
      'Место',
      'Команда',
      'И',
      'В',
      'Н',
      'П',
      'ЗМ',
      'ПМ',
      'РМ',
      'Очки',
      'Дисциплина',
    ],
    rows: standings.map(({ stage, group, row: r }) => [
      stage,
      group,
      r.position,
      r.team.name,
      r.played,
      r.wins,
      r.draws,
      r.losses,
      r.goalsFor,
      r.goalsAgainst,
      r.goalDifference,
      r.points,
      r.disciplinaryScore,
    ]),
    note: 'Места указаны в пределах этапа и группы. Результаты плей-офф приведены в разделах «Матчи» и «Команды».',
  });
  add({
    key: 'teams',
    columns: ['Команда', 'Статус', 'Игроки', 'Результат', 'Места по этапам'],
    rows: [...names].map(([id, name]) => [
      name,
      label(teams.find((t) => t.teamId === id)?.status),
      counts.get(id) ?? 0,
      teamResults.get(id),
      teamPlaces.get(id)?.join('\n'),
    ]),
  });
  add({
    key: 'rosters',
    columns: [
      'Команда',
      'ФИО',
      'Номер',
      'Амплуа',
      'Матчи',
      'Источник',
      'ID игрока',
    ],
    note: 'По заявкам на турнир и допускам в протоколах. Номер и амплуа по последнему доступному протоколу за команду.',
    rows: rosters.map((p) => [
      club(p.teamId),
      p.name,
      p.number,
      p.position,
      p.games.size,
      p.games.size ? 'Протоколы' : 'Заявка на турнир',
      p.id,
    ]),
  });
  add({
    key: 'matches',
    columns: [
      'Матч №',
      'Этап',
      'Группа',
      'Тур / раунд',
      'Дата',
      'Время',
      'Площадка',
      'Хозяева',
      'Гости',
      'Голы хозяев',
      'Голы гостей',
      'Пенальти хозяев',
      'Пенальти гостей',
      'Победитель',
      'Решение',
      'Статус',
    ],
    rows: matches.map((m) => {
      const done = games.has(m.id);
      const date = formatLocalDateTime(m.matchDatetime);
      const status = done
        ? 'Завершён'
        : m.status === 'finished'
          ? 'Ожидает подписи'
          : m.postponedAt
            ? 'Перенесён'
            : label(m.status);
      const winner =
        m.winnerTeamId ??
        (m.homeScore > m.awayScore
          ? m.homeTeamId
          : m.homeScore < m.awayScore
            ? m.awayTeamId
            : null);
      return [
        m.id,
        m.stage?.name,
        m.group?.name,
        [
          label(m.roundType),
          m.round && !m.round.includes(':') ? m.round : m.roundNumber,
        ]
          .filter(Boolean)
          .join(' · '),
        m.matchDatetime ? dateCell(date?.slice(0, 10)) : null,
        date?.slice(11, 16),
        m.venue?.name,
        club(m.homeTeamId),
        club(m.awayTeamId),
        done ? m.homeScore : null,
        done ? m.awayScore : null,
        done ? m.penaltyHomeScore : null,
        done ? m.penaltyAwayScore : null,
        done ? club(winner) : '',
        done ? label(m.resolutionType) : '',
        status,
      ];
    }),
  });
  add({
    key: 'players',
    columns: [
      'ФИО',
      'Команда',
      'Амплуа',
      'Матчи',
      'Голы',
      'Передачи',
      'Гол + пас',
      'Автоголы',
      'ID игрока',
    ],
    note: 'Отдельная строка за каждую команду. Матчи по допуску в протоколах. Автоголы не входят в голы игрока.',
    rows: people
      .filter((p) => p.games.size || p.goals || p.assists || p.own)
      .sort(
        (a, b) =>
          b.goals + b.assists - a.goals - a.assists || b.goals - a.goals,
      )
      .map((p) => [
        p.name,
        club(p.teamId),
        p.position,
        p.games.size,
        p.goals,
        p.assists,
        p.goals + p.assists,
        p.own,
        p.id,
      ]),
  });
  if (sections.includes('events')) {
    const snapshots = new Map(
      data.appearances.map((p) => [
        teamKey(p.matchRoster.matchId, p.playerId),
        fullName(p.identitySnapshot ?? p.player),
      ]),
    );
    const person = (match: number, id?: number) =>
      id ? snapshots.get(teamKey(match, id)) : undefined;
    add({
      key: 'events',
      columns: [
        'Матч №',
        'Матч',
        'Тайм',
        'Минута',
        'Добавлено',
        'Секунда',
        'Команда',
        'Событие',
        'Игрок',
        'Ассистент',
        'Второй игрок',
        'Вес гола',
      ],
      rows: events.map((e) => {
        const m = byId.get(e.matchId)!;
        return [
          e.matchId,
          club(m.homeTeamId) + ' — ' + club(m.awayTeamId),
          e.half,
          e.minute,
          e.addedMinute,
          e.second,
          e.team?.name,
          label(e.eventType),
          person(e.matchId, e.playerId) ?? fullName(e.player),
          person(e.matchId, e.assistPlayerId) ?? fullName(e.assistPlayer),
          person(e.matchId, e.secondaryPlayerId) ?? fullName(e.secondaryPlayer),
          ['goal', 'penalty_goal', 'own_goal'].includes(e.eventType)
            ? Math.max(1, e.goalValue ?? 1)
            : null,
        ];
      }),
    });
  }
  add({
    key: 'discipline',
    columns: [
      'ФИО',
      'Команда',
      'ЖК',
      'Вторые ЖК',
      'КК',
      'Дисквалификации',
      'Назначено матчей',
      'Отбыто матчей',
      'ID игрока',
    ],
    rows: people
      .filter((p) => p.yellow || p.second || p.red || p.bans)
      .map((p) => [
        p.name,
        club(p.teamId),
        p.yellow,
        p.second,
        p.red,
        p.bans,
        p.required,
        p.served,
        p.id,
      ]),
  });
  if (sections.includes('officials')) add(officials(data));
  const identities = new Map(
    people.map((p) => [teamKey(p.teamId, p.id), p.name]),
  );
  add({
    key: 'ovr',
    columns: [
      'Место',
      'Игрок',
      'Последняя команда',
      'Амплуа',
      'OVR',
      'Атака',
      'Созидание',
      'Форма',
      'Опыт',
      'Дисциплина',
      'Влияние',
      'Матчи',
      'Оценка',
    ],
    note: 'Рейтинг рассчитан при выгрузке по подтверждённым матчам выбранного турнира. Версия 1.',
    rows: data.ranking.map((p, i) => [
      i + 1,
      identities.get(teamKey(p.team.id, p.playerId)) ?? p.name,
      p.team.name,
      p.positionName,
      p.ratings.ovr,
      p.ratings.att,
      p.ratings.cre,
      p.ratings.form,
      p.ratings.exp,
      p.ratings.disc,
      p.ratings.imp,
      p.stats.matches,
      p.hasLimitedData ? 'Предварительная' : 'Основная',
    ]),
  });
  return { summary, sheets };
}
