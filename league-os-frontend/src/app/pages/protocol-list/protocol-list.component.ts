import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
    Component,
    computed,
    inject,
    Injectable,
    input,
    OnInit,
    signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import {
    FinishedMatch,
    OverdueMatch,
} from '../../entities/match-service/model/match-service.types';
import { matchRoundLabel } from '../../entities/match/model/match-round-label';
import type { MatchResultsStore } from '../match-results/match-results.store';
import type { EditingProtocolStore } from '../editing-protocol/editing-protocol.store';

const pendingFilters = [
    { id: 'all', label: 'Все матчи' },
    { id: 'draft', label: 'Черновики' },
    { id: 'ready', label: 'К вводу' },
    { id: 'rosters', label: 'Проверить составы' },
] as const;
const finishedFilters = [
    { id: 'all', label: 'Все матчи' },
    { id: 'home', label: 'Победа хозяев' },
    { id: 'draw', label: 'Ничьи' },
    { id: 'away', label: 'Победа гостей' },
] as const;
type Filter = (typeof pendingFilters | typeof finishedFilters)[number]['id'];
type ResultRow = ReturnType<typeof resultRow>;

function normalize(value: string) {
    return value.toLowerCase().replace(/ё/g, 'е').trim();
}

function finishedResult(match: FinishedMatch) {
    const { resolutionType, penalties } = match;
    const diff = penalties
        ? penalties.home - penalties.away
        : match.homeScore - match.awayScore;
    const state = diff === 0 ? 'draw' : diff > 0 ? 'home' : 'away';
    const labels = {
        regular_time: 'Завершён',
        extra_time: 'Доп. время',
        penalties: penalties
            ? `Пен. ${penalties.home}:${penalties.away}`
            : 'Пенальти',
        technical: 'Тех. итог',
        walkover: 'Неявка',
    };
    return {
        state,
        score: match,
        status: labels[resolutionType ?? 'regular_time'],
        action: 'Изменить',
    };
}

function pendingResult({ protocol }: OverdueMatch) {
    if (protocol.eventCount) {
        return {
            state: 'draft',
            score: protocol,
            status: 'Черновик',
            action: 'Продолжить',
        };
    }
    return protocol.approvedRosters === 2
        ? {
              state: 'ready',
              score: null,
              status: 'К вводу',
              action: 'Ввести счёт',
          }
        : {
              state: 'rosters',
              score: null,
              status: `Составы ${protocol.approvedRosters}/2`,
              action: 'Проверить',
          };
}

function resultRow(match: OverdueMatch | FinishedMatch) {
    const { homeTeam, awayTeam } = match;
    const result =
        'protocol' in match ? pendingResult(match) : finishedResult(match);
    const round = matchRoundLabel(match.round ?? '');
    const search = normalize(
        [
            homeTeam.name,
            awayTeam.name,
            homeTeam.shortName,
            awayTeam.shortName,
            match.tournamentName,
            round,
            match.venue?.name,
            match.matchDatetime?.slice(0, 10).split('-').reverse().join('.'),
        ].join(' '),
    );
    return { match, round, search, ...result };
}

// Keep the list selection across protocol and team routes, but always refetch matches.
@Injectable({ providedIn: 'root' })
class ProtocolFilters {
    path = '';
    readonly filter = signal<Filter>('all');
    readonly query = signal('');
    readonly tournamentId = signal(0);
    readonly date = signal('');

    readonly active = computed(
        () =>
            !!(
                this.query() ||
                this.date() ||
                this.tournamentId() ||
                this.filter() !== 'all'
            ),
    );
    reset(): void {
        this.filter.set('all');
        this.tournamentId.set(0);
        this.query.set('');
        this.date.set('');
    }
}

@Component({
    selector: 'app-protocol-list',
    imports: [DatePipe, NgTemplateOutlet, RouterLink],
    templateUrl: './protocol-list.component.html',
    styleUrl: './protocol-list.component.scss',
})
export class ProtocolListComponent implements OnInit {
    readonly store = input.required<MatchResultsStore | EditingProtocolStore>();
    readonly finished = input(false);
    readonly basePath = computed(() =>
        this.finished()
            ? '/dashboard/editing-protocol'
            : '/dashboard/match-results',
    );
    readonly selection = inject(ProtocolFilters);
    private readonly previousUrl = inject(Router)
        .getCurrentNavigation()
        ?.previousNavigation?.finalUrl?.toString();

    readonly tournaments = computed(() => [
        ...new Map(
            this.store()
                .matches()
                .map((m) => [m.tournamentId, m.tournamentName]),
        ),
    ]);
    private readonly rows = computed(() =>
        this.store().matches().map(resultRow),
    );
    private readonly matching = computed(() => {
        const words = normalize(this.selection.query()).split(/\s+/);
        const id = this.selection.tournamentId();
        const date = this.selection.date();
        return this.rows().filter(
            ({ match, search }) =>
                (!id || match.tournamentId === id) &&
                (!date || match.matchDatetime?.startsWith(date)) &&
                words.every((word) => search.includes(word)),
        );
    });
    readonly filters = computed(() =>
        (this.finished() ? finishedFilters : pendingFilters).map((item) => ({
            ...item,
            count: this.matching().filter(
                (row) => item.id === 'all' || row.state === item.id,
            ).length,
        })),
    );
    readonly count = computed(
        () =>
            this.filters().find((item) => item.id === this.selection.filter())
                ?.count ?? 0,
    );
    readonly days = computed(() => {
        const days = new Map<string, ResultRow[]>();
        const filter = this.selection.filter();
        for (const row of this.matching()) {
            if (filter !== 'all' && row.state !== filter) continue;
            const key = row.match.matchDatetime?.slice(0, 10) ?? '';
            const group = days.get(key) ?? [];
            group.push(row);
            days.set(key, group);
        }
        return Array.from(days, ([date, rows]) => ({ date, rows }));
    });

    ngOnInit(): void {
        if (
            this.selection.path !== this.basePath() ||
            !this.previousUrl?.startsWith(this.basePath() + '/')
        ) {
            this.selection.path = this.basePath();
            this.selection.reset();
        }
        this.store().loadMatches();
    }

    initials(name: string): string {
        const words = name.trim().split(/\s+/);
        return (
            words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)
        ).toUpperCase();
    }
}
