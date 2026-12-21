import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    inject,
    signal,
} from '@angular/core';
import { Location } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { of, switchMap } from 'rxjs';
import { PlayerCardsApi } from '../../entities/player-card/api/player-cards.api';
import {
    PlayerStatistics,
    TournamentPlayerStatistics,
} from '../../entities/player-card/model/player-card.types';
import {
    StatisticsEdition,
    TournamentsApi,
} from '../../entities/tournaments/api/tournaments.api';
import { StatisticsImageComponent } from '../../shared/ui/statistics-image.component';

const metrics = [
    { key: 'matches', short: 'И', label: 'Игры' },
    { key: 'goals', short: 'Г', label: 'Голы' },
    { key: 'assists', short: 'П', label: 'Передачи' },
    { key: 'goalContributions', short: 'Г+П', label: 'Гол + пас' },
    { key: 'yellowCards', short: 'ЖК', label: 'Жёлтые карточки' },
    { key: 'redCards', short: 'КК', label: 'Красные карточки' },
] as const;
const columns = [
    { key: 'name', short: 'Игрок', label: 'Игрок' },
    { key: 'team', short: 'Команда', label: 'Команда' },
    { key: 'ovr', short: 'OVR', label: 'Рейтинг OVR' },
    ...metrics,
] as const;
type SortKey = (typeof columns)[number]['key'];
const pageSize = 25;
const normalize = (text: string) =>
    text.toLocaleLowerCase('ru').replace(/ё/g, 'е').trim();
const byName = (a: PlayerStatistics, b: PlayerStatistics) =>
    a.name.localeCompare(b.name, 'ru') || a.playerId - b.playerId;

@Component({
    selector: 'app-player-statistics',
    imports: [RouterLink, StatisticsImageComponent],
    templateUrl: './player-statistics.component.html',
    styleUrl: './player-statistics.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayerStatisticsComponent {
    private readonly api = inject(PlayerCardsApi);
    private readonly tournaments = inject(TournamentsApi);
    private readonly route = inject(ActivatedRoute);
    private readonly location = inject(Location);
    private readonly revision = signal(0);
    private readonly requestedId = signal(0);
    readonly editions = signal<StatisticsEdition[]>([]);
    readonly selected = computed(
        () =>
            this.editions().find((e) => e.id === this.requestedId()) ??
            this.editions().find((e) => e.played > 0) ??
            this.editions()[0],
    );
    readonly data = signal<TournamentPlayerStatistics | null>(null);
    readonly error = signal(false);
    readonly loading = signal(true);
    readonly search = signal('');
    readonly group = signal(0);
    readonly team = signal(0);
    readonly position = signal('');
    readonly sort = signal<SortKey>('goalContributions');
    readonly descending = signal(true);
    readonly limit = signal(pageSize);
    readonly metrics = metrics;
    readonly columns = columns;
    readonly filtersActive = computed(
        () =>
            !!(this.search() || this.team() || this.group() || this.position()),
    );
    readonly groupRows = computed(() => {
        const data = this.data();
        if (!data) return [];
        const group = data.groups.find((g) => g.id === this.group());
        if (!group) return data.players;
        const totals = new Map(group.rows.map((row) => [row.playerId, row]));
        return data.players
            .filter((p) => totals.has(p.playerId))
            .map((p) => ({ ...p, ...totals.get(p.playerId) }));
    });
    readonly teams = computed(() =>
        Array.from(
            new Map(this.groupRows().map((p) => [p.team.id, p.team])).values(),
        ).sort((a, b) => a.name.localeCompare(b.name, 'ru')),
    );
    readonly positions = computed(() =>
        Array.from(
            new Map(
                this.data()?.players.map((p) => [p.position, p.positionName]),
            ).entries(),
        ).sort((a, b) => a[1].localeCompare(b[1], 'ru')),
    );
    readonly rows = computed(() => {
        const words = normalize(this.search()).split(/\s+/);
        const key = this.sort();
        const direction = this.descending() ? -1 : 1;
        const team = this.team();
        const position = this.position();
        return this.groupRows()
            .filter(
                (p) =>
                    (!team || p.team.id === team) &&
                    (!position || p.position === position) &&
                    words.every((word) => normalize(p.name).includes(word)),
            )
            .sort((a, b) => {
                const diff =
                    key === 'name'
                        ? byName(a, b)
                        : key === 'team'
                          ? a.team.name.localeCompare(b.team.name, 'ru')
                          : a[key] - b[key];
                return diff * direction || byName(a, b);
            });
    });
    readonly visible = computed(() => this.rows().slice(0, this.limit()));

    constructor() {
        this.route.queryParamMap
            .pipe(takeUntilDestroyed())
            .subscribe((params) => {
                this.requestedId.set(Number(params.get('tournament')));
                this.setSort(params.get('sort') ?? 'goalContributions');
                if (params.get('direction') === 'asc')
                    this.descending.set(false);
                if (params.get('direction') === 'desc')
                    this.descending.set(true);
            });
        // Keep links shareable without resetting the scroll position on a sort.
        effect(() => {
            const edition = this.selected();
            if (!edition) return;
            const query = new URLSearchParams({
                tournament: String(edition.id),
                sort: this.sort(),
                direction: this.descending() ? 'desc' : 'asc',
            });
            this.location.replaceState(
                '/statistics/players',
                query.toString(),
                this.location.getState(),
            );
        });
        effect((cleanup) => {
            this.revision();
            this.error.set(false);
            this.loading.set(true);
            this.editions.set([]);
            const sub = this.tournaments
                .getActiveTournament()
                .pipe(
                    switchMap((active) =>
                        active
                            ? this.tournaments.getStatisticsEditions(active.id)
                            : of([]),
                    ),
                )
                .subscribe({
                    next: (list) => {
                        this.editions.set(list);
                        if (!list.length) this.loading.set(false);
                    },
                    error: () => this.fail(),
                });
            cleanup(() => sub.unsubscribe());
        });
        effect((cleanup) => {
            const edition = this.selected();
            this.data.set(null);
            this.reset();
            if (!edition) return;
            this.error.set(false);
            this.loading.set(!!edition.played);
            if (!edition.played) return;
            const sub = this.api.getStatistics(edition.id).subscribe({
                next: (data) => {
                    this.data.set(data);
                    this.loading.set(false);
                },
                error: () => this.fail(),
            });
            cleanup(() => sub.unsubscribe());
        });
    }
    private fail() {
        this.loading.set(false);
        this.error.set(true);
    }
    retry() {
        this.revision.update((v) => v + 1);
    }
    choose(id: string) {
        this.requestedId.set(Number(id));
    }
    chooseGroup(id: string) {
        this.group.set(Number(id));
        this.team.set(0);
        this.firstPage();
    }
    reset() {
        this.search.set('');
        this.position.set('');
        this.chooseGroup('0');
    }
    firstPage() {
        this.limit.set(pageSize);
    }
    more() {
        this.limit.update((n) => n + pageSize);
    }
    setSort(value: string) {
        const key =
            columns.find((c) => c.key === value)?.key ?? 'goalContributions';
        this.sort.set(key);
        this.descending.set(key !== 'name' && key !== 'team');
        this.firstPage();
    }
    toggleSort(key: SortKey) {
        if (key !== this.sort()) return this.setSort(key);
        this.descending.update((v) => !v);
        this.firstPage();
    }
}
