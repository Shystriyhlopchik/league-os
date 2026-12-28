import {
    afterNextRender,
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    ElementRef,
    inject,
    Injector,
    input,
    signal,
    viewChild,
} from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, tap } from 'rxjs';
import { PublicVideo, VideoApi } from './video.api';
import { TvPlayback } from './tv-playback.service';
import { VkBroadcastComponent } from './vk-broadcast.component';
import { runtime } from './tv-schedule';
import { clipStart } from './event-marks';

interface PlaybackCue {
    second: number;
    label: string;
}

@Component({
    selector: 'app-match-player',
    imports: [VkBroadcastComponent],
    templateUrl: './match-player.component.html',
    styleUrl: './match-player.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatchPlayerComponent {
    readonly matchId = input.required<number>();
    private readonly api = inject(VideoApi);
    private readonly tv = inject(TvPlayback);
    private readonly injector = inject(Injector);
    private readonly viewer = viewChild<ElementRef<HTMLElement>>('viewer');
    private resume?: () => void;
    readonly current = signal<PublicVideo | null>(null);
    readonly cue = signal<PlaybackCue | null>(null);
    readonly failed = signal(false);
    readonly runtime = runtime;
    readonly videos = toSignal(
        toObservable(this.matchId).pipe(
            tap(() => this.close()),
            switchMap((id) =>
                this.api.forMatch(id).pipe(catchError(() => of([]))),
            ),
        ),
        { initialValue: [] },
    );

    readonly moments = computed(() => {
        const index = new Map<number, { video: PublicVideo; second: number }>();
        const active = this.current();
        for (const video of this.videos()) {
            for (const mark of video.marks ?? []) {
                if (!index.has(mark.eventId) || video.id === active?.id) {
                    index.set(mark.eventId, { video, second: mark.second });
                }
            }
        }
        return index;
    });

    constructor() {
        inject(DestroyRef).onDestroy(() => this.close());
    }

    playEvent(eventId: number, label: string) {
        const moment = this.moments().get(eventId);
        if (moment)
            this.play(moment.video, {
                second: clipStart(moment.second),
                label: label + ' · На видео ' + runtime(moment.second),
            });
    }

    play(video: PublicVideo, cue: PlaybackCue | null = null) {
        this.resume ??= this.tv.suspendForRecording();
        this.cue.set(cue);
        this.failed.set(false);
        this.current.set(video);
        afterNextRender(
            () =>
                this.viewer()?.nativeElement.scrollIntoView({
                    block: 'nearest',
                }),
            { injector: this.injector },
        );
    }

    close() {
        this.cue.set(null);
        this.current.set(null);
        this.resume?.();
        this.resume = undefined;
    }
}
