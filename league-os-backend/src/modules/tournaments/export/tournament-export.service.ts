import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import {
  CommunityMemberEntity,
  CommunityRole,
} from '../../communities/entities/community-member.entity';
import { TournamentMemberEntity } from '../../tournament-members/entities/tournament-member.entity';
import { TournamentMemberRole } from '../../tournament-members/enums/tournament-member-role.enum';
import { TournamentEntity } from '../entities/tournaments.entity';
import type { AuthenticatedTournamentUser } from '../types/authenticated-tournament-request.type';
import { MatchEntity } from '../../matches/entities/match.entity';
import { signedMatchResults } from '../../matches/helper/signed-match-results';
import { MatchEventEntity } from '../../match-events/entities/match-event.entity';
import { MatchRosterPlayerEntity } from '../../match-rosters/entities/match-roster-player.entity';
import { TournamentRosterPlayerEntity } from '../../registrations/entities/registration.entity';
import { TournamentTeamEntity } from '../../tournament-teams/entities/tournament-teams.entity';
import { PlayerSuspensionEntity } from '../../player-suspensions/entities/player-suspension.entity';
import { PlayerTournamentStatEntity } from '../../player-tournament-stats/entities/player-tournament-stat.entity';
import { StandingsService } from '../../standings/standings.service';
import { PlayersService } from '../../players/players.service';
import { tournamentInfo, buildReport, type Section } from './tournament-report';
import { writeWorkbook } from './tournament-workbook';

@Injectable()
export class TournamentExportService {
  constructor(
    private readonly db: DataSource,
    private readonly standings: StandingsService,
    private readonly players: PlayersService,
  ) {}

  // Archived finished editions remain reportable without reactivating them.
  private editions(manager = this.db.manager) {
    return manager
      .createQueryBuilder(TournamentEntity, 't')
      .innerJoinAndSelect('t.season', 'season')
      .innerJoinAndSelect('season.competition', 'competition')
      .innerJoinAndSelect('competition.community', 'community')
      .where(
        "t.status <> 'cancelled' AND (t.lifecycleStatus IS NULL OR t.lifecycleStatus <> 'draft')",
      )
      .andWhere(
        "(t.status = 'finished' OR t.lifecycleStatus = 'completed' OR (t.isActive = true AND (t.status = 'active' OR t.lifecycleStatus = 'in_progress')))",
      );
  }

  async available(user: AuthenticatedTournamentUser) {
    const query = this.editions();
    if (!user.roles?.includes('super_admin')) {
      query
        .innerJoin(
          CommunityMemberEntity,
          'cm',
          'cm.communityId = community.id AND cm.userId = :uid AND cm.isActive = true',
          { uid: user.id },
        )
        .leftJoin(
          TournamentMemberEntity,
          'tm',
          'tm.tournamentId = t.id AND tm.userId = :uid',
        )
        .andWhere(
          'community.isActive = true AND (cm.role IN (:...communityRoles) OR tm.role IN (:...tournamentRoles))',
          {
            communityRoles: [CommunityRole.Owner, CommunityRole.Admin],
            tournamentRoles: [
              TournamentMemberRole.ADMIN,
              TournamentMemberRole.ORGANIZER,
            ],
          },
        );
    }
    const rows = await query
      .orderBy('COALESCE("t"."endDate", "t"."startDate")', 'DESC', 'NULLS LAST')
      .addOrderBy('t.id', 'DESC')
      .getMany();
    return rows
      .map(tournamentInfo)
      .sort((a, b) => Number(b.finished) - Number(a.finished));
  }

  async preview(id: number) {
    const { summary } = await this.read(id, []);
    return summary;
  }

  async download(id: number, sections: Section[]) {
    const report = await this.read(id, sections);
    const buffer = await writeWorkbook(report);
    return { buffer, filename: report.summary.filename };
  }

