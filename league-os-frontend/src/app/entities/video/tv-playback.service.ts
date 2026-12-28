import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { Dialog } from '@angular/cdk/dialog';
import { filter } from 'rxjs';
import { VideoPlayerComponent } from './video-player.component';

const dismissedKey = 'league.tv.dismissed';
const positionKey = 'league.tv.position';

function readPosition() {
    try {
        const saved = localStorage.getItem(positionKey);
        if (saved) {
            const { x, y } = JSON.parse(saved);
            if (
                typeof x === 'number' &&
                x >= 0 &&
                x <= 1 &&
                typeof y === 'number' &&
                y >= 0 &&
                y <= 1
            ) return { x, y };
        }
    } catch {
        // Storage may be disabled or contain a malformed value.
    }
    return { x: 1, y: 1 };
}

const privatePages = new Set([
    'dashboard',
    'login',
    'register',
    'forgot-password',
    'reset-password',
]);

@Injectable({ providedIn: 'root' })
export class TvPlayback {
    private readonly router = inject(Router);
    private readonly requested = signal(false);
    private readonly blocked = signal(true);
    private readonly recordings = signal(0);
    private readonly onTvPage = signal(false);
    private dismissed = false;
    readonly expanded = signal(false);
    // Fractions of the space left after subtracting the mini-player's size.
    readonly position = signal(readPosition());
    readonly muted = signal(true);
    readonly communityId = signal<number | undefined>(undefined);
    readonly visible = computed(
        () => this.requested() && !this.blocked() && !this.recordings(),
    );
    readonly needsProgramme = computed(() => this.visible() || this.onTvPage());

    constructor() {
        try {
            this.dismissed = sessionStorage.getItem(dismissedKey) === '1';
        } catch {
            /* Storage is optional in private browsing. */
        }

        this.router.events
            .pipe(
                filter((e): e is NavigationEnd => e instanceof NavigationEnd),
                takeUntilDestroyed(),
            )
            .subscribe((e) => this.navigate(e.urlAfterRedirects));
        if (this.router.navigated) this.navigate(this.router.url);

        // Clips from both the home and team pages play in CDK dialogs.
        inject(Dialog)
            .afterOpened.pipe(takeUntilDestroyed())
            .subscribe((ref) => {
                if (!(ref.componentInstance instanceof VideoPlayerComponent))
                    return;
                ref.closed.subscribe(this.suspendForRecording());
            });
    }

    suspendForRecording() {
        this.recordings.update((n) => n + 1);
        return () => this.recordings.update((n) => n - 1);
    }

    private navigate(url: string) {
        const tree = this.router.parseUrl(url);
        const first = tree.root.children['primary']?.segments[0]?.path ?? '';
        const tv = first === 'tv';
        // Keep the selected channel when unrelated links drop the query string.
        if (tv || !first) {
            const id = Number(tree.queryParams['communityId']);
            if (Number.isSafeInteger(id) && id > 0) this.communityId.set(id);
            else if (!this.requested()) this.communityId.set(undefined);
        }
        this.onTvPage.set(tv);
        this.blocked.set(
            privatePages.has(first) || (tv && !!tree.queryParams['video']),
        );
        this.expanded.set(false);
        if (!first && !this.dismissed) this.requested.set(true);
        if (
            tv &&
            tree.queryParams['watch'] === '1' &&
            !this.blocked() &&
            !this.dismissed
        )
            this.open();
    }

    open() {
        this.remember(false);
        this.requested.set(true);
        this.expanded.set(true);
    }

    close() {
        this.remember(true);
        this.requested.set(false);
        this.expanded.set(false);
        this.muted.set(true);
    }

    savePosition() {
        try {
            localStorage.setItem(positionKey, JSON.stringify(this.position()));
        } catch {
            // The position remains usable in memory if persistence is blocked.
        }
    }

    private remember(dismissed: boolean) {
        this.dismissed = dismissed;
        try {
            if (dismissed) sessionStorage.setItem(dismissedKey, '1');
            else sessionStorage.removeItem(dismissedKey);
        } catch {
            /* The in-memory choice still applies for this visit. */
        }
    }
}
