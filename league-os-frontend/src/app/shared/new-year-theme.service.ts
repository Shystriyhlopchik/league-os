import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
    computed,
    DestroyRef,
    inject,
    Injectable,
    signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
    filter,
    finalize,
    fromEvent,
    interval,
    merge,
    Subscription,
    timeout,
} from 'rxjs';
import { environment } from '../../environments/environment';

interface SiteAppearance {
    newYear: boolean;
}

@Injectable({ providedIn: 'root' })
export class NewYearTheme {
    private readonly http = inject(HttpClient);
    private readonly document = inject(DOCUMENT);
    private readonly destroy = inject(DestroyRef);
    private readonly url = environment.apiUrl + '/site-appearance';
    private readonly current = signal<boolean | null>(null);
    private pendingRead?: Subscription;

    readonly enabled = computed(() => this.current() === true);
    readonly loaded = computed(() => this.current() !== null);
    readonly loadError = signal(false);
    readonly saving = signal(false);
    readonly saveError = signal('');

    startSync(): void {
        this.refresh();
        merge(interval(30000), fromEvent(this.document, 'visibilitychange'))
            .pipe(
                filter(() => !this.document.hidden),
                takeUntilDestroyed(this.destroy),
            )
            .subscribe(() => this.refresh());
    }

    refresh(): void {
        if (this.saving()) return;
        this.pendingRead?.unsubscribe();
        this.pendingRead = this.http
            .get<SiteAppearance>(this.url)
            .pipe(timeout(10000), takeUntilDestroyed(this.destroy))
            .subscribe({
                next: ({ newYear }) => {
                    this.current.set(newYear);
                    this.loadError.set(false);
                },
                error: () => this.loadError.set(true),
            });
    }

    setEnabled(newYear: boolean): void {
        if (this.saving() || !this.loaded() || this.loadError()) return;
        // A slower public read must not undo the administrator's change.
        this.pendingRead?.unsubscribe();
        this.saving.set(true);
        this.saveError.set('');
        this.http
            .put<SiteAppearance>(this.url, { newYear })
            .pipe(
                timeout(10000),
                takeUntilDestroyed(this.destroy),
                finalize(() => this.saving.set(false)),
            )
            .subscribe({
                next: (saved) => this.current.set(saved.newYear),
                error: (error) =>
                    this.saveError.set(
                        [401, 403].includes(error.status)
                            ? 'Для изменения нужны права администратора сайта.'
                            : 'Не удалось сохранить настройку. Повторите попытку.',
                    ),
            });
    }
}