  private read(tournamentId: number, sections: Section[]) {
    return this.db.transaction('REPEATABLE READ', async (manager) => {
      const tournament = await this.editions(manager)
        .andWhere('t.id = :id', { id: tournamentId })
        .getOne();
      if (!tournament)
        throw new NotFoundException('Турнир недоступен для выгрузки');
      const preview = !sections.length;
      const matches = await manager.find(MatchEntity, {
        where: { tournamentId },
        select: preview
          ? {
              id: true,
              status: true,
              homeTeamId: true,
              awayTeamId: true,
              homeScore: true,
              awayScore: true,
            }
          : undefined,
        relations: preview
          ? {}
          : {
              homeTeam: true,
              awayTeam: true,
              stage: true,
              group: true,
              venue: true,
              officials: sections.includes('officials'),
            },
        order: { matchDatetime: 'ASC', id: 'ASC' },
      });
      const official = await signedMatchResults(manager, matches);
      const matchId = In(official.map((m) => m.id));
      if (preview) {
        const teams = await manager.find(TournamentTeamEntity, {
          where: { tournamentId },
          select: { teamId: true },
        });
        const entries = await manager.find(TournamentRosterPlayerEntity, {
          where: { tournamentId, isActive: true },
          select: { playerId: true },
        });
        const appearances = await manager.find(MatchRosterPlayerEntity, {
          where: { matchRoster: { matchId }, wasAllowed: true },
          select: { playerId: true },
        });
        const teamIds = new Set(teams.map((t) => t.teamId));
        for (const m of matches) {
          if (m.homeTeamId) teamIds.add(m.homeTeamId);
          if (m.awayTeamId) teamIds.add(m.awayTeamId);
        }
        const events = await manager.count(MatchEventEntity, {
          where: { matchId, isCancelled: false },
        });
        return {
          summary: {
            ...tournamentInfo(tournament),
            teams: teamIds.size,
            players: new Set(
              [...entries, ...appearances].map((p) => p.playerId),
            ).size,
            matches: matches.length,
            official: official.length,
            goals: official.reduce(
              (total, m) => total + m.homeScore + m.awayScore,
              0,
            ),
            events,
          },
          sheets: [],
        };
      }
      const teams = await manager.find(TournamentTeamEntity, {
        where: { tournamentId },
        relations: { team: true },
        order: { id: 'ASC' },
      });
      const entries = await manager.find(TournamentRosterPlayerEntity, {
        where: { tournamentId, isActive: true },
        relations: { player: true },
        order: { id: 'ASC' },
      });
      const appearances = await manager.find(MatchRosterPlayerEntity, {
        where: { matchRoster: { matchId }, wasAllowed: true },
        relations: { player: true, matchRoster: { team: true } },
        order: { id: 'ASC' },
      });
      const events = await manager.find(MatchEventEntity, {
        where: { matchId, isCancelled: false },
        relations: {
          team: true,
          player: true,
          assistPlayer: true,
          secondaryPlayer: true,
        },
        order: {
          matchId: 'ASC',
          minute: 'ASC',
          addedMinute: 'ASC',
          second: 'ASC',
          id: 'ASC',
        },
      });
      const suspensions = sections.includes('discipline')
        ? await manager.find(PlayerSuspensionEntity, {
            where: { tournamentId },
            relations: { team: true, player: true },
            order: { id: 'ASC' },
          })
        : [];
      const ranking = sections.includes('ovr')
        ? this.players.buildTournamentCards(
            tournament,
            official,
            appearances,
            events,
            await manager.find(PlayerTournamentStatEntity, {
              where: { tournamentId },
            }),
          ).players
        : [];
      const view = sections.some(
        (s) => s === 'standings' || s === 'teams' || s === 'summary',
      )
        ? await this.standings
            .withManager(manager)
            .getPublicTournamentView(tournamentId)
        : null;
      return buildReport(
        {
          tournament,
          matches,
          official,
          teams,
          entries,
          appearances,
          events,
          suspensions,
          ranking,
          view,
        },
        sections,
      );
    });
  }
}
