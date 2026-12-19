import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { SessionStore } from '../../../entities/user/model/session.store';
import { dashboardActions, DashboardLink } from './dashboard-action.model';

interface Visit {
    route: string;
    title?: string;
    at: number;
}
interface Preferences {
    mode?: string;
    favorites?: Record<string, string[]>;
    visits?: Visit[];
}

function readPreferences(key: string): Preferences {
    try {
        const value = JSON.parse(localStorage.getItem(key) ?? '{}');
        return value && typeof value === 'object' ? value : {};
    } catch {
        return {};
    }
}

// Only public search results may be restored without a corresponding catalog entry.
function publicIcon(route: string): string | null {
    if (/^\/team\/\d+$/.test(route)) return 'users';
    if (/^\/matches\/\d+\/protocol$/.test(route)) return 'timer';
    return null;
}

@Injectable({ providedIn: 'root' })
export class DashboardPreferences {
    private readonly session = inject(SessionStore);
    private readonly router = inject(Router);
    private readonly key = computed(() => {
        const user = this.session.user();
        return user ? 'league-os.dashboard.v1.' + user.id : null;
    });
    private readonly state = computed(() => {
        const key = this.key();
        return signal<Preferences>(key ? readPreferences(key) : {});
    });
    readonly data = computed(() => this.state()());

    constructor() {
        // NavigationEnd skips cancelled transitions and redirects to sign-in.
        this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
            if (!(event instanceof NavigationEnd) || !this.key()) return;
            const route = event.urlAfterRedirects.split(/[?#]/)[0];
            const info = this.router.getCurrentNavigation()?.extras.info as
                | DashboardLink
                | undefined;
            const title = publicIcon(route) && info?.route === route ? info.title : undefined;
            if (!title && !dashboardActions.some((item) => item.route === route)) return;
            const visits = this.visits().filter((item) => item.route !== route);
            this.update({
                visits: [{ route, title, at: Date.now() }, ...visits].slice(0, 20),
            });
        });
    }

    private visits(): Visit[] {
        const visits = this.data().visits;
        return Array.isArray(visits)
            ? visits.filter(
                  (v) =>
                      typeof v?.route === 'string' &&
                      Number.isFinite(v.at) &&
                      v.at > 0 &&
                      v.at < 8640000000000000,
              )
            : [];
    }

    history(available: DashboardLink[]) {
        return this.visits().flatMap((visit) => {
            const action = available.find((item) => item.route === visit.route);
            if (action) return [{ ...action, at: visit.at }];
            const icon = publicIcon(visit.route);
            if (!icon || typeof visit.title !== 'string') return [];
            return [
                {
                    route: visit.route,
                    title: visit.title,
                    description: '',
                    icon,
                    at: visit.at,
                },
            ];
        });
    }

    update(changes: Preferences) {
        const key = this.key();
        if (!key) return;
        const next = { ...this.data(), ...changes };
        this.state().set(next);
        try {
            localStorage.setItem(key, JSON.stringify(next));
        } catch {
            // Keep the settings in memory if browser storage is disabled or full.
        }
    }
}
