import {
    ChangeDetectionStrategy,
    Component,
    computed,
    effect,
    ElementRef,
    inject,
    signal,
    viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { ChannelStore } from '../../entities/video/channel.store';
import { TvPlayback } from '../../entities/video/tv-playback.service';
import { VkBroadcastComponent } from '../../entities/video/vk-broadcast.component';
import { clock } from '../../entities/video/tv-schedule';

@Component({
    selector: 'app-mini-tv',
    imports: [RouterLink, VkBroadcastComponent],
    templateUrl: './mini-tv.component.html',
    styleUrl: './mini-tv.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MiniTvComponent {
    readonly channel = inject(ChannelStore);
    readonly tv = inject(TvPlayback);
    readonly player = viewChild(VkBroadcastComponent);
    readonly stopped = signal('');
    readonly clock = clock;
    readonly soundLabel = computed(() =>
        this.tv.muted() ? 'Включить звук' : 'Выключить звук',
    );
    readonly expandLabel = computed(() =>
        this.tv.expanded() ? 'Свернуть' : 'Развернуть',
    );
    private readonly panel = viewChild<ElementRef<HTMLDialogElement>>('panel');
    private readonly bounds = inject<ElementRef<HTMLElement>>(ElementRef);
    private drag?: {
        id: number;
        startX: number;
        startY: number;
        width: number;
        height: number;
        origin: { x: number; y: number };
    };
    private moved = false;

    constructor() {
        // Keep the frame connected while the same dialog switches to the top layer.
        effect(() => {
            const dialog = this.panel()?.nativeElement;
            if (!dialog) return;
            if (this.tv.expanded()) {
                this.drag = undefined;
                dialog.close();
                dialog.showModal();
                dialog
                    .querySelector<HTMLButtonElement>('.expand')
                    ?.focus({ preventScroll: true });
            } else if (dialog.matches(':modal')) {
                dialog.close();
                dialog.open = true;
            }
        });
    }

    startDrag(event: PointerEvent) {
        if (!event.isPrimary || event.button !== 0 || this.drag) return;
        const panel = this.panel()!.nativeElement.getBoundingClientRect();
        const bounds = this.bounds.nativeElement.getBoundingClientRect();
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        this.moved = false;
        this.drag = {
            id: event.pointerId,
            startX: event.clientX,
            startY: event.clientY,
            width: bounds.width - panel.width,
            height: bounds.height - panel.height,
            origin: this.tv.position(),
        };
    }

    moveDrag(event: PointerEvent) {
        const drag = this.drag;
        if (!drag || drag.id !== event.pointerId) return;
        const dx = event.clientX - drag.startX;
        const dy = event.clientY - drag.startY;
        if (!this.moved && Math.hypot(dx, dy) < 5) return;
        this.moved = true;
        const clamp = (n: number) => Math.min(1, Math.max(0, n));
        this.tv.position.set({
            x: drag.width > 0
                ? clamp(drag.origin.x + dx / drag.width)
                : drag.origin.x,
            y: drag.height > 0
                ? clamp(drag.origin.y + dy / drag.height)
                : drag.origin.y,
        });
    }

    releaseDrag(event: PointerEvent) {
        if (this.drag?.id !== event.pointerId) return;
        this.moveDrag(event);
        this.drag = undefined;
        // A tap immediately after a swipe may not generate a click.
        // The click binding handles keyboard and assistive activation only.
        if (this.moved) this.tv.savePosition();
        else this.nextCorner();
    }

    endDrag(event: PointerEvent) {
        if (this.drag?.id === event.pointerId) this.drag = undefined;
    }

    nextCorner() {
        const { x, y } = this.tv.position();
        this.tv.position.set({ x: 1 - Math.round(y), y: Math.round(x) });
        this.tv.savePosition();
    }

    toggleSize() {
        this.tv.expanded.update((value) => !value);
    }

    collapse() {
        this.tv.expanded.set(false);
    }
}
