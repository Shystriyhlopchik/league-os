import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    signal,
    afterNextRender,
    ElementRef,
    Injector,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TeamMapApi, TeamMapView } from '../../entities/team/api/team-map.api';
import {
    TeamOverview,
    TeamPublicApi,
} from '../../entities/team/api/team-public.api';
import { StatisticsImageComponent } from '../../shared/ui/statistics-image.component';
import { CityMapComponent } from '../../shared/ui/city-map/city-map.component';

@Component({
    selector: 'app-teams-map',
    imports: [RouterLink, DatePipe, CityMapComponent, StatisticsImageComponent],
    templateUrl: './teams-map.component.html',
    styleUrl: './teams-map.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamsMapComponent {
    private readonly api = inject(TeamMapApi);
    private readonly publicTeams = inject(TeamPublicApi);
    private destroyed = false;
    private request = 0;
    private readonly injector = inject(Injector);
    private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
    readonly interactive = signal(false);
    readonly data = signal<TeamMapView | null>(null);
    readonly loading = signal(true);
    readonly failed = signal(false);
    readonly selectedTeamId = signal<number | null>(null);
    readonly overview = signal<TeamOverview | null>(null);
    readonly detailsLoading = signal(false);
    readonly detailsFailed = signal(false);
    readonly failedPhotos = signal<Set<number>>(new Set());
    readonly teams = computed(() =>
        [...(this.data()?.teams ?? [])].sort((a, b) =>
            a.name.localeCompare(b.name, 'ru'),
        ),
    );
    readonly points = computed(() =>
        this.teams().flatMap((team) =>
            team.location
                ? [
                      {
                          id: team.id,
                          name: team.name,
                          longitude: team.location.longitude,
                          latitude: team.location.latitude,
                          logoUrl: team.logoUrl,
                      },
                  ]
                : [],
        ),
    );
    readonly selectedTeam = computed(
        () => this.teams().find((t) => t.id === this.selectedTeamId()) ?? null,
    );
    readonly activeTournaments = computed(
        () =>
            this.overview()?.tournaments.filter((t) =>
                ['published', 'in_progress'].includes(t.status),
            ) ?? [],
    );
    readonly nextMatch = computed(() => {
        const active = new Set(this.activeTournaments().map((t) => t.id));
        return (
            this.overview()
                ?.matches.filter(
                    (m) =>
                        active.has(m.tournamentId) &&
                        m.status === 'scheduled' &&
                        m.matchDatetime &&
                        Date.parse(m.matchDatetime + '+03:00') >= Date.now(),
                )
                .sort((a, b) =>
                    a.matchDatetime!.localeCompare(b.matchDatetime!),
                )[0] ?? null
        );
    });
    constructor() {
        inject(DestroyRef).onDestroy(() => {
            this.destroyed = true;
            this.request++;
        });
        void this.load();
    }
    async load() {
        this.loading.set(true);
        this.failed.set(false);
        try {
            const data = await firstValueFrom(this.api.load());
            if (!this.destroyed) this.data.set(data);
        } catch {
            if (!this.destroyed) this.failed.set(true);
        } finally {
            if (!this.destroyed) this.loading.set(false);
        }
    }
    async selectTeam(id: number) {
        const team = this.teams().find((t) => t.id === id);
        if (!team) return;
        const opening = this.selectedTeamId() === null;
        this.selectedTeamId.set(id);
        if (opening) this.focusAfterRender('.back');
        this.overview.set(null);
        this.detailsLoading.set(true);
        this.detailsFailed.set(false);
        const request = ++this.request;
        try {
            const overview = await firstValueFrom(
                this.publicTeams.overview(id, this.data()!.community.id),
            );
            if (!this.destroyed && request === this.request)
                this.overview.set(overview);
        } catch {
            if (!this.destroyed && request === this.request)
                this.detailsFailed.set(true);
        } finally {
            if (!this.destroyed && request === this.request)
                this.detailsLoading.set(false);
        }
    }
    closeTeam() {
        const id = this.selectedTeamId();
        if (id === null) return;
        this.request++;
        this.selectedTeamId.set(null);
        this.overview.set(null);
        this.detailsLoading.set(false);
        this.detailsFailed.set(false);
        this.focusAfterRender(`[data-team-id="${id}"]`);
    }
    private focusAfterRender(selector: string) {
        afterNextRender(
            () => {
                const target =
                    this.host.nativeElement.querySelector<HTMLElement>(
                        selector,
                    );
                target?.focus({ preventScroll: true });
                const visibleArea = target?.closest('.team-detail') ?? target;
                visibleArea?.scrollIntoView({
                    block: 'nearest',
                    behavior: 'instant',
                });
            },
            { injector: this.injector },
        );
    }
    markPhotoFailed(id: number) {
        this.failedPhotos.update((ids) => new Set([...ids, id]));
    }
}
