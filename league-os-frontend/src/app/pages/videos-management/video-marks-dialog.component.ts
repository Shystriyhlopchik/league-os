import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { DIALOG_DATA, DialogRef } from '@angular/cdk/dialog';
import { HttpErrorResponse } from '@angular/common/http';
import { toSignal } from '@angular/core/rxjs-interop';
import { catchError, firstValueFrom, of } from 'rxjs';
import { MatchApi } from '../../entities/match/api/match.api';
import { Video, VideoApi } from '../../entities/video/video.api';
import { VkBroadcastComponent } from '../../entities/video/vk-broadcast.component';
import {
    EventMark,
    clipStart,
    parseVideoTime,
} from '../../entities/video/event-marks';
import { runtime } from '../../entities/video/tv-schedule';
import { ConfirmDialogService } from '../../shared/ui/notification';
import {
    eventTime,
    eventTitle,
} from '../match-view-protocol/model/protocol-timeline';

@Component({
    selector: 'app-video-marks-dialog',
    imports: [VkBroadcastComponent],
    templateUrl: './video-marks-dialog.component.html',
    styleUrl: './video-marks-dialog.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VideoMarksDialogComponent {
    private readonly api = inject(VideoApi);
    private readonly dialog = inject(DialogRef<EventMark[]>);
    private readonly confirmation = inject(ConfirmDialogService);
    readonly video = inject<Video>(DIALOG_DATA);
    readonly player = viewChild(VkBroadcastComponent);
    readonly protocol = toSignal(
        inject(MatchApi)
            .getProtocol(this.video.matchId!)
            .pipe(catchError(() => of(null))),
    );
    readonly eventTime = eventTime;
    readonly eventTitle = eventTitle;
    readonly runtime = runtime;
    readonly measured = signal<number | null>(null);
    readonly limit = computed(() =>
        Math.min(this.measured() || 86400, this.video.durationSec || 86400),
    );
    readonly saving = signal(false);
    readonly error = signal('');
    private readonly initial: Record<number, string> = Object.fromEntries(
        (this.video.marks ?? []).map((mark) => [
            mark.eventId,
            runtime(mark.second),
        ]),
    );
    readonly values = signal(this.initial);
    readonly rows = computed(() =>
        (this.protocol()?.events ?? []).map((event) => {
            const value = this.values()[event.id] ?? '';
            const second = parseVideoTime(value);
            return {
                event,
                value,
                second,
                invalid:
                    !!value.trim() &&
                    (second === null || second >= this.limit()),
            };
        }),
    );
    readonly expired = computed(() => {
        const protocol = this.protocol();
        if (!protocol) return 0;
        const ids = new Set(protocol.events.map((event) => event.id));
        return (this.video.marks ?? []).filter((mark) => !ids.has(mark.eventId))
            .length;
    });
    readonly dirty = computed(
        () =>
            this.expired() > 0 ||
            this.rows().some(
                (row) => row.value !== (this.initial[row.event.id] ?? ''),
            ),
    );
    readonly invalid = computed(() => this.rows().some((row) => row.invalid));
    readonly marks = computed(() =>
        this.rows().flatMap(({ event, second, invalid }) =>
            second === null || invalid ? [] : [{ eventId: event.id, second }],
        ),
    );

    constructor() {
        this.dialog.backdropClick.subscribe(() => this.close());
        this.dialog.keydownEvents.subscribe((e) => {
            if (e.key === 'Escape') void this.close();
        });
    }

    change(id: number, value: string) {
        this.error.set('');
        this.values.update((values) => ({ ...values, [id]: value }));
    }

    capture(id: number) {
        const second = this.player()?.currentSecond();
        if (second == null) {
            this.error.set(
                'Дождитесь начала записи или укажите время вручную.',
            );
            return;
        }
        this.change(id, runtime(second));
    }

    preview(second: number | null) {
        if (second != null) this.player()?.playAt(clipStart(second));
    }

    async close() {
        if (this.saving()) return;
        if (
            !this.dirty() ||
            (await this.confirmation.confirm(
                'Закрыть без сохранения отметок?',
                'Закрыть',
                true,
            ))
        )
            this.dialog.close();
    }

    async save() {
        if (!this.dirty() || this.invalid() || this.saving()) return;
        this.saving.set(true);
        this.error.set('');
        try {
            this.dialog.close(
                await firstValueFrom(
                    this.api.saveMarks(this.video, this.marks()),
                ),
            );
        } catch (e) {
            const message = e instanceof HttpErrorResponse && e.error?.message;
            this.error.set(
                typeof message === 'string'
                    ? message
                    : 'Не удалось сохранить отметки. Повторите попытку.',
            );
        } finally {
            this.saving.set(false);
        }
    }
}
