import { DatePipe } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import {
    MapTeam,
    TeamMapApi,
    TeamMapView,
} from '../../entities/team/api/team-map.api';
import {
    TeamOverview,
    TeamPublicApi,
} from '../../entities/team/api/team-public.api';
import { CityMapComponent } from '../../shared/ui/city-map/city-map.component';

@Component({
    selector: 'app-teams-map',
    imports: [RouterLink, FormsModule, DatePipe, CityMapComponent],
    templateUrl: './teams-map.component.html',
    styleUrl: './teams-map.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TeamsMapComponent {
    private readonly api = inject(TeamMapApi);
    private readonly publicTeams = inject(TeamPublicApi);
    private destroyed = false;
    private request = 0;
    readonly map = viewChild(CityMapComponent);
    readonly data = signal<TeamMapView | null>(null);
    readonly loading = signal(true);
    readonly failed = signal(false);
    readonly query = signal('');
    readonly district = signal('');
    readonly selectedTeamId = signal<number | null>(null);
    readonly overview = signal<TeamOverview | null>(null);
    readonly detailsLoading = signal(false);
    readonly detailsFailed = signal(false);
    readonly failedLogos = signal<Set<number>>(new Set());
    readonly failedPhotos = signal<Set<number>>(new Set());
    readonly teams = computed(() => this.data()?.teams ?? []);
    readonly districts = computed(() =>
        [
            ...new Set(
                this.teams()
                    .map((t) => t.location?.district)
                    .filter((d): d is string => !!d),
            ),
        ].sort((a, b) => a.localeCompare(b, 'ru')),
    );
    readonly filtered = computed(() => {
        const q = this.query().trim().toLocaleLowerCase('ru');
        return this.teams().filter(
            (t) =>
                (!this.district() ||
                    t.location?.district === this.district()) &&
                (!q ||
                    [t.name, t.city, t.location?.district, t.location?.label]
                        .join(' ')
                        .toLocaleLowerCase('ru')
                        .includes(q)),
        );
    });
    readonly points = computed(() =>
        this.filtered().flatMap((team) =>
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
        this.selectedTeamId.set(id);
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
    reset() {
        this.query.set('');
        this.district.set('');
        this.map()?.showAll();
    }
    markLogoFailed(id: number) {
        this.failedLogos.update((ids) => new Set([...ids, id]));
    }
    markPhotoFailed(id: number) {
        this.failedPhotos.update((ids) => new Set([...ids, id]));
    }
}
