import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
    signal,
} from '@angular/core';

@Component({
    selector: 'app-statistics-image',
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { 'aria-hidden': 'true', '[class.portrait]': 'portrait()' },
    template: `
        @if (src() && failed() !== src()) {
            <img
                [src]="src()"
                alt=""
                loading="lazy"
                decoding="async"
                (error)="failed.set(src())"
            />
        } @else {
            <span>{{ initials() }}</span>
        }
    `,
    styles: `
        :host {
            display: grid;
            grid-template: 100% / 100%;
            place-items: center;
            flex: none;
            width: 32px;
            height: 34px;
        }
        img,
        span {
            width: 100%;
            height: 100%;
            object-fit: contain;
            min-height: 0;
            min-width: 0;
        }
        img {
            display: block;
        }
        span {
            background: #33413e;
            color: #e3ede8;
            display: grid;
            place-items: center;
            font: 700 12px var(--brand-body-font);
            clip-path: polygon(
                5% 7%,
                50% 0,
                95% 7%,
                90% 72%,
                50% 100%,
                10% 72%
            );
        }
        :host(.portrait) {
            width: 38px;
            height: 38px;
            border-radius: 50%;
            overflow: hidden;
            background: var(--brand-surface);
        }
        :host(.portrait) img {
            object-fit: cover;
            object-position: 50% 25%;
        }
        :host(.portrait) span {
            clip-path: none;
        }
        @media (max-width: 599px) {
            :host {
                width: 26px;
                height: 28px;
            }
            :host(.portrait) {
                width: 34px;
                height: 34px;
            }
        }
    `,
})
export class StatisticsImageComponent {
    readonly name = input.required<string>();
    readonly url = input<string | null>();
    readonly portrait = input(false);
    readonly failed = signal('');
    readonly src = computed(() => {
        const path = this.url()?.trim();
        if (!path) return '';
        return /^(https?:\/\/|\/)/i.test(path) ? path : '/' + path;
    });
    readonly initials = computed(() => {
        const words = this.name()
            .trim()
            .split(/[\s-]+/);
        return (
            words.length > 1
                ? words[0].charAt(0) + words[1].charAt(0)
                : words[0].slice(0, 2)
        ).toLocaleUpperCase('ru');
    });
}
