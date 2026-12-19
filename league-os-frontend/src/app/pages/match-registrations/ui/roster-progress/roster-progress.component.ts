import { Component, input } from '@angular/core';

@Component({
    selector: 'app-roster-progress',
    template: ` <div aria-live="polite">
            <strong>Выбрано {{ count() }} из {{ max() }}</strong>
            <span>{{
                count() >= max() ? 'Лимит достигнут' : 'Минимум ' + min()
            }}</span>
        </div>
        <div class="meter" [style.--slots]="max()" aria-hidden="true">
            <i [style.width.%]="(100 * count()) / max()"></i>
        </div>`,
    styles: `
        :host {
            display: block;
            min-width: 0;
        }
        div {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 6px;
            flex-wrap: wrap;
        }
        strong {
            font-size: 15px;
            font-weight: 800;
        }
        span {
            font-size: 12px;
            color: #c0cbc7;
        }
        .meter {
            height: 6px;
            background: #46504d;
            margin-top: 8px;
            mask: repeating-linear-gradient(
                90deg,
                black 0 calc(100% / var(--slots) - 3px),
                transparent 0 calc(100% / var(--slots))
            );
            overflow: hidden;
        }
        i {
            height: 100%;
            background: var(--brand-accent);
        }
    `,
})
export class RosterProgressComponent {
    readonly min = input.required<number>();
    readonly max = input.required<number>();
    readonly count = input.required<number>();
}
