import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    input,
    signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import {
    StatisticsEdition,
    TournamentsApi,
} from '../../entities/tournaments/api/tournaments.api';
import { PlayerLeadersApi } from '../../entities/tournaments/api/player-leaders.api';
import { PlayerLeaderboards } from '../../entities/tournaments/model/player-leader.types';
import { StandingsApi } from '../../entities/standings/api/standings.api';
import {
    PublicBracketMatch,
    PublicTournamentView,
} from '../../entities/standings/model/public-tournament-view.model';
import { StatisticsImageComponent } from '../../shared/ui/statistics-image.component';

const rounds = [
    ['final', 'Финал'],
    ['third_place', 'За 3-е место'],
    ['semi_final', 'Полуфиналы'],
    ['quarter_final', 'Четвертьфиналы'],
    ['round_of_16', '1/8 финала'],
    ['round_of_32', '1/16 финала'],
] as const;
const metrics = [
    { key: 'goalContributions', name: 'Гол + пас', short: 'Г+П' },
    { key: 'goals', name: 'Голы', short: 'Голы' },
    { key: 'assists', name: 'Пасы', short: 'Пасы' },
] as const;

@Component({
    selector: 'app-home-statistics',
    imports: [RouterLink, StatisticsImageComponent],
    templateUrl: './home-statistics.component.html',
    styleUrl: './home-statistics.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomeStatisticsComponent {
    private readonly api = inject(TournamentsApi);
    private readonly standings = inject(StandingsApi);
    private readonly players = inject(PlayerLeadersApi);
    private readonly revision = signal(0);
    readonly tournamentId = input.required<number>();
    readonly editions = signal<StatisticsEdition[]>([]);
    readonly selected = signal<StatisticsEdition | null>(null);
    readonly loading = signal(true);
    readonly failed = signal(false);
    readonly view = signal<PublicTournamentView | null>(null);
    readonly leaders = signal<PlayerLeaderboards | null>(null);
    readonly tableIndex = signal(0);
    readonly playoff = signal(false);
    readonly expanded = signal(false);
    readonly metrics = metrics;
    readonly metric = signal<(typeof metrics)[number]>(metrics[0]);
    readonly ranked = computed(() => this.leaders()?.[this.metric().key] ?? []);
    readonly shown = computed(() =>
        this.ranked().slice(0, this.expanded() ? 10 : 5),
    );
    readonly previous = computed(() =>
        this.editions().find(
            (e) => e.id !== this.tournamentId() && e.finished && e.played > 0,
        ),
    );
    readonly tables = computed(() =>
        (this.view()?.stages ?? []).flatMap((stage) => {
            if (stage.type === 'knockout') return [];
            if (!stage.groups.length)
                return [
                    {
                        label: stage.name,
                        short: stage.name,
                        rows: stage.standings,
                    },
                ];
            return stage.groups.map((group) => ({
                label: stage.name + ' · ' + group.name,
                short: group.name.replace(/^группа\s+/i, ''),
                rows: group.standings,
            }));
        }),
    );
    readonly compactGroups = computed(
        () =>
            this.tables().every((t) => t.short.length <= 2) &&
            new Set(this.tables().map((t) => t.short)).size ===
                this.tables().length,
    );
    readonly table = computed(() => this.tables().at(this.tableIndex()));
    readonly bracket = computed(() => {
        const stages = (this.view()?.stages ?? []).filter(
            (s) => s.bracket.matches.length,
        );
        return stages.flatMap((stage) =>
            rounds
                .map(([type, name]) => ({
                    name: stages.length > 1 ? stage.name + ' · ' + name : name,
                    matches: stage.bracket.matches.filter(
                        (m) => m.roundType === type && m.status !== 'cancelled',
                    ),
                }))
                .filter((r) => r.matches.length),
        );
    });
    readonly inPlayoff = computed(
        () => this.playoff() || (!this.table() && this.bracket().length > 0),
    );
    readonly champion = computed(() => {
        const final = this.bracket()
            .flatMap((r) => r.matches)
            .find(
                (m) =>
                    m.roundType === 'final' &&
                    m.status === 'finished' &&
                    (!m.tie || m.tie.complete),
            );
        if (final) {
            const winner = final.tie?.winnerTeamId ?? final.winnerTeamId;
            return [final.homeTeam, final.awayTeam].find(
                (t) => t && t.id === winner,
            );
        }
        const stages = this.view()?.stages;
        if (
            this.selected()?.finished &&
            stages?.length === 1 &&
            stages[0].type === 'round_robin' &&
            !stages[0].groups.length &&
            !this.bracket().length
        )
            return stages[0].standings.find(
                (row) => row.position === 1 && row.played,
            )?.team;
        return undefined;
    });
    readonly average = computed(() => {
        const stats = this.selected();
        return stats?.played
            ? (stats.goals / stats.played).toLocaleString('ru-RU', {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
              })
            : '—';
    });

    constructor() {
        effect((cleanup) => {
            const id = this.tournamentId();
            this.revision();
            this.loading.set(true);
            this.failed.set(false);
            this.selected.set(null);
            this.editions.set([]);
            const sub = this.api.getStatisticsEditions(id).subscribe({
                next: (list) => {
                    const current = list.find((e) => e.id === id);
                    this.editions.set(list);
                    this.selected.set(
                        current?.played
                            ? current
                            : (list.find((e) => e.played > 0) ??
                                  current ??
                                  null),
                    );
                    if (!list.length) this.loading.set(false);
                },
                error: () => {
                    this.failed.set(true);
                    this.loading.set(false);
                },
            });
            cleanup(() => sub.unsubscribe());
        });
        effect((cleanup) => {
            const edition = this.selected();
            this.tableIndex.set(0);
            this.playoff.set(false);
            this.expanded.set(false);
            this.view.set(null);
            this.leaders.set(null);
            if (!edition) return;
            this.loading.set(edition.played > 0);
            if (!edition.played) return;
            const sub = forkJoin({
                view: this.standings.getPublicTournamentView(edition.id).pipe(
                    catchError((error) =>
                        error.status === 404
                            ? this.standings.getLegacyPublicTournamentView(
                                  edition.id,
                              )
                            : of(null),
                    ),
                    catchError(() => of(null)),
                ),
                players: this.players
                    .getLeaderboards(edition.id, undefined, 10)
                    .pipe(catchError(() => of(null))),
            }).subscribe(({ view, players }) => {
                this.view.set(view);
                this.leaders.set(players?.leaderboards ?? null);
                this.loading.set(false);
            });
            cleanup(() => sub.unsubscribe());
        });
    }

    retry() {
        this.revision.update((n) => n + 1);
    }
    choose(id: string) {
        const edition = this.editions().find((t) => t.id === Number(id));
        if (edition) this.selected.set(edition);
    }
    score(m: PublicBracketMatch) {
        const regular = m.regularTime;
        if (!regular || m.status !== 'finished') return '—';
        return (
            regular.home +
            (m.extraTime?.home ?? 0) +
            ' : ' +
            (regular.away + (m.extraTime?.away ?? 0))
        );
    }
}
