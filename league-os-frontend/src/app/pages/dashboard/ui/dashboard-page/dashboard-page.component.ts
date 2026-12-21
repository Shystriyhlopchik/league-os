import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { catchError, map, of, switchMap } from 'rxjs';
import { TournamentExportApi } from '../../../tournament-export/tournament-export.api';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { SessionStore } from '../../../../entities/user/model/session.store';
import { FeatureFlagsApi } from '../../../../shared/api/feature-flags.api';
import {
    DashboardAccess,
    DashboardAction,
    dashboardActions,
    dashboardModes,
} from '../../model/dashboard-action.model';
import { DashboardPreferences } from '../../model/dashboard-preferences.service';
import { DashboardIconComponent } from './dashboard-icon.component';
import { DashboardSearchComponent } from './dashboard-search.component';

@Component({
    selector: 'app-dashboard-page',
    imports: [RouterLink, DatePipe, DashboardIconComponent, DashboardSearchComponent],
    templateUrl: './dashboard-page.component.html',
    styleUrl: './dashboard-page.component.scss',
})
export class DashboardPageComponent {
    private readonly session = inject(SessionStore);
    private readonly router = inject(Router);
    readonly preferences = inject(DashboardPreferences);
    readonly user = this.session.user;
    readonly initialized = this.session.isInitialized;
    private readonly flags = toSignal(inject(FeatureFlagsApi).get());
    readonly modes = computed(() => {
        const user = this.user();
        return user ? dashboardModes(user) : [];
    });
    readonly mode = computed(
        () =>
            this.modes().find((m) => m.name === this.preferences.data().mode) ??
            this.modes()[0],
    );
    private readonly exportsApi = inject(TournamentExportApi);
    // A regular community member can organize an individual tournament.
    private readonly organizer = toSignal(toObservable(this.user).pipe(
        switchMap(user => user?.communities?.length && !this.session.canManageCommunityTournaments()
            ? this.exportsApi.available().pipe(
                map(list => list.length ? user.id : null),
                catchError(() => of(null)),
            )
            : of(null)),
    ));
    readonly availableActions = computed(() => {
        if (!this.user()) return [];
        const league = this.session.canManageCommunityTournaments();
        const admin = this.session.hasAnyRole('admin', 'super_admin');
        const access: DashboardAccess = {
            common: true,
            league,
            tournamentExport: league || this.organizer() === this.user()?.id,
            admin,
            builder: league && !!this.flags()?.tournamentBuilder,
            matches: admin || league || this.session.hasRole('referee'),
            roster: this.session.canPrepareMatchProtocol(),
            news: this.session.canManageCommunityNews(),
            videos: this.session.canManageCommunityVideos(),
        };
        return dashboardActions.filter((a) => access[a.access]);
    });
    readonly groups = computed(() => {
        const groups = new Map<string, DashboardAction[]>();
        for (const action of this.availableActions()) {
            const links = groups.get(action.group) ?? [];
            links.push(action);
            groups.set(action.group, links);
        }
        return Array.from(groups, ([name, links]) => ({ name, links }));
    });

    readonly limit = 4;
    readonly draft = signal<string[]>([]);
    readonly expanded = signal(false);
    readonly history = computed(() => this.preferences.history(this.availableActions()));
    readonly recent = computed(() =>
        this.expanded() ? this.history() : this.history().slice(0, 3),
    );
    readonly favorites = computed(() => {
        const mode = this.mode();
        if (!mode) return [];
        const saved = this.preferences.data().favorites?.[mode.name];
        if (Array.isArray(saved)) {
            const valid = this.byRoutes(saved);
            if (valid.length) return valid;
        }
        return this.byRoutes(mode.defaults);
    });
    readonly examples = computed(() => {
        const priorities = [
            '/dashboard/match-results',
            '/dashboard/match-registrations',
            '/dashboard/player-profiles',
            '/dashboard/videos',
            '/dashboard/tournament-applications',
            '/dashboard/my-teams',
            '/team',
            '/players',
            '/matches',
        ];
        return this.byRoutes(
            priorities.filter((route) => !this.favorites().some((a) => a.route === route)),
        ).slice(0, 2);
    });

    private byRoutes(routes: string[]) {
        const available = this.availableActions();
        return [...new Set(routes)]
            .flatMap((route) => available.filter((a) => a.route === route))
            .slice(0, this.limit);
    }

    customize(dialog: HTMLDialogElement) {
        this.draft.set(this.favorites().map((a) => a.route));
        dialog.showModal();
    }

    toggle(route: string) {
        this.draft.update((routes) =>
            routes.includes(route)
                ? routes.filter((r) => r !== route)
                : [...routes, route].slice(0, this.limit),
        );
    }

    save(dialog: HTMLDialogElement, reset = false) {
        const favorites = { ...this.preferences.data().favorites };
        if (reset) delete favorites[this.mode().name];
        else favorites[this.mode().name] = this.byRoutes(this.draft()).map((a) => a.route);
        this.preferences.update({ favorites });
        dialog.close();
    }

    logout() {
        this.session.logout();
        void this.router.navigate(['/']);
    }
}
