import { computed, Injectable, signal } from '@angular/core';

export type NotificationKind = 'success' | 'error' | 'warning' | 'info' | 'loading';

export interface NotificationOptions {
    detail?: string;
    action?: { label: string; run: () => void };
    /** Zero keeps the message until dismissal. */
    duration?: number;
}

export interface NotificationItem extends NotificationOptions {
    id: number;
    kind: NotificationKind;
    title: string;
    duration: number;
}

const durations: Record<NotificationKind, number> = {
    success: 4000,
    info: 5000,
    warning: 8000,
    error: 0,
    loading: 0,
};

@Injectable({ providedIn: 'root' })
export class NotificationService {
    private nextId = 0;
    private readonly queue = signal<NotificationItem[]>([]);
    readonly visible = computed(() => this.queue().slice(0, 3));

    success(title: string, options?: NotificationOptions) {
        return this.show('success', title, options);
    }

    error(title: string, options?: NotificationOptions) {
        return this.show('error', title, options);
    }

    warning(title: string, options?: NotificationOptions) {
        return this.show('warning', title, options);
    }

    info(title: string, options?: NotificationOptions) {
        return this.show('info', title, options);
    }

    loading(title: string, options?: NotificationOptions) {
        return this.show('loading', title, options);
    }

    /** Replace a pending operation in place, starting a fresh timer. */
    update(id: number, kind: NotificationKind, title: string, options: NotificationOptions = {}) {
        const updated = this.item(kind, title, options);
        this.queue.update(items => items.some(item => item.id === id)
            ? items.map(item => item.id === id ? updated : item)
            : [...items, updated]);
        return updated.id;
    }

    dismiss(id: number) {
        this.queue.update(items => items.filter(item => item.id !== id));
    }

    clear() {
        this.queue.set([]);
    }

    show(kind: NotificationKind, title: string, options: NotificationOptions = {}) {
        const next = this.item(kind, title, options);
        this.queue.update(items => {
            const index = kind === 'loading' || options.action ? -1 :
                items.findIndex(item => !item.action && item.kind === kind &&
                    item.title === title && item.detail === options.detail);
            return index < 0 ? [...items, next] : items.map((item, i) => i === index ? next : item);
        });
        return next.id;
    }

    private item(kind: NotificationKind, title: string, options: NotificationOptions): NotificationItem {
        return {
            ...options, kind, title, id: ++this.nextId,
            duration: options.duration ?? (options.action ? 0 : durations[kind]),
        };
    }
}
