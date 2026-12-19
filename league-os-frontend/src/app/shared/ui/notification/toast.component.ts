import { Component, inject, input, OnDestroy, OnInit } from '@angular/core';
import { NotificationItem, NotificationService } from './notification.service';

@Component({
    selector: 'app-toast',
    templateUrl: './toast.component.html',
    styleUrl: './toast.component.scss',
    host: {
        '[attr.data-kind]': 'item().kind',
        '[class.paused]': 'hovered || focused',
        '(mouseenter)': 'hovered = true; syncTimer()',
        '(mouseleave)': 'hovered = false; syncTimer()',
        '(focusin)': 'focused = true; syncTimer()',
        '(focusout)': 'focused = false; syncTimer()',
    },
})
export class ToastComponent implements OnInit, OnDestroy {
    readonly item = input.required<NotificationItem>();
    private readonly notifications = inject(NotificationService);
    private timer?: ReturnType<typeof setTimeout>;
    private remaining = 0;
    private started = 0;
    hovered = false;
    focused = false;

    ngOnInit() {
        this.remaining = this.item().duration;
        this.syncTimer();
    }

    syncTimer() {
        if (this.timer !== undefined) {
            clearTimeout(this.timer);
            this.timer = undefined;
            this.remaining -= performance.now() - this.started;
        }
        if (!this.hovered && !this.focused && this.item().duration > 0) {
            this.started = performance.now();
            this.timer = setTimeout(() => this.dismiss(), Math.max(0, this.remaining));
        }
    }

    act() {
        this.dismiss();
        this.item().action?.run();
    }

    dismiss() {
        this.notifications.dismiss(this.item().id);
    }

    ngOnDestroy() {
        clearTimeout(this.timer);
    }
}
