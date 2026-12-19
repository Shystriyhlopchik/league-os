import { afterRenderEffect, Component, ElementRef, inject, OnDestroy, viewChild } from '@angular/core';
import { ConfirmDialogService } from './confirm-dialog.service';
import { NotificationService } from './notification.service';
import { ToastComponent } from './toast.component';

@Component({
    selector: 'app-notification-host',
    imports: [ToastComponent],
    templateUrl: './notification-host.component.html',
    styleUrl: './notification-host.component.scss',
})
export class NotificationHostComponent implements OnDestroy {
    readonly notifications = inject(NotificationService);
    readonly confirmation = inject(ConfirmDialogService);
    private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

    constructor() {
        afterRenderEffect(() => {
            const dialog = this.dialog().nativeElement;
            if (this.confirmation.current()) {
                if (!dialog.open) dialog.showModal();
            } else if (dialog.open) {
                dialog.close();
            }
        });
    }

    ngOnDestroy() {
        this.confirmation.finish(false);
    }
}
