import { Injectable, signal } from '@angular/core';

export interface Confirmation {
    message: string;
    label: string;
    danger: boolean;
}

@Injectable({ providedIn: 'root' })
export class ConfirmDialogService {
    private readonly request = signal<Confirmation | null>(null);
    private resolve?: (accepted: boolean) => void;
    readonly current = this.request.asReadonly();

    confirm(message: string, label: string, danger = false): Promise<boolean> {
        if (this.resolve) return Promise.resolve(false);
        return new Promise(resolve => {
            this.resolve = resolve;
            this.request.set({ message, label, danger });
        });
    }

    finish(accepted: boolean) {
        const resolve = this.resolve;
        this.resolve = undefined;
        this.request.set(null);
        resolve?.(accepted);
    }
}
