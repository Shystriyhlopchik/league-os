import {
    Component,
    computed,
    effect,
    inject,
    input,
    signal,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { interval, map } from 'rxjs';
import { matchCardState } from '../../../entities/match/model/match-card.vm';
import { MatchCardComponent } from '../../../entities/match/ui/match-card/match-card.component';
import { MatchesSliderStore } from '../model/matches-slider.store';

type Filter = 'upcoming' | 'results' | 'all';
const PAGE_SIZE = 3;

@Component({
    selector: 'app-matches-slider',
    imports: [MatchCardComponent, RouterLink],
    providers: [MatchesSliderStore],
    templateUrl: './matches-slider.component.html',
    styleUrl: './matches-slider.component.scss',
})
export class MatchesSliderComponent {
    private readonly store = inject(MatchesSliderStore);
    readonly communityId = input<number | string>();
    readonly isLoading = this.store.isLoading;
    readonly error = this.store.error;
    readonly filters = [
        { key: 'upcoming', title: 'Ближайшие' },
        { key: 'results', title: 'Результаты' },
        { key: 'all', title: 'Все матчи' },
    ] as const;
    private readonly choice = signal<Filter | null>(null);
    private readonly limit = signal(PAGE_SIZE);
    readonly now = toSignal(interval(60_000).pipe(map(() => new Date())), {
        initialValue: new Date(),
    });

    readonly groups = computed(() => {
        const now = this.now();
        const cards = this.store.matches().map((match) => ({
            match,
            state: matchCardState(match, now),
            start: new Date(match.matchDateTime).getTime(),
        }));
        const live = cards.filter((c) => c.state === 'live');
        const scheduled = cards
            .filter((c) => c.state === 'scheduled')
            .sort((a, b) => a.start - b.start);
        const upcoming = [...live, ...scheduled];
        const previous = cards
            .filter((c) => c.state === 'finished' || c.state === 'pending')
            .sort((a, b) => b.start - a.start);
        const results = previous.filter((c) => c.state === 'finished');
        const other = cards.filter(
            (c) => c.state === 'postponed' || c.state === 'cancelled',
        );
        return { upcoming, results, all: [...upcoming, ...previous, ...other] };
    });

    readonly activeFilter = computed(() => {
        const { upcoming, results } = this.groups();
        return (
            this.choice() ??
            (upcoming.length ? 'upcoming' : results.length ? 'results' : 'all')
        );
    });
    readonly filtered = computed(() => this.groups()[this.activeFilter()]);
    readonly visible = computed(() => this.filtered().slice(0, this.limit()));

    constructor() {
        effect(() => {
            this.choice.set(null);
            this.limit.set(PAGE_SIZE);
            this.reload();
        });
    }

    reload(): void {
        this.store.loadActiveCommunity(this.communityId());
    }

    selectFilter(filter: Filter): void {
        this.choice.set(filter);
        this.limit.set(PAGE_SIZE);
    }

    showMore(): void {
        this.limit.update((count) => count + PAGE_SIZE);
    }
}
