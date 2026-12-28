import { computed, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import {
    catchError,
    EMPTY,
    exhaustMap,
    fromEvent,
    merge,
    Subject,
    timer,
    switchMap,
} from 'rxjs';
import { PublicVideo, VideoApi } from './video.api';
import { programme } from './tv-schedule';
import { TvPlayback } from './tv-playback.service';

@Injectable({ providedIn: 'root' })
export class ChannelStore {
    private readonly api = inject(VideoApi);
    readonly items = signal<PublicVideo[]>([]);
    readonly now = signal(Date.now());
    readonly loading = signal(true);
    readonly failed = signal(false);
    readonly refresh = new Subject<void>();
    readonly slots = computed(() => programme(this.items(), this.now()));
    readonly current = computed(() => {
        const first = this.slots()[0];
        return first?.start <= this.now() ? first : null;
    });
    readonly slotKey = computed(() => {
        const slot = this.current();
        return slot
            ? [slot.video.id, slot.video.embedUrl, slot.start].join('/')
            : '';
    });
    readonly offset = computed(() => {
        const slot = this.current();
        return slot ? Math.max(0, (this.now() - slot.mediaStart) / 1000) : 0;
    });
    readonly progress = computed(() => {
        const slot = this.current();
        return slot
            ? (100 * (this.now() - slot.start)) / (slot.end - slot.start)
            : 0;
    });
    constructor() {
        const tv = inject(TvPlayback);
        const active = toObservable(tv.needsProgramme);
        let offset = 0;
        active
            .pipe(
                switchMap((enabled) => (enabled ? timer(0, 1000) : EMPTY)),
                takeUntilDestroyed(),
            )
            .subscribe(() => this.now.set(Date.now() + offset));
        const channelId = computed(() =>
            tv.needsProgramme() ? tv.communityId() : null,
        );
        toObservable(channelId)
            .pipe(
                switchMap((id) => {
                    this.items.set([]);
                    this.loading.set(true);
                    this.failed.set(false);
                    if (id === null) return EMPTY;
                    return merge(
                        timer(0, 60000),
                        fromEvent(window, 'online'),
                        fromEvent(document, 'visibilitychange'),
                        this.refresh,
                    ).pipe(
                        exhaustMap(() =>
                            this.api.channel(id).pipe(
                                catchError(() => {
                                    this.failed.set(true);
                                    this.loading.set(false);
                                    return EMPTY;
                                }),
                            ),
                        ),
                    );
                }),
                takeUntilDestroyed(),
            )
            .subscribe((data) => {
                if (!Array.isArray(data?.items)) {
                    this.loading.set(false);
                    this.failed.set(true);
                    return;
                }
                offset = data.serverTime - Date.now();
                this.now.set(Date.now() + offset);
                this.items.set(data.items);
                this.loading.set(false);
                this.failed.set(false);
            });
    }
}
