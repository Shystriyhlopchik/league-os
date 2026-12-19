import { DatePipe } from '@angular/common';
import {
    Component,
    computed,
    DestroyRef,
    ElementRef,
    HostListener,
    inject,
    input,
    signal,
    viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { MatchApi } from '../../../../entities/match/api/match.api';
import { TeamsApi } from '../../../../entities/team/api/teams.api';
import {
    DashboardAction,
    DashboardLink,
    normalizeSearch,
    searchLinks,
} from '../../model/dashboard-action.model';
import { DashboardIconComponent } from './dashboard-icon.component';

@Component({
    selector: 'app-dashboard-search',
    imports: [RouterLink, DashboardIconComponent],
    providers: [DatePipe],
    templateUrl: './dashboard-search.component.html',
    styleUrl: './dashboard-search.component.scss',
})
export class DashboardSearchComponent {
    private readonly teams = inject(TeamsApi);
    private readonly matches = inject(MatchApi);
    private readonly date = inject(DatePipe);
    private readonly destroyRef = inject(DestroyRef);
    private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');
    private readonly results = viewChild<ElementRef<HTMLElement>>('results');
    readonly actions = input.required<DashboardAction[]>();
    readonly examples = input.required<DashboardAction[]>();
    readonly query = signal('');
    readonly focused = signal(false);
    readonly selected = signal(0);
    readonly loading = signal(false);
    readonly failed = signal(false);
    readonly publicLinks = signal<DashboardLink[]>([]);
    private loaded = false;
    readonly open = computed(() => this.focused() && !!this.query().trim());
    readonly links = computed(() => {
        const q = normalizeSearch(this.query());
        if (!q) return [];
        const actions = searchLinks(this.actions(), q);
        const external = searchLinks(this.publicLinks(), q);
        return [...actions, ...external];
    });

    @HostListener('document:keydown', ['$event'])
    shortcut(event: KeyboardEvent) {
        if (
            (event.ctrlKey || event.metaKey) &&
            event.code === 'KeyK' &&
            !document.querySelector('dialog[open]')
        ) {
            event.preventDefault();
            this.field().nativeElement.focus();
            this.field().nativeElement.select();
        }
    }

    change(value: string) {
        this.query.set(value);
        this.selected.set(0);
        this.focused.set(true);
        const results = this.results();
        if (results) results.nativeElement.scrollTop = 0;
        if (!normalizeSearch(value) || this.loaded || this.loading()) return;
        this.loading.set(true);
        this.failed.set(false);
        const fallback = () => {
            this.failed.set(true);
            return of([]);
        };
        forkJoin({
            teams: this.teams.getTeams().pipe(
                map((teams) =>
                    teams.map((team) => ({
                        title: team.name,
                        route: '/team/' + team.id,
                        description: [
                            'Команда',
                            team.city || team.village,
                            team.shortName !== team.name ? team.shortName : null,
                        ]
                            .filter(Boolean)
                            .join(' · '),
                        icon: 'users',
                    })),
                ),
                catchError(fallback),
            ),
            matches: this.matches.getActiveCommunityMatches().pipe(
                map((matches) =>
                    matches.map((match) => ({
                        title: match.homeTeam.name + ' — ' + match.awayTeam.name,
                        route: '/matches/' + match.id + '/protocol',
                        description: [
                            'Матч',
                            match.postponed
                                ? 'Перенесён'
                                : this.date.transform(
                                      match.matchDateTime,
                                      'dd.MM.yyyy, HH:mm',
                                  ),
                            match.tournament?.name,
                        ]
                            .filter(Boolean)
                            .join(' · '),
                        icon: 'timer',
                    })),
                ),
                catchError(fallback),
            ),
        })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(({ teams, matches }) => {
                this.publicLinks.set([...teams, ...matches]);
                this.loaded = true;
                this.loading.set(false);
            });
    }

    retry() {
        this.loaded = false;
        this.field().nativeElement.focus();
        this.change(this.query());
    }

    keydown(event: KeyboardEvent) {
        if (event.key === 'Escape') {
            event.preventDefault();
            this.change('');
            this.field().nativeElement.focus();
            return;
        }
        const count = this.links().length;
        if (!this.open() || !count) return;
        const links = this.results()?.nativeElement.querySelectorAll('a');
        if (event.key === 'Enter') {
            event.preventDefault();
            links?.[this.selected()]?.click();
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            this.selected.update(
                (i) => (i + (event.key === 'ArrowDown' ? 1 : -1) + count) % count,
            );
            links?.[this.selected()]?.scrollIntoView({ block: 'nearest' });
        }
    }

    blur(event: FocusEvent) {
        if (
            !(event.currentTarget as HTMLElement).contains(event.relatedTarget as Node | null)
        ) {
            this.focused.set(false);
        }
    }
}
